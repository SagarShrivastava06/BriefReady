import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import {
  extractBearerToken,
  fetchFirestoreDocAsUser,
  readRestString,
  ServerAuthError,
  verifyFirebaseIdToken,
} from "@/lib/server-firebase-auth";
import { canInviteRole, ROLE_META, type InviteRole, type OrgRole } from "@/types/workspace";

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const VALID_EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const sendInviteRequestSchema = z.object({
  orgId: z.string().min(1).max(128).regex(VALID_ID_REGEX, "Invalid organization ID."),
  inviteId: z.string().min(1).max(128).regex(VALID_ID_REGEX, "Invalid invitation ID."),
});

const VALID_ORG_ROLES: readonly OrgRole[] = ["owner", "admin", "pm", "member"];
const VALID_INVITE_ROLES: readonly InviteRole[] = ["admin", "pm", "member"];

function isOrgRole(value: string | null): value is OrgRole {
  return value !== null && (VALID_ORG_ROLES as readonly string[]).includes(value);
}

function isInviteRole(value: string | null): value is InviteRole {
  return value !== null && (VALID_INVITE_ROLES as readonly string[]).includes(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHeaderValue(value: string, maxLen: number): string {
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, maxLen);
}

function parseAbsoluteHttpOrigin(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password &&
      parsed.host
    ) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

type AppOriginResult =
  | { ok: true; origin: string }
  | { ok: false; error: string; code: "APP_URL_NOT_CONFIGURED" | "INVALID_APP_URL"; status: 500 | 503 };

function resolveSafeAppOrigin(request: NextRequest): AppOriginResult {
  const configured = process.env.APP_URL?.trim() || "";
  const isProduction = process.env.NODE_ENV === "production";
  const isDevelopment = process.env.NODE_ENV === "development";

  if (configured) {
    const origin = parseAbsoluteHttpOrigin(configured);
    if (!origin) {
      return {
        ok: false,
        error: "APP_URL must be a valid absolute http:// or https:// URL without credentials.",
        code: "INVALID_APP_URL",
        status: 500,
      };
    }
    return { ok: true, origin };
  }

  if (isProduction || !isDevelopment) {
    return {
      ok: false,
      error: "Invitation email delivery requires APP_URL to be configured on the server.",
      code: "APP_URL_NOT_CONFIGURED",
      status: 503,
    };
  }

  // Development-only fallback to the direct request origin (never trust forwarded headers)
  const devOrigin = parseAbsoluteHttpOrigin(request.nextUrl.origin);
  if (!devOrigin) {
    return {
      ok: false,
      error: "Unable to determine a valid development origin for the invitation link.",
      code: "INVALID_APP_URL",
      status: 500,
    };
  }

  return { ok: true, origin: devOrigin };
}

function buildInvitationEmail(params: {
  orgName: string;
  invitedByName: string;
  inviteEmail: string;
  roleLabel: string;
  dashboardUrl: string;
  loginUrl: string;
  signupUrl: string;
}): { subject: string; html: string; text: string } {
  const safeOrgSubject = sanitizeHeaderValue(params.orgName, 120);
  const subject = `You're invited to join ${safeOrgSubject} on BriefReady`;

  const htmlOrg = escapeHtml(params.orgName);
  const htmlInviter = escapeHtml(params.invitedByName);
  const htmlEmail = escapeHtml(params.inviteEmail);
  const htmlRole = escapeHtml(params.roleLabel);
  const htmlDashboardUrl = escapeHtml(params.dashboardUrl);
  const htmlLoginUrl = escapeHtml(params.loginUrl);
  const htmlSignupUrl = escapeHtml(params.signupUrl);

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:28px 32px 24px 32px;">
          <p style="margin:0 0 16px 0;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#111827;">BriefReady</p>
          <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#111827;">You’ve been invited to join ${htmlOrg}</h1>
          <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#4b5563;">
            <strong>${htmlInviter}</strong> invited <strong>${htmlEmail}</strong> to collaborate in the <strong>${htmlOrg}</strong> company workspace as <strong>${htmlRole}</strong>.
          </p>
          <p style="margin:0 0 24px 0;">
            <a href="${htmlDashboardUrl}" style="display:inline-block;padding:11px 20px;background-color:#111827;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Open Dashboard to Accept</a>
          </p>
          <div style="padding:14px 16px;background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;font-size:13px;line-height:1.5;color:#4b5563;">
            <p style="margin:0 0 6px 0;font-weight:600;color:#111827;">How to accept</p>
            <p style="margin:0 0 6px 0;">1. <a href="${htmlLoginUrl}" style="color:#111827;font-weight:500;">Sign in</a> (or <a href="${htmlSignupUrl}" style="color:#111827;font-weight:500;">create an account</a>) using <strong>${htmlEmail}</strong>.</p>
            <p style="margin:0 0 6px 0;">2. Verify your email address if you haven’t already.</p>
            <p style="margin:0;">3. Click <strong>Accept &amp; join</strong> from the Pending company invitations banner on your dashboard.</p>
          </div>
          <p style="margin:20px 0 0 0;font-size:12px;line-height:1.5;color:#6b7280;">
            If you weren’t expecting this invitation, you can safely ignore this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `You've been invited to join ${params.orgName} on BriefReady.`,
    "",
    `${params.invitedByName} invited ${params.inviteEmail} as ${params.roleLabel}.`,
    "",
    "How to accept:",
    `1. Sign in (${params.loginUrl}) or create an account (${params.signupUrl}) using ${params.inviteEmail}.`,
    "2. Verify your email address if you haven't already.",
    `3. Open your dashboard (${params.dashboardUrl}) and click "Accept & join" in the Pending company invitations section.`,
    "",
    "If you weren't expecting this invitation, you can safely ignore this email.",
  ].join("\n");

  return { subject, html, text };
}

