import type { Timestamp } from "firebase/firestore";
import type { AnalysisRecord, ProjectType } from "@/types/analysis";

export type AccountType = "freelancer" | "client" | "company";
export type OrgRole = "owner" | "admin" | "pm" | "member";
export type InviteRole = "admin" | "pm" | "member";
export type ProjectVisibility = "workspace" | "restricted";

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  accountType: AccountType;
  roleLabel?: string;
  companyLabel?: string;
  onboardingCompleted: boolean;
  activeWorkspaceType: "personal" | "organization";
  activeOrgId?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface UserMembershipIndex {
  orgId: string;
  orgName: string;
  orgSlug: string;
  role: OrgRole;
  joinedAt?: Timestamp | string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description?: string;
  ownerId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface OrganizationMember {
  uid: string;
  orgId: string;
  displayName: string;
  email: string;
  role: OrgRole;
  invitedBy: string;
  inviteId?: string;
  joinedAt?: Timestamp | string;
}

export interface OrganizationInvitation {
  id: string;
  orgId: string;
  orgName: string;
  orgSlug: string;
  email: string;
  role: InviteRole;
  status: "pending" | "accepted" | "revoked";
  invitedBy: string;
  invitedByName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface WorkspaceProject {
  id: string;
  ownerId: string;
  ownerName: string;
  orgId?: string;
  visibility: ProjectVisibility;
  assignedMemberIds: string[];
  projectName: string;
  projectType: ProjectType;
  status: AnalysisRecord["status"];
  coveragePercent: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  openP0Count: number;
  analysis: AnalysisRecord;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ActivityLogEntry {
  id: string;
  orgId: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: "workspace" | "member" | "invitation" | "project";
  targetId: string;
  summary: string;
  createdAt?: Timestamp | string;
}

export interface ActiveWorkspace {
  type: "personal" | "organization";
  orgId?: string;
  orgName: string;
  orgSlug?: string;
  role?: OrgRole;
}

export const ACCOUNT_TYPE_META: Record<
  AccountType,
  { label: string; shortLabel: string; description: string; dashboardPath: string }
> = {
  freelancer: {
    label: "Freelancer",
    shortLabel: "Freelancer",
    description:
      "Analyze incoming client messages, verify evidence, and export clear project briefs for your solo engagements.",
    dashboardPath: "/dashboard",
  },
  client: {
    label: "Client",
    shortLabel: "Client",
    description:
      "Turn your rough project ideas into structured requirements and answer critical clarification questions before hiring.",
    dashboardPath: "/dashboard",
  },
  company: {
    label: "Company / Agency",
    shortLabel: "Company",
    description:
      "Create shared organization workspaces, invite team members with roles, and manage multiple client projects securely.",
    dashboardPath: "/workspace/company",
  },
};

export const ROLE_META: Record<OrgRole, { label: string; summary: string }> = {
  owner: {
    label: "Owner",
    summary: "Full workspace control, invites for all roles, member management, and settings.",
  },
  admin: {
    label: "Admin",
    summary: "Manage projects, invite Project Managers & Members, and oversee workspace access.",
  },
  pm: {
    label: "Project Manager",
    summary: "Create and manage company projects, assign team members, and update briefs.",
  },
  member: {
    label: "Member",
    summary: "Access workspace or assigned projects and resolve clarification questions.",
  },
};

export function canCreateOrgProject(role?: OrgRole): boolean {
  return role === "owner" || role === "admin" || role === "pm";
}

export function canManageOrgMembers(role?: OrgRole): boolean {
  return role === "owner" || role === "admin";
}

export function canInviteRole(actorRole: OrgRole | undefined, targetRole: InviteRole): boolean {
  if (actorRole === "owner") return true;
  if (actorRole === "admin") return targetRole === "pm" || targetRole === "member";
  return false;
}

export function canManageProjectMeta(
  role: OrgRole | undefined,
  project: Pick<WorkspaceProject, "ownerId" | "assignedMemberIds">,
  uid: string
): boolean {
  if (role === "owner" || role === "admin") return true;
  if (role === "pm") {
    return project.ownerId === uid || project.assignedMemberIds.includes(uid);
  }
  return false;
}
