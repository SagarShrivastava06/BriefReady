"use client";

import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";
import type { AnalysisRecord } from "@/types/analysis";
import type {
  AccountType,
  ActivityLogEntry,
  InviteRole,
  Organization,
  OrganizationInvitation,
  OrganizationMember,
  OrgRole,
  ProjectVisibility,
  UserMembershipIndex,
  UserProfile,
  WorkspaceProject,
} from "@/types/workspace";

function safeId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${random}`;
}

export function slugifyOrgName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base.length >= 2 ? base : "workspace";
}

function sanitizeAnalysisForFirestore(record: AnalysisRecord): AnalysisRecord {
  // Deep strip undefined fields so Firestore accepts native maps cleanly
  return JSON.parse(JSON.stringify(record)) as AnalysisRecord;
}

export function buildProjectPayload(params: {
  record: AnalysisRecord;
  ownerId: string;
  ownerName: string;
  orgId?: string;
  visibility?: ProjectVisibility;
  assignedMemberIds?: string[];
}) {
  const cleaned = sanitizeAnalysisForFirestore(params.record);
  const openP0Count = cleaned.clarificationQuestions.filter(
    (q) => q.priority === "P0" && !q.resolved
  ).length;

  const base: Record<string, unknown> = {
    id: cleaned.id,
    ownerId: params.ownerId,
    ownerName: params.ownerName.slice(0, 100) || "Member",
    visibility: params.visibility ?? "workspace",
    assignedMemberIds: (params.assignedMemberIds ?? []).slice(0, 20),
    projectName: cleaned.projectName.slice(0, 140) || "Untitled Project",
    projectType: cleaned.projectType,
    status: cleaned.status,
    coveragePercent: Math.min(100, Math.max(0, cleaned.completeness.coveragePercent)),
    confirmedCount: Math.max(0, cleaned.confirmedRequirements.length),
    unclearCount: Math.max(0, cleaned.unclearRequirements.length),
    missingCount: Math.max(0, cleaned.missingRequirements.length),
    openP0Count,
    analysis: cleaned,
  };

  if (params.orgId) {
    base.orgId = params.orgId;
  }

  return base;
}

// ------------------------------------------------------------
// User Profile & Onboarding
// ------------------------------------------------------------

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertOnboardingProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  accountType: AccountType;
  roleLabel?: string;
  companyLabel?: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  try {
    const existingSnap = await getDoc(doc(db, "users", params.uid));
    const displayName = params.displayName.trim().slice(0, 100) || "BriefReady User";
    const roleLabel = (params.roleLabel ?? "").trim().slice(0, 80);
    const companyLabel = (params.companyLabel ?? "").trim().slice(0, 120);

    if (existingSnap.exists()) {
      const updatePayload: Record<string, unknown> = {
        displayName,
        accountType: params.accountType,
        roleLabel,
        companyLabel,
        onboardingCompleted: true,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, "users", params.uid), updatePayload);
      return {
        ...(existingSnap.data() as UserProfile),
        displayName,
        accountType: params.accountType,
        roleLabel,
        companyLabel,
        onboardingCompleted: true,
      };
    }

    const createPayload = {
      uid: params.uid,
      email: params.email.trim().toLowerCase().slice(0, 160),
      displayName,
      accountType: params.accountType,
      roleLabel,
      companyLabel,
      onboardingCompleted: true,
      activeWorkspaceType: "personal" as const,
      activeOrgId: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, "users", params.uid), createPayload);
    return {
      ...createPayload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateActiveWorkspacePointer(params: {
  uid: string;
  activeWorkspaceType: "personal" | "organization";
  activeOrgId?: string;
}): Promise<void> {
  const path = `users/${params.uid}`;
  try {
    await updateDoc(doc(db, "users", params.uid), {
      activeWorkspaceType: params.activeWorkspaceType,
      activeOrgId: params.activeWorkspaceType === "organization" ? params.activeOrgId || "" : "",
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ------------------------------------------------------------
// Memberships & Workspace Switching
// ------------------------------------------------------------

export async function loadUserMemberships(uid: string): Promise<UserMembershipIndex[]> {
  const path = `users/${uid}/memberships`;
  try {
    const q = query(collection(db, "users", uid, "memberships"), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserMembershipIndex);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadPendingInvitesForEmail(
  email: string
): Promise<OrganizationInvitation[]> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];
  const path = "invitations (collectionGroup)";
  try {
    const q = query(
      collectionGroup(db, "invitations"),
      where("email", "==", normalized),
      where("status", "==", "pending"),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrganizationInvitation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ------------------------------------------------------------
// Organization Creation & Updates
// ------------------------------------------------------------

export async function createCompanyWorkspace(params: {
  uid: string;
  email: string;
  displayName: string;
  name: string;
  description?: string;
}): Promise<{ org: Organization; membership: UserMembershipIndex }> {
  const orgId = safeId("org");
  const cleanName = params.name.trim().slice(0, 120);
  const slug = slugifyOrgName(cleanName);
  const cleanDesc = (params.description ?? "").trim().slice(0, 500);
  const cleanDisplayName = params.displayName.trim().slice(0, 100) || "Owner";
  const activityId = safeId("act");
  const path = `organizations/${orgId}`;

  try {
    const batch = writeBatch(db);

    const orgRef = doc(db, "organizations", orgId);
    const memberRef = doc(db, "organizations", orgId, "members", params.uid);
    const indexRef = doc(db, "users", params.uid, "memberships", orgId);
    const activityRef = doc(db, "organizations", orgId, "activities", activityId);
    const userRef = doc(db, "users", params.uid);

    batch.set(orgRef, {
      id: orgId,
      name: cleanName,
      slug,
      description: cleanDesc,
      ownerId: params.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(memberRef, {
      uid: params.uid,
      orgId,
      displayName: cleanDisplayName,
      email: params.email.trim().toLowerCase().slice(0, 160),
      role: "owner",
      invitedBy: params.uid,
      joinedAt: serverTimestamp(),
    });

    batch.set(indexRef, {
      orgId,
      orgName: cleanName,
      orgSlug: slug,
      role: "owner",
      joinedAt: serverTimestamp(),
    });

    batch.set(activityRef, {
      id: activityId,
      orgId,
      actorId: params.uid,
      actorName: cleanDisplayName,
      action: "workspace.created",
      targetType: "workspace",
      targetId: orgId,
      summary: `${cleanDisplayName} created company workspace “${cleanName}”.`,
      createdAt: serverTimestamp(),
    });

    batch.update(userRef, {
      accountType: "company",
      activeWorkspaceType: "organization",
      activeOrgId: orgId,
      onboardingCompleted: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      org: { id: orgId, name: cleanName, slug, description: cleanDesc, ownerId: params.uid },
      membership: { orgId, orgName: cleanName, orgSlug: slug, role: "owner" },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadOrganization(orgId: string): Promise<Organization | null> {
  const path = `organizations/${orgId}`;
  try {
    const snap = await getDoc(doc(db, "organizations", orgId));
    if (!snap.exists()) return null;
    return snap.data() as Organization;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateOrganizationDetails(params: {
  orgId: string;
  actorId: string;
  actorName: string;
  name: string;
  description: string;
}): Promise<void> {
  const cleanName = params.name.trim().slice(0, 120);
  const slug = slugifyOrgName(cleanName);
  const cleanDesc = params.description.trim().slice(0, 500);
  const activityId = safeId("act");
  const path = `organizations/${params.orgId}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "organizations", params.orgId), {
      name: cleanName,
      slug,
      description: cleanDesc,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, "organizations", params.orgId, "activities", activityId), {
      id: activityId,
      orgId: params.orgId,
      actorId: params.actorId,
      actorName: params.actorName.slice(0, 100),
      action: "workspace.updated",
      targetType: "workspace",
      targetId: params.orgId,
      summary: `${params.actorName} updated workspace details to “${cleanName}”.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ------------------------------------------------------------
// Members, Invitations & Activity
// ------------------------------------------------------------

export async function loadOrgMembers(orgId: string): Promise<OrganizationMember[]> {
  const path = `organizations/${orgId}/members`;
  try {
    const q = query(collection(db, "organizations", orgId, "members"), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrganizationMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadOrgInvitations(orgId: string): Promise<OrganizationInvitation[]> {
  const path = `organizations/${orgId}/invitations`;
  try {
    const q = query(collection(db, "organizations", orgId, "invitations"), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrganizationInvitation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadOrgActivities(orgId: string): Promise<ActivityLogEntry[]> {
  const path = `organizations/${orgId}/activities`;
  try {
    const q = query(
      collection(db, "organizations", orgId, "activities"),
      orderBy("createdAt", "desc"),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityLogEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function inviteOrgMember(params: {
  orgId: string;
  orgName: string;
  orgSlug: string;
  email: string;
  role: InviteRole;
  actorId: string;
  actorName: string;
}): Promise<OrganizationInvitation> {
  const inviteId = safeId("inv");
  const normalizedEmail = params.email.trim().toLowerCase().slice(0, 160);
  const activityId = safeId("act");
  const path = `organizations/${params.orgId}/invitations/${inviteId}`;

  try {
    const batch = writeBatch(db);
    const invRef = doc(db, "organizations", params.orgId, "invitations", inviteId);
    const actRef = doc(db, "organizations", params.orgId, "activities", activityId);

    batch.set(invRef, {
      id: inviteId,
      orgId: params.orgId,
      orgName: params.orgName.slice(0, 120),
      orgSlug: params.orgSlug.slice(0, 100),
      email: normalizedEmail,
      role: params.role,
      status: "pending",
      invitedBy: params.actorId,
      invitedByName: params.actorName.slice(0, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(actRef, {
      id: activityId,
      orgId: params.orgId,
      actorId: params.actorId,
      actorName: params.actorName.slice(0, 100),
      action: "member.invited",
      targetType: "invitation",
      targetId: inviteId,
      summary: `${params.actorName} invited ${normalizedEmail} as ${params.role.toUpperCase()}.`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      id: inviteId,
      orgId: params.orgId,
      orgName: params.orgName,
      orgSlug: params.orgSlug,
      email: normalizedEmail,
      role: params.role,
      status: "pending",
      invitedBy: params.actorId,
      invitedByName: params.actorName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type SendInvitationEmailResult =
  | { sent: true; messageId: string; acceptUrl: string }
  | { sent: false; error: string; code?: string };

export async function sendInvitationEmail(params: {
  orgId: string;
  inviteId: string;
  idToken: string;
}): Promise<SendInvitationEmailResult> {
  try {
    const res = await fetch("/api/invitations/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.idToken}`,
      },
      body: JSON.stringify({
        orgId: params.orgId,
        inviteId: params.inviteId,
      }),
    });

    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }

    const data =
      payload && typeof payload === "object"
        ? (payload as Record<string, unknown>)
        : {};

    if (
      res.ok &&
      data.sent === true &&
      typeof data.messageId === "string" &&
      data.messageId.length > 0
    ) {
      return {
        sent: true,
        messageId: data.messageId,
        acceptUrl: typeof data.acceptUrl === "string" ? data.acceptUrl : "/dashboard",
      };
    }

    return {
      sent: false,
      error:
        typeof data.error === "string" && data.error.trim().length > 0
          ? data.error
          : "Email delivery could not be confirmed.",
      code: typeof data.code === "string" ? data.code : undefined,
    };
  } catch (err) {
    return {
      sent: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Network error while requesting email delivery.",
      code: "NETWORK_ERROR",
    };
  }
}