export async function POST(request: NextRequest) {
  // 1. Authenticate caller with Firebase ID token
  const idToken = extractBearerToken(request.headers.get("authorization"));
  if (!idToken) {
    return NextResponse.json(
      { sent: false, error: "Authentication required.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  let verified;
  try {
    verified = await verifyFirebaseIdToken(idToken);
  } catch (err) {
    if (err instanceof ServerAuthError) {
      return NextResponse.json(
        { sent: false, error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    return NextResponse.json(
      { sent: false, error: "Unable to verify authentication token.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  if (!verified.emailVerified) {
    return NextResponse.json(
      { sent: false, error: "A verified email address is required.", code: "EMAIL_NOT_VERIFIED" },
      { status: 403 }
    );
  }

  // 2. Validate request body (only orgId + inviteId; never trust client-supplied email/role/orgName)
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { sent: false, error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = sendInviteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        sent: false,
        error: parsed.error.issues[0]?.message || "Invalid invitation request.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  const { orgId, inviteId } = parsed.data;

  // 3. Verify requester's authoritative org membership and role via Firestore Security Rules
  let memberLookup;
  try {
    memberLookup = await fetchFirestoreDocAsUser(
      `organizations/${orgId}/members/${verified.uid}`,
      verified.idToken
    );
  } catch {
    return NextResponse.json(
      { sent: false, error: "Unable to verify workspace membership.", code: "AUTHZ_LOOKUP_FAILED" },
      { status: 503 }
    );
  }

  const requesterRole = readRestString(memberLookup.fields, "role");
  if (memberLookup.status !== 200 || !isOrgRole(requesterRole)) {
    return NextResponse.json(
      {
        sent: false,
        error: "You are not authorized to send invitations for this workspace.",
        code: "FORBIDDEN",
      },
      { status: 403 }
    );
  }

  if (requesterRole !== "owner" && requesterRole !== "admin") {
    return NextResponse.json(
      {
        sent: false,
        error: "Only workspace Owners and Admins can send invitation emails.",
        code: "FORBIDDEN",
      },
      { status: 403 }
    );
  }

  // 4. Read the authoritative invitation record from Firestore (respecting firestore.rules)
  let inviteLookup;
  try {
    inviteLookup = await fetchFirestoreDocAsUser(
      `organizations/${orgId}/invitations/${inviteId}`,
      verified.idToken
    );
  } catch {
    return NextResponse.json(
      { sent: false, error: "Unable to load invitation details.", code: "INVITE_LOOKUP_FAILED" },
      { status: 503 }
    );
  }

  if (inviteLookup.status === 404) {
    return NextResponse.json(
      { sent: false, error: "Invitation not found.", code: "INVITE_NOT_FOUND" },
      { status: 404 }
    );
  }
  if (inviteLookup.status !== 200 || !inviteLookup.fields) {
    return NextResponse.json(
      {
        sent: false,
        error: "You do not have permission to access this invitation.",
        code: "FORBIDDEN",
      },
      { status: 403 }
    );
  }

  const inviteOrgId = readRestString(inviteLookup.fields, "orgId");
  const inviteEmail = readRestString(inviteLookup.fields, "email")?.trim().toLowerCase() ?? "";
  const inviteOrgName = readRestString(inviteLookup.fields, "orgName") ?? "BriefReady Workspace";
  const inviteRole = readRestString(inviteLookup.fields, "role");
  const inviteStatus = readRestString(inviteLookup.fields, "status");
  const invitedByName = readRestString(inviteLookup.fields, "invitedByName") ?? "A teammate";

  if (inviteOrgId !== orgId || !VALID_EMAIL_REGEX.test(inviteEmail) || !isInviteRole(inviteRole)) {
    return NextResponse.json(
      { sent: false, error: "Invitation record is incomplete or invalid.", code: "INVALID_INVITE" },
      { status: 400 }
    );
  }

  if (inviteStatus !== "pending") {
    return NextResponse.json(
      {
        sent: false,
        error: `Only pending invitations can be emailed (current status: ${inviteStatus ?? "unknown"}).`,
        code: "INVITE_NOT_PENDING",
      },
      { status: 409 }
    );
  }

  if (!canInviteRole(requesterRole, inviteRole)) {
    return NextResponse.json(
      {
        sent: false,
        error: "Your role does not have permission to send invitations for this role level.",
        code: "FORBIDDEN",
      },
      { status: 403 }
    );
  }

  // 5. Check server-side Resend API configuration (never expose key to client)
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (!resendApiKey) {
    return NextResponse.json(
      {
        sent: false,
        error: "Email delivery is not configured on the server (missing RESEND_API_KEY).",
        code: "EMAIL_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  const originResult = resolveSafeAppOrigin(request);
  if (!originResult.ok) {
    return NextResponse.json(
      {
        sent: false,
        error: originResult.error,
        code: originResult.code,
      },
      { status: originResult.status }
    );
  }

  const appOrigin = originResult.origin;
  // Reuse existing acceptance flow on /dashboard (no invented acceptance route)
  const dashboardUrl = `${appOrigin}/dashboard`;
  const loginUrl = `${appOrigin}/login`;
  const signupUrl = `${appOrigin}/signup`;
  const roleLabel = ROLE_META[inviteRole].label;

  const { subject, html, text } = buildInvitationEmail({
    orgName: inviteOrgName,
    invitedByName,
    inviteEmail,
    roleLabel,
    dashboardUrl,
    loginUrl,
    signupUrl,
  });

  const fromAddress = sanitizeHeaderValue(
    process.env.RESEND_FROM_EMAIL || "BriefReady <onboarding@resend.dev>",
    200
  );

  // 6. Send email via Resend and report success ONLY when Resend confirms an email ID
  try {
    const resend = new Resend(resendApiKey);
    const { data, error } = await resend.emails.send({
      from: fromAddress,
      to: [inviteEmail],
      subject,
      html,
      text,
    });

    if (error || !data?.id) {
      return NextResponse.json(
        {
          sent: false,
          error: error?.message || "Email provider did not confirm delivery.",
          code: "EMAIL_SEND_FAILED",
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        sent: true,
        messageId: data.id,
        acceptUrl: dashboardUrl,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error sending email.";
    return NextResponse.json(
      { sent: false, error: message, code: "EMAIL_SEND_FAILED" },
      { status: 502 }
    );
  }
}
