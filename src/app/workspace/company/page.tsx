"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertCircle,
  Building2,
  Check,
  FilePlus2,
  FolderKanban,
  Loader2,
  Mail,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { formatUserFacingError } from "@/lib/firestore-errors";
import {
  acceptInvitation,
  createCompanyWorkspace,
  deleteWorkspaceProject,
  inviteOrgMember,
  loadOrgActivities,
  loadOrgInvitations,
  loadOrgMembers,
  loadOrganization,
  removeOrgMember,
  revokeInvitation,
  sendInvitationEmail,
  updateOrganizationDetails,
  updateOrgMemberRole,
} from "@/lib/workspace-service";
import {
  canCreateOrgProject,
  canInviteRole,
  canManageOrgMembers,
  ROLE_META,
  type ActivityLogEntry,
  type InviteRole,
  type Organization,
  type OrganizationInvitation,
  type OrganizationMember,
  type OrgRole,
} from "@/types/workspace";

type CompanyTab = "projects" | "team" | "activity" | "settings";

function CompanyWorkspaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    authReady,
    emailVerified,
    profile,
    memberships,
    activeWorkspace,
    pendingInvites,
    workspaceProjects,
    switchWorkspace,
    refreshWorkspaceData,
  } = useAuthWorkspace();

  const [tab, setTab] = useState<CompanyTab>("projects");
  const [showCreateOrg, setShowCreateOrg] = useState(searchParams.get("new") === "1");

  // Create org form
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgDesc, setNewOrgDesc] = useState("");
  const [creatingOrg, setCreatingOrg] = useState(false);

  // Active org data
  const [orgDetails, setOrgDetails] = useState<Organization | null>(null);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [invitations, setInvitations] = useState<OrganizationInvitation[]>([]);
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  const [loadingOrg, setLoadingOrg] = useState(false);

  // Invite form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<InviteRole>("member");
  const [inviting, setInviting] = useState(false);

  // Edit org settings form
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedSettings, setSavedSettings] = useState(false);

  // Feedback / actions
  const [error, setError] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [resendingInviteId, setResendingInviteId] = useState<string | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [confirmDeleteProjId, setConfirmDeleteProjId] = useState<string | null>(null);

  const orgId = activeWorkspace.type === "organization" ? activeWorkspace.orgId : undefined;
  const currentRole = activeWorkspace.role;

  const loadActiveOrgData = useCallback(async () => {
    if (!orgId || !user || !emailVerified) return;
    setLoadingOrg(true);
    setError(null);
    try {
      const [org, memberList, activityList] = await Promise.all([
        loadOrganization(orgId),
        loadOrgMembers(orgId),
        loadOrgActivities(orgId),
      ]);
      setOrgDetails(org);
      setEditName(org?.name || "");
      setEditDesc(org?.description || "");
      setMembers(memberList);
      setActivities(activityList);

      if (canManageOrgMembers(currentRole)) {
        const invList = await loadOrgInvitations(orgId).catch(() => []);
        setInvitations(invList);
      } else {
        setInvitations([]);
      }
    } catch (err) {
      setError(formatUserFacingError(err, "Unable to load organization workspace data."));
    } finally {
      setLoadingOrg(false);
    }
  }, [orgId, user, emailVerified, currentRole]);

  useEffect(() => {
    if (!orgId || !user || !emailVerified) return;
    let cancelled = false;
    const shouldLoadInvites = canManageOrgMembers(currentRole);

    Promise.all([
      loadOrganization(orgId),
      loadOrgMembers(orgId),
      loadOrgActivities(orgId),
      shouldLoadInvites
        ? loadOrgInvitations(orgId).catch(() => [] as OrganizationInvitation[])
        : Promise.resolve([] as OrganizationInvitation[]),
    ])
      .then(([org, memberList, activityList, invList]) => {
        if (cancelled) return;
        setOrgDetails(org);
        setEditName(org?.name || "");
        setEditDesc(org?.description || "");
        setMembers(memberList);
        setActivities(activityList);
        setInvitations(invList);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(formatUserFacingError(err, "Unable to load organization workspace data."));
      });

    return () => {
      cancelled = true;
    };
  }, [orgId, user, emailVerified, currentRole]);

  const actorName =
    profile?.displayName || user?.displayName || user?.email?.split("@")[0] || "Member";

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    if (newOrgName.trim().length < 2) {
      setError("Company workspace name must be at least 2 characters.");
      return;
    }
    setError(null);
    setCreatingOrg(true);
    try {
      await createCompanyWorkspace({
        uid: user.uid,
        email: user.email,
        displayName: actorName,
        name: newOrgName.trim(),
        description: newOrgDesc.trim(),
      });
      setNewOrgName("");
      setNewOrgDesc("");
      setShowCreateOrg(false);
      await refreshWorkspaceData();
      setStatusMsg("Company workspace created and set as active.");
    } catch (err) {
      setError(formatUserFacingError(err, "Could not create company workspace."));
    } finally {
      setCreatingOrg(false);
    }
  };

  const handleAcceptInvite = async (inv: OrganizationInvitation) => {
    if (!user?.email) return;
    setError(null);
    setAcceptingId(inv.id);
    try {
      await acceptInvitation({
        invitation: inv,
        uid: user.uid,
        email: user.email,
        displayName: actorName,
      });
      await switchWorkspace({ type: "organization", orgId: inv.orgId }).catch(async () => {
        await refreshWorkspaceData();
      });
      setStatusMsg(`Joined ${inv.orgName} as ${ROLE_META[inv.role].label}.`);
    } catch (err) {
      setError(formatUserFacingError(err, "Could not accept invitation."));
    } finally {
      setAcceptingId(null);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !orgDetails || !user) return;
    if (!inviteEmail.trim().includes("@")) {
      setError("Enter a valid email address to invite.");
      return;
    }
    if (!canInviteRole(currentRole, inviteRole)) {
      setError("Your role cannot send invitations for that permission level.");
      return;
    }
    setError(null);
    setWarningMsg(null);
    setStatusMsg(null);
    setInviting(true);
    try {
      const createdInvite = await inviteOrgMember({
        orgId,
        orgName: orgDetails.name,
        orgSlug: orgDetails.slug,
        email: inviteEmail,
        role: inviteRole,
        actorId: user.uid,
        actorName,
      });
      setInviteEmail("");

      try {
        const idToken = await user.getIdToken();
        const emailResult = await sendInvitationEmail({
          orgId,
          inviteId: createdInvite.id,
          idToken,
        });

        if (emailResult.sent) {
          setStatusMsg(
            `Invitation saved and email sent to ${createdInvite.email}. They can accept from their dashboard after signing in with that verified email.`
          );
        } else {
          setWarningMsg(
            `Invitation saved for ${createdInvite.email}, but the email could not be sent: ${emailResult.error} They can still accept from their dashboard once signed in with that verified email.`
          );
        }
      } catch (emailErr) {
        const emailMessage =
          emailErr instanceof Error ? emailErr.message : "Unable to trigger invitation email.";
        setWarningMsg(
          `Invitation saved for ${createdInvite.email}, but the email could not be sent: ${emailMessage} They can still accept from their dashboard once signed in with that verified email.`
        );
      }

      await loadActiveOrgData();
    } catch (err) {
      setError(formatUserFacingError(err, "Failed to save invitation."));
    } finally {
      setInviting(false);
    }
  };

  const handleResendInviteEmail = async (inv: OrganizationInvitation) => {
    if (!orgId || !user) return;
    setError(null);
    setWarningMsg(null);
    setStatusMsg(null);
    setResendingInviteId(inv.id);
    try {
      const idToken = await user.getIdToken();
      const emailResult = await sendInvitationEmail({
        orgId,
        inviteId: inv.id,
        idToken,
      });
      if (emailResult.sent) {
        setStatusMsg(`Invitation email sent to ${inv.email}.`);
      } else {
        setWarningMsg(
          `Invitation remains saved for ${inv.email}, but the email could not be sent: ${emailResult.error}`
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to send invitation email.";
      setWarningMsg(
        `Invitation remains saved for ${inv.email}, but the email could not be sent: ${message}`
      );
    } finally {
      setResendingInviteId(null);
    }
  };

  const handleChangeRole = async (member: OrganizationMember, newRole: Exclude<OrgRole, "owner">) => {
    if (!orgId || !orgDetails || !user) return;
    setError(null);
    try {
      await updateOrgMemberRole({
        orgId,
        orgName: orgDetails.name,
        orgSlug: orgDetails.slug,
        memberUid: member.uid,
        memberName: member.displayName,
        newRole,
        actorId: user.uid,
        actorName,
      });
      setStatusMsg(`Updated ${member.displayName} to ${ROLE_META[newRole].label}.`);
      await loadActiveOrgData();
      await refreshWorkspaceData();
    } catch (err) {
      setError(formatUserFacingError(err, "Unable to update member role."));
    }
  };

  const handleRemoveMember = async (member: OrganizationMember) => {
    if (!orgId || !user) return;
    setError(null);
    try {
      await removeOrgMember({
        orgId,
        memberUid: member.uid,
        memberName: member.displayName,
        actorId: user.uid,
        actorName,
      });
      setConfirmRemoveUid(null);
      setStatusMsg(`Removed ${member.displayName} from ${orgDetails?.name || "workspace"}.`);
      await loadActiveOrgData();
      await refreshWorkspaceData();
    } catch (err) {
      setError(formatUserFacingError(err, "Unable to remove team member."));
    }
  };

  const handleRevokeInvite = async (inv: OrganizationInvitation) => {
    if (!orgId || !user) return;
    setError(null);
    try {
      await revokeInvitation({
        orgId,
        inviteId: inv.id,
        email: inv.email,
        actorId: user.uid,
        actorName,
      });
      await loadActiveOrgData();
    } catch (err) {
      setError(formatUserFacingError(err, "Unable to revoke invitation."));
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !user || !editName.trim()) return;
    setError(null);
    setSavingSettings(true);
    try {
      await updateOrganizationDetails({
        orgId,
        actorId: user.uid,
        actorName,
        name: editName,
        description: editDesc,
      });
      setSavedSettings(true);
      setTimeout(() => setSavedSettings(false), 2000);
      await loadActiveOrgData();
      await refreshWorkspaceData();
    } catch (err) {
      setError(formatUserFacingError(err, "Unable to update workspace settings."));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteProject = async (projectId: string, projectName: string) => {
    if (!orgId || !user) return;
    setError(null);
    try {
      await deleteWorkspaceProject({
        uid: user.uid,
        displayName: actorName,
        projectId,
        projectName,
        orgId,
      });
      setConfirmDeleteProjId(null);
      await refreshWorkspaceData();
      await loadActiveOrgData();
    } catch (err) {
      setError(formatUserFacingError(err, "Unable to delete project."));
    }
  };

  // Unauthenticated gate
  if (authReady && !user) {
    return (
      <AppShell title="Company Workspace">
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-surface p-8 text-center">
          <Building2 className="mx-auto h-9 w-9 text-accent" />
          <h2 className="mt-4 font-display text-xl font-bold text-foreground">
            Sign in to manage company workspaces
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Company workspaces isolate projects, team roles, email invitations, and activity history inside organization-scoped Firestore collections.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              Create account
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  // Unverified email gate
  if (authReady && user && !emailVerified) {
    return (
      <AppShell title="Company Workspace">
        <div className="mx-auto max-w-lg rounded-xl border border-unclear-border bg-unclear-soft/60 p-8 text-center">
          <Mail className="mx-auto h-9 w-9 text-unclear" />
          <h2 className="mt-4 font-display text-xl font-bold text-foreground">
            Verify your email first
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            To protect multi-tenant company workspaces, Firestore security rules require a verified email address before creating or joining organizations.
          </p>
          <Link
            href="/onboarding"
            className="mt-6 inline-flex rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Go to verification
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Company Workspace"
      subtitle={
        orgId ? `${activeWorkspace.orgName} · ${ROLE_META[currentRole || "member"].label}` : "Multi-tenant organizations"
      }
      actions={
        <button
          type="button"
          onClick={() => setShowCreateOrg((prev) => !prev)}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          New Company
        </button>
      }
    >
      {/* Status / Warning / Error Alerts */}
      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-missing-border bg-missing-soft/60 p-4 text-xs text-foreground">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-missing" />
          <span>{error}</span>
        </div>
      )}
      {warningMsg && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-unclear-border bg-unclear-soft/60 p-4 text-xs text-foreground">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-unclear" />
          <span>{warningMsg}</span>
        </div>
      )}
      {statusMsg && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-confirmed-border bg-confirmed-soft/60 p-4 text-xs text-foreground">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-confirmed" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Pending Invitations for the signed-in user */}
      {pendingInvites.length > 0 && (
        <section className="mb-6 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-display text-sm font-semibold text-foreground">
            Pending invitations sent to {user?.email}
          </h2>
          <div className="mt-3 divide-y divide-border">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col justify-between gap-3 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="text-xs">
                  <p className="font-semibold text-foreground">{inv.orgName}</p>
                  <p className="text-muted-foreground">
                    Invited by {inv.invitedByName} · Role:{" "}
                    <span className="font-medium uppercase text-foreground">{inv.role}</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={acceptingId === inv.id}
                  onClick={() => handleAcceptInvite(inv)}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                >
                  {acceptingId === inv.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Accept & join
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Create New Company Workspace Panel */}
      {(showCreateOrg || !orgId) && (
        <section className="mb-6 rounded-xl border border-border bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-foreground">
            Create a company workspace
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Separate organization projects from your personal account. You’ll start as Owner with permission to invite Admins, Project Managers, and Members.
          </p>
          <form onSubmit={handleCreateOrg} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-org-name" className="block text-xs font-medium text-foreground">
                Company name *
              </label>
              <input
                id="new-org-name"
                type="text"
                required
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="e.g. Studio Meridian"
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="new-org-desc" className="block text-xs font-medium text-foreground">
                Description <span className="font-normal text-subtle-foreground">(optional)</span>
              </label>
              <input
                id="new-org-desc"
                type="text"
                value={newOrgDesc}
                onChange={(e) => setNewOrgDesc(e.target.value)}
                placeholder="e.g. Client delivery & requirements team"
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={creatingOrg}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
              >
                {creatingOrg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create workspace
              </button>
              {orgId && (
                <button
                  type="button"
                  onClick={() => setShowCreateOrg(false)}
                  className="rounded-lg border border-border px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {!orgId && memberships.length > 0 && (
            <div className="mt-6 border-t border-border pt-4">
              <p className="text-xs font-medium text-foreground">Or switch into an existing company workspace:</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {memberships.map((m) => (
                  <button
                    key={m.orgId}
                    type="button"
                    onClick={async () => {
                      await switchWorkspace({ type: "organization", orgId: m.orgId });
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-muted/50 px-3 py-2 text-xs font-medium text-foreground hover:border-accent"
                  >
                    <Building2 className="h-3.5 w-3.5 text-accent" />
                    <span>{m.orgName}</span>
                    <span className="text-subtle-foreground">· {ROLE_META[m.role].label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Active Organization Console */}
      {orgId && (
        <>
          <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">
                  {orgDetails?.name || activeWorkspace.orgName}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {orgDetails?.description || "Multi-tenant BriefReady company workspace."}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-subtle-foreground">
                  <span>Your role: <strong className="font-medium text-foreground">{ROLE_META[currentRole || "member"].label}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{members.length} members</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{workspaceProjects.length} accessible projects</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-confirmed" />
                <span className="text-xs font-medium text-confirmed">Tenant isolated</span>
              </div>
            </div>
          </section>

          {/* Tabs */}
          <div className="mt-6 border-b border-border">
            <div role="tablist" className="-mb-px flex gap-1 overflow-x-auto">
              {(
                [
                  { id: "projects", label: "Projects", icon: FolderKanban },
                  { id: "team", label: `Team & Invites (${members.length})`, icon: Users },
                  { id: "activity", label: "Activity History", icon: Activity },
                  { id: "settings", label: "Workspace Settings", icon: Settings },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                      active
                        ? "border-accent text-accent"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6">
            {tab === "projects" && (
              <div className="rounded-xl border border-border bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-foreground">
                      Company projects
                    </h3>
                    <p className="text-xs text-subtle-foreground">
                      Owners and Admins see all projects; PMs and Members see workspace-wide and assigned projects.
                    </p>
                  </div>
                  {canCreateOrgProject(currentRole) ? (
                    <Link
                      href="/workspace"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      New Project Analysis
                    </Link>
                  ) : (
                    <span className="text-xs text-subtle-foreground">
                      Members cannot create new org projects
                    </span>
                  )}
                </div>

                {workspaceProjects.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <FolderKanban className="mx-auto h-8 w-8 text-subtle-foreground" />
                    <p className="mt-3 text-sm font-semibold text-foreground">
                      No company projects yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {canCreateOrgProject(currentRole)
                        ? "Run a requirement analysis in this workspace to create the first company project."
                        : "Projects shared with you or visible to the whole workspace will appear here."}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {workspaceProjects.map((proj) => {
                      const canDel =
                        canManageOrgMembers(currentRole) ||
                        (currentRole === "pm" && proj.ownerId === user?.uid);
                      const isConfirm = confirmDeleteProjId === proj.id;

                      return (
                        <div
                          key={proj.id}
                          className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/analysis/${proj.id}`}
                              className="block truncate font-display text-sm font-semibold text-foreground hover:text-accent"
                            >
                              {proj.projectName}
                            </Link>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-subtle-foreground">
                              <span>{proj.projectType}</span>
                              <span aria-hidden="true">·</span>
                              <span>Owner: {proj.ownerName}</span>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{proj.visibility}</span>
                              <span aria-hidden="true">·</span>
                              <span>{proj.status}</span>
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="mr-2 text-xs text-subtle-foreground tabular-nums">
                              {proj.coveragePercent}% coverage · {proj.openP0Count} P0 open
                            </span>
                            {isConfirm ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProject(proj.id, proj.projectName)}
                                  className="rounded-lg bg-missing px-3 py-1.5 text-xs font-semibold text-white"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProjId(null)}
                                  className="rounded-lg border border-border px-2.5 py-1.5 text-xs"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <Link
                                  href={`/analysis/${proj.id}`}
                                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                                >
                                  Open
                                </Link>
                                {canDel && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProjId(proj.id)}
                                    aria-label={`Delete ${proj.projectName}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-subtle-foreground hover:bg-missing-soft hover:text-missing"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === "team" && (
              <div className="space-y-6">
                {/* Invite member form */}
                {canManageOrgMembers(currentRole) && (
                  <form
                    onSubmit={handleSendInvite}
                    className="rounded-xl border border-border bg-surface p-5"
                  >
                    <h3 className="font-display text-sm font-semibold text-foreground">
                      Invite team member by email
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Only verified accounts matching the exact invited email can accept and join with the assigned role.
                    </p>
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                      <input
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="colleague@company.com"
                        className="flex-1 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                      />
                      <select
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as InviteRole)}
                        className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                      >
                        {currentRole === "owner" && <option value="admin">Admin</option>}
                        <option value="pm">Project Manager</option>
                        <option value="member">Member</option>
                      </select>
                      <button
                        type="submit"
                        disabled={inviting}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                      >
                        {inviting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Send invite
                      </button>
                    </div>
                  </form>
                )}

                {/* Active Members */}
                <div className="rounded-xl border border-border bg-surface">
                  <div className="border-b border-border px-5 py-4">
                    <h3 className="font-display text-sm font-semibold text-foreground">
                      Workspace members
                    </h3>
                  </div>
                  {loadingOrg ? (
                    <div className="p-6 text-xs text-muted-foreground">Loading members...</div>
                  ) : (
                    <div className="divide-y divide-border">
                      {members.map((m) => {
                        const isSelf = m.uid === user?.uid;
                        const canEditRole =
                          m.role !== "owner" &&
                          !isSelf &&
                          (currentRole === "owner" ||
                            (currentRole === "admin" &&
                              (m.role === "pm" || m.role === "member")));
                        const canRemove = canEditRole || (isSelf && m.role !== "owner");

                        return (
                          <div
                            key={m.uid}
                            className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground">
                                {m.displayName}{" "}
                                {isSelf && (
                                  <span className="font-normal text-subtle-foreground">(You)</span>
                                )}
                              </p>
                              <p className="text-xs text-subtle-foreground">{m.email}</p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {canEditRole ? (
                                <select
                                  value={m.role}
                                  onChange={(e) =>
                                    handleChangeRole(
                                      m,
                                      e.target.value as Exclude<OrgRole, "owner">
                                    )
                                  }
                                  className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground"
                                >
                                  {currentRole === "owner" && (
                                    <option value="admin">Admin</option>
                                  )}
                                  <option value="pm">Project Manager</option>
                                  <option value="member">Member</option>
                                </select>
                              ) : (
                                <span className="text-xs font-medium text-foreground">
                                  {ROLE_META[m.role].label}
                                </span>
                              )}

                              {canRemove &&
                                (confirmRemoveUid === m.uid ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveMember(m)}
                                      className="rounded-lg bg-missing px-2.5 py-1.5 text-xs font-semibold text-white"
                                    >
                                      {isSelf ? "Leave" : "Remove"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveUid(null)}
                                      className="rounded-lg border border-border px-2 py-1.5 text-xs"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveUid(m.uid)}
                                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-missing"
                                  >
                                    {isSelf ? "Leave" : "Remove"}
                                  </button>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Pending / Past Invitations */}
                {canManageOrgMembers(currentRole) && invitations.length > 0 && (
                  <div className="rounded-xl border border-border bg-surface">
                    <div className="border-b border-border px-5 py-4">
                      <h3 className="font-display text-sm font-semibold text-foreground">
                        Sent invitations
                      </h3>
                    </div>
                    <div className="divide-y divide-border">
                      {invitations.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex flex-col justify-between gap-2 px-5 py-3.5 text-xs sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="font-medium text-foreground">{inv.email}</p>
                            <p className="text-subtle-foreground">
                              Role: {ROLE_META[inv.role].label} · Status:{" "}
                              <span
                                className={
                                  inv.status === "accepted"
                                    ? "font-medium text-confirmed"
                                    : inv.status === "pending"
                                      ? "font-medium text-unclear"
                                      : "text-subtle-foreground"
                                }
                              >
                                {inv.status}
                              </span>
                            </p>
                          </div>
                          {inv.status === "pending" &&
                            (currentRole === "owner" ||
                              (currentRole === "admin" &&
                                (inv.role === "pm" || inv.role === "member"))) && (
                              <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
                                <button
                                  type="button"
                                  disabled={resendingInviteId === inv.id}
                                  onClick={() => handleResendInviteEmail(inv)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-foreground hover:bg-surface-muted disabled:opacity-60"
                                >
                                  {resendingInviteId === inv.id && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  Resend email
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRevokeInvite(inv)}
                                  className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-missing"
                                >
                                  Revoke
                                </button>
                              </div>
                            )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "activity" && (
              <div className="rounded-xl border border-border bg-surface">
                <div className="border-b border-border px-5 py-4">
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    Immutable activity history
                  </h3>
                  <p className="text-xs text-subtle-foreground">
                    Append-only audit trail protected by Firestore rules (updates and deletions are disabled).
                  </p>
                </div>
                {activities.length === 0 ? (
                  <p className="px-5 py-10 text-center text-xs text-muted-foreground">
                    No activity entries recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {activities.map((act) => {
                      const ts =
                        act.createdAt && typeof act.createdAt === "object" && "toDate" in act.createdAt
                          ? act.createdAt.toDate().toLocaleString()
                          : "Just now";
                      return (
                        <div key={act.id} className="px-5 py-3.5 text-xs">
                          <p className="font-medium text-foreground">{act.summary}</p>
                          <p className="mt-0.5 text-subtle-foreground">
                            <span className="font-mono">{act.action}</span> · {ts}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === "settings" && (
              <div className="rounded-xl border border-border bg-surface p-6">
                <h3 className="font-display text-base font-semibold text-foreground">
                  Workspace settings
                </h3>
                {canManageOrgMembers(currentRole) ? (
                  <form onSubmit={handleSaveSettings} className="mt-4 max-w-lg space-y-4">
                    <div>
                      <label htmlFor="edit-org-name" className="block text-xs font-medium text-foreground">
                        Company name
                      </label>
                      <input
                        id="edit-org-name"
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-org-desc" className="block text-xs font-medium text-foreground">
                        Description
                      </label>
                      <textarea
                        id="edit-org-desc"
                        rows={3}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                      >
                        {savingSettings && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Save workspace
                      </button>
                      {savedSettings && (
                        <span className="text-xs font-medium text-confirmed">Saved</span>
                      )}
                    </div>
                  </form>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Only workspace Owners and Admins can update company workspace details.
                  </p>
                )}

                <div className="mt-6 border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={async () => {
                      await switchWorkspace({ type: "personal" });
                      router.push("/dashboard");
                    }}
                    className="rounded-lg border border-border px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    Switch back to Personal Workspace
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </AppShell>
  );
}

export default function CompanyWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-64">
          <div className="mx-auto max-w-6xl space-y-4">
            <div className="h-24 animate-pulse rounded-xl bg-surface-muted" />
            <div className="h-64 animate-pulse rounded-xl bg-surface-muted" />
          </div>
        </div>
      }
    >
      <CompanyWorkspaceContent />
    </Suspense>
  );
}