export async function acceptInvitation(params: {
  invitation: OrganizationInvitation;
  uid: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const { invitation } = params;
  const activityId = safeId("act");
  const cleanName = params.displayName.trim().slice(0, 100) || "Team Member";
  const path = `organizations/${invitation.orgId}/invitations/${invitation.id}`;

  try {
    const batch = writeBatch(db);

    batch.update(doc(db, "organizations", invitation.orgId, "invitations", invitation.id), {
      status: "accepted",
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, "organizations", invitation.orgId, "members", params.uid), {
      uid: params.uid,
      orgId: invitation.orgId,
      displayName: cleanName,
      email: params.email.trim().toLowerCase().slice(0, 160),
      role: invitation.role,
      invitedBy: invitation.invitedBy,
      inviteId: invitation.id,
      joinedAt: serverTimestamp(),
    });

    batch.set(doc(db, "users", params.uid, "memberships", invitation.orgId), {
      orgId: invitation.orgId,
      orgName: invitation.orgName,
      orgSlug: invitation.orgSlug,
      role: invitation.role,
      joinedAt: serverTimestamp(),
    });

    batch.set(doc(db, "organizations", invitation.orgId, "activities", activityId), {
      id: activityId,
      orgId: invitation.orgId,
      actorId: params.uid,
      actorName: cleanName,
      action: "member.joined",
      targetType: "member",
      targetId: params.uid,
      summary: `${cleanName} accepted the invitation and joined as ${invitation.role.toUpperCase()}.`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeInvitation(params: {
  orgId: string;
  inviteId: string;
  email: string;
  actorId: string;
  actorName: string;
}): Promise<void> {
  const activityId = safeId("act");
  const path = `organizations/${params.orgId}/invitations/${params.inviteId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "organizations", params.orgId, "invitations", params.inviteId), {
      status: "revoked",
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, "organizations", params.orgId, "activities", activityId), {
      id: activityId,
      orgId: params.orgId,
      actorId: params.actorId,
      actorName: params.actorName.slice(0, 100),
      action: "invitation.revoked",
      targetType: "invitation",
      targetId: params.inviteId,
      summary: `${params.actorName} revoked the invitation for ${params.email}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOrgMemberRole(params: {
  orgId: string;
  orgName: string;
  orgSlug: string;
  memberUid: string;
  memberName: string;
  newRole: Exclude<OrgRole, "owner">;
  actorId: string;
  actorName: string;
}): Promise<void> {
  const activityId = safeId("act");
  const path = `organizations/${params.orgId}/members/${params.memberUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "organizations", params.orgId, "members", params.memberUid), {
      role: params.newRole,
    });
    batch.update(doc(db, "users", params.memberUid, "memberships", params.orgId), {
      orgName: params.orgName,
      orgSlug: params.orgSlug,
      role: params.newRole,
    });
    batch.set(doc(db, "organizations", params.orgId, "activities", activityId), {
      id: activityId,
      orgId: params.orgId,
      actorId: params.actorId,
      actorName: params.actorName.slice(0, 100),
      action: "member.role_updated",
      targetType: "member",
      targetId: params.memberUid,
      summary: `${params.actorName} updated ${params.memberName}’s role to ${params.newRole.toUpperCase()}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeOrgMember(params: {
  orgId: string;
  memberUid: string;
  memberName: string;
  actorId: string;
  actorName: string;
}): Promise<void> {
  const activityId = safeId("act");
  const path = `organizations/${params.orgId}/members/${params.memberUid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, "organizations", params.orgId, "members", params.memberUid));
    batch.delete(doc(db, "users", params.memberUid, "memberships", params.orgId));
    batch.set(doc(db, "organizations", params.orgId, "activities", activityId), {
      id: activityId,
      orgId: params.orgId,
      actorId: params.actorId,
      actorName: params.actorName.slice(0, 100),
      action: "member.removed",
      targetType: "member",
      targetId: params.memberUid,
      summary: `${params.actorName} removed ${params.memberName} from the workspace.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------
// Projects (Personal & Organization Scoped)
// ------------------------------------------------------------

export async function loadPersonalProjects(uid: string): Promise<WorkspaceProject[]> {
  const path = `users/${uid}/projects`;
  try {
    const q = query(
      collection(db, "users", uid, "projects"),
      where("ownerId", "==", uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WorkspaceProject);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadOrgProjects(params: {
  orgId: string;
  uid: string;
  role: OrgRole;
}): Promise<WorkspaceProject[]> {
  const path = `organizations/${params.orgId}/projects`;
  const colRef = collection(db, "organizations", params.orgId, "projects");

  try {
    if (params.role === "owner" || params.role === "admin") {
      const snap = await getDocs(query(colRef, limit(50)));
      return snap.docs.map((d) => d.data() as WorkspaceProject);
    }

    // For PM / Member, issue bounded queries aligned strictly with Firestore Security Rules
    const [workspaceSnap, assignedSnap, ownedSnap] = await Promise.all([
      getDocs(query(colRef, where("visibility", "==", "workspace"), limit(50))),
      getDocs(query(colRef, where("assignedMemberIds", "array-contains", params.uid), limit(50))),
      getDocs(query(colRef, where("ownerId", "==", params.uid), limit(50))),
    ]);

    const merged = new Map<string, WorkspaceProject>();
    for (const snap of [workspaceSnap, assignedSnap, ownedSnap]) {
      for (const d of snap.docs) {
        merged.set(d.id, d.data() as WorkspaceProject);
      }
    }
    return Array.from(merged.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createWorkspaceProject(params: {
  uid: string;
  displayName: string;
  orgId?: string;
  record: AnalysisRecord;
  visibility?: ProjectVisibility;
  assignedMemberIds?: string[];
}): Promise<void> {
  const payload = buildProjectPayload({
    record: params.record,
    ownerId: params.uid,
    ownerName: params.displayName,
    orgId: params.orgId,
    visibility: params.visibility,
    assignedMemberIds: params.assignedMemberIds,
  });

  if (params.orgId) {
    const path = `organizations/${params.orgId}/projects/${params.record.id}`;
    const activityId = safeId("act");
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "organizations", params.orgId, "projects", params.record.id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, "organizations", params.orgId, "activities", activityId), {
        id: activityId,
        orgId: params.orgId,
        actorId: params.uid,
        actorName: params.displayName.slice(0, 100),
        action: "project.created",
        targetType: "project",
        targetId: params.record.id,
        summary: `${params.displayName} created project “${params.record.projectName}”.`,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    const path = `users/${params.uid}/projects/${params.record.id}`;
    try {
      await setDoc(doc(db, "users", params.uid, "projects", params.record.id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function updateWorkspaceProject(params: {
  uid: string;
  displayName: string;
  orgId?: string;
  record: AnalysisRecord;
  memberTierOnly?: boolean;
  visibility?: ProjectVisibility;
  assignedMemberIds?: string[];
  logSummary?: string;
}): Promise<void> {
  const cleaned = sanitizeAnalysisForFirestore(params.record);
  const openP0Count = cleaned.clarificationQuestions.filter(
    (q) => q.priority === "P0" && !q.resolved
  ).length;

  if (params.orgId) {
    const path = `organizations/${params.orgId}/projects/${params.record.id}`;
    try {
      const updateData: Record<string, unknown> = params.memberTierOnly
        ? {
            analysis: cleaned,
            openP0Count,
            updatedAt: serverTimestamp(),
          }
        : {
            projectName: cleaned.projectName.slice(0, 140),
            projectType: cleaned.projectType,
            status: cleaned.status,
            coveragePercent: Math.min(100, Math.max(0, cleaned.completeness.coveragePercent)),
            confirmedCount: Math.max(0, cleaned.confirmedRequirements.length),
            unclearCount: Math.max(0, cleaned.unclearRequirements.length),
            missingCount: Math.max(0, cleaned.missingRequirements.length),
            openP0Count,
            analysis: cleaned,
            updatedAt: serverTimestamp(),
          };

      if (!params.memberTierOnly && params.visibility) {
        updateData.visibility = params.visibility;
      }
      if (!params.memberTierOnly && params.assignedMemberIds) {
        updateData.assignedMemberIds = params.assignedMemberIds.slice(0, 20);
      }

      if (params.logSummary) {
        const activityId = safeId("act");
        const batch = writeBatch(db);
        batch.update(doc(db, "organizations", params.orgId, "projects", params.record.id), updateData);
        batch.set(doc(db, "organizations", params.orgId, "activities", activityId), {
          id: activityId,
          orgId: params.orgId,
          actorId: params.uid,
          actorName: params.displayName.slice(0, 100),
          action: "project.updated",
          targetType: "project",
          targetId: params.record.id,
          summary: params.logSummary.slice(0, 300),
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await updateDoc(doc(db, "organizations", params.orgId, "projects", params.record.id), updateData);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const path = `users/${params.uid}/projects/${params.record.id}`;
    try {
      await updateDoc(doc(db, "users", params.uid, "projects", params.record.id), {
        projectName: cleaned.projectName.slice(0, 140),
        projectType: cleaned.projectType,
        status: cleaned.status,
        coveragePercent: Math.min(100, Math.max(0, cleaned.completeness.coveragePercent)),
        confirmedCount: Math.max(0, cleaned.confirmedRequirements.length),
        unclearCount: Math.max(0, cleaned.unclearRequirements.length),
        missingCount: Math.max(0, cleaned.missingRequirements.length),
        openP0Count,
        analysis: cleaned,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function deleteWorkspaceProject(params: {
  uid: string;
  displayName: string;
  projectId: string;
  projectName: string;
  orgId?: string;
}): Promise<void> {
  if (params.orgId) {
    const path = `organizations/${params.orgId}/projects/${params.projectId}`;
    const activityId = safeId("act");
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, "organizations", params.orgId, "projects", params.projectId));
      batch.set(doc(db, "organizations", params.orgId, "activities", activityId), {
        id: activityId,
        orgId: params.orgId,
        actorId: params.uid,
        actorName: params.displayName.slice(0, 100),
        action: "project.deleted",
        targetType: "project",
        targetId: params.projectId,
        summary: `${params.displayName} deleted project “${params.projectName}”.`,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  } else {
    const path = `users/${params.uid}/projects/${params.projectId}`;
    try {
      await deleteDoc(doc(db, "users", params.uid, "projects", params.projectId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}
