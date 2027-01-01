import crypto from "crypto";
import firebaseConfig from "../../firebase-applet-config.json";

const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

export interface VerifiedFirebaseToken {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  idToken: string;
}

export class ServerAuthError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = "ServerAuthError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3600;
}

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  const res = await fetch(FIREBASE_CERTS_URL, {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) {
    throw new ServerAuthError(
      "Unable to fetch Firebase authentication certificates.",
      503,
      "AUTH_CERTS_UNAVAILABLE"
    );
  }

  const certs = (await res.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get("cache-control"));
  certCache = {
    certs,
    expiresAt: now + maxAgeSec * 1000,
  };
  return certs;
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> {
  try {
    const raw = Buffer.from(segment, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid JSON object");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new ServerAuthError("Malformed authentication token.", 401, "INVALID_TOKEN");
  }
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Google's official
 * x509 public certificates. Requires no IAM roles and never bypasses auth.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  const parts = idToken.split(".");
  if (parts.length !== 3 || parts.some((p) => !p)) {
    throw new ServerAuthError("Malformed authentication token.", 401, "INVALID_TOKEN");
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  const payload = decodeBase64UrlJson(payloadB64);

  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new ServerAuthError("Unsupported authentication token format.", 401, "INVALID_TOKEN");
  }

  const projectId = firebaseConfig.projectId;
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== projectId || payload.iss !== expectedIssuer) {
    throw new ServerAuthError("Authentication token project mismatch.", 401, "INVALID_TOKEN");
  }

  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  const iat = typeof payload.iat === "number" ? payload.iat : Infinity;
  const authTime = typeof payload.auth_time === "number" ? payload.auth_time : Infinity;

  if (exp <= nowSec) {
    throw new ServerAuthError("Authentication token has expired. Please sign in again.", 401, "TOKEN_EXPIRED");
  }
  if (iat > nowSec + 5 || authTime > nowSec + 5) {
    throw new ServerAuthError("Authentication token timestamp is invalid.", 401, "INVALID_TOKEN");
  }

  const uid = typeof payload.sub === "string" ? payload.sub : "";
  if (!uid || uid.length > 128) {
    throw new ServerAuthError("Authentication token is missing a valid user ID.", 401, "INVALID_TOKEN");
  }

  let certs = await getFirebasePublicCerts(false);
  let pem = certs[header.kid];
  if (!pem) {
    certs = await getFirebasePublicCerts(true);
    pem = certs[header.kid];
  }
  if (!pem) {
    throw new ServerAuthError("Authentication token signing key is not recognized.", 401, "INVALID_TOKEN");
  }

  let signatureValid = false;
  try {
    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    signatureValid = verifier.verify(pem, Buffer.from(signatureB64, "base64url"));
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    throw new ServerAuthError("Invalid authentication token signature.", 401, "INVALID_TOKEN");
  }

  return {
    uid,
    email: typeof payload.email === "string" && payload.email ? payload.email : null,
    emailVerified: payload.email_verified === true,
    idToken,
  };
}

export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+([^\s]+)$/i);
  return match?.[1] ?? null;
}

interface FirestoreRestValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  nullValue?: null;
}

export interface FirestoreRestDocument {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
}

/**
 * Reads a document from the exact configured named Firestore database using
 * the caller's own Firebase ID token so Firestore Security Rules are enforced.
 */
export async function fetchFirestoreDocAsUser(
  documentPath: string,
  idToken: string
): Promise<{ status: number; fields: Record<string, FirestoreRestValue> | null }> {
  const safeSegments = documentPath
    .split("/")
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join("/");

  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${safeSegments}`;

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (res.status === 404) {
    return { status: 404, fields: null };
  }
  if (!res.ok) {
    return { status: res.status, fields: null };
  }

  const docJson = (await res.json()) as FirestoreRestDocument;
  return { status: 200, fields: docJson.fields ?? {} };
}

export function readRestString(
  fields: Record<string, FirestoreRestValue> | null,
  key: string
): string | null {
  const val = fields?.[key]?.stringValue;
  return typeof val === "string" ? val : null;
}
