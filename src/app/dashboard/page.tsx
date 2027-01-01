"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  FilePlus2,
  FolderOpen,
  Loader2,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { useBriefs } from "@/components/providers/briefs-provider";
import { formatUserFacingError } from "@/lib/firestore-errors";
import { SAMPLE_CLIENT_REQUEST } from "@/lib/sample-data";
import { acceptInvitation } from "@/lib/workspace-service";
import { ACCOUNT_TYPE_META, type OrganizationInvitation } from "@/types/workspace";

export default function DashboardPage() {
  const router = useRouter();
  const {
    user,
    emailVerified,
    profile,
    activeWorkspace,
    memberships,
    pendingInvites,
    refreshWorkspaceData,
  } = useAuthWorkspace();
  const { briefs, hydrated, isCloudSynced } = useBriefs();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const totalAnalyses = briefs.length;
  const completedAnalyses = briefs.filter((b) => b.status === "Ready for Client").length;
  const openBlockers = briefs.reduce(
    (sum, b) =>
      sum + b.clarificationQuestions.filter((q) => q.priority === "P0" && !q.resolved).length,
    0
  );
  const recentBriefs = briefs.slice(0, 5);

  const heading =
    activeWorkspace.type === "organization"
      ? activeWorkspace.orgName
      : profile?.accountType === "client"
        ? "Client Project Overview"
        : profile?.accountType === "freelancer"
          ? "Freelancer Workspace"
          : "Welcome to BriefReady";

  const subheading =
    activeWorkspace.type === "organization"
      ? "Shared company workspace with role-based project access and audit history."
      : profile?.accountType === "client"
        ? "Clarify your project ideas before sharing scope with freelancers or agencies."
        : "Let’s turn your next client request into a clear project plan.";

  const handleAcceptInvite = async (inv: OrganizationInvitation) => {
    if (!user?.email) return;
    setInviteError(null);
    setAcceptingId(inv.id);
    try {
      await acceptInvitation({
        invitation: inv,
        uid: user.uid,
        email: user.email,
        displayName:
          profile?.displayName || user.displayName || user.email.split("@")[0] || "Member",
      });
      await refreshWorkspaceData();
      router.push("/workspace/company");
    } catch (err) {
      setInviteError(formatUserFacingError(err, "Unable to accept invitation."));
      setAcceptingId(null);
    }
  };

  return (
    <AppShell
      title="Overview"
      subtitle={
        isCloudSynced
          ? activeWorkspace.type === "organization"
            ? `${activeWorkspace.orgName} · Synced`
            : `${profile ? ACCOUNT_TYPE_META[profile.accountType].label : "Personal"} · Synced`
          : "Browser-local guest mode"
      }
      actions={
        <Link
          href="/workspace"
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover sm:text-sm"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>New Analysis</span>
        </Link>
      }
    >
      {/* Email verification reminder for newly signed-up Email/Password users */}
      {user && !emailVerified && (
        <div className="mb-6 flex flex-col justify-between gap-3 rounded-xl border border-unclear-border bg-unclear-soft/60 px-5 py-4 text-xs sm:flex-row sm:items-center">
          <p className="text-foreground">
            <strong className="font-semibold">Email verification required:</strong> Verify{" "}
            <span className="font-medium">{user.email}</span> to save projects in Firestore or join company workspaces.
          </p>
          <Link
            href="/onboarding"
            className="shrink-0 whitespace-nowrap rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Complete verification
          </Link>
        </div>
      )}

      {/* Pending workspace invitations */}
      {emailVerified && pendingInvites.length > 0 && (
        <div className="mb-6 rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-accent">
            <Building2 className="h-4 w-4" />
            <h3 className="font-display text-sm font-semibold text-foreground">
              Pending company invitations
            </h3>
          </div>
          {inviteError && <p className="mt-2 text-xs text-missing">{inviteError}</p>}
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
        </div>
      )}

      {/* Welcome header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {heading}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">{subheading}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isCloudSynced && (
            <Link
              href="/workspace/company"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <Building2 className="h-3.5 w-3.5 text-accent" />
              {memberships.length > 0 ? "Manage Company" : "Create Company Workspace"}
            </Link>
          )}
          <Link
            href="/analysis/sample-ecommerce-demo"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-accent hover:text-accent-hover sm:text-sm"
          >
            View sample demo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Honest summary metrics */}
      <section className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-medium text-subtle-foreground">
            {activeWorkspace.type === "organization" ? "Accessible projects" : "Total saved analyses"}
          </p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-foreground">
            {hydrated ? totalAnalyses : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {isCloudSynced ? "Synced in active workspace" : "Stored locally in this browser"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-medium text-subtle-foreground">Ready for client</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-foreground">
            {hydrated ? completedAnalyses : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Analyses marked complete by your team
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-medium text-subtle-foreground">Open P0 blockers</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-foreground">
            {hydrated ? openBlockers : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Unresolved critical questions across briefs
          </p>
        </div>
      </section>

      {/* Main two-column row */}
      <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-border bg-surface lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h3 className="font-display text-base font-semibold text-foreground">
              {activeWorkspace.type === "organization" ? "Recent workspace projects" : "Recent briefs"}
            </h3>
            {briefs.length > 0 && (
              <Link href="/briefs" className="text-xs font-medium text-accent hover:underline">
                View all
              </Link>
            )}
          </div>

          {!hydrated ? (
            <div className="space-y-3 p-5">
              <div className="h-12 animate-pulse rounded-lg bg-surface-muted" />
              <div className="h-12 animate-pulse rounded-lg bg-surface-muted" />
            </div>
          ) : recentBriefs.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <FolderOpen className="mx-auto h-8 w-8 text-subtle-foreground" />
              <h4 className="mt-3 text-sm font-semibold text-foreground">
                No briefs in this workspace yet
              </h4>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                Run your first requirement analysis or open the static sample demo to see how BriefReady structures confirmed, unclear, and missing requirements.
              </p>
              <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Analyze a Client Request
                </Link>
                <Link
                  href="/analysis/sample-ecommerce-demo"
                  className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  Open Sample Demo
                </Link>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentBriefs.map((brief) => {
                const p0Open = brief.clarificationQuestions.filter(
                  (q) => q.priority === "P0" && !q.resolved
                ).length;
                return (
                  <Link
                    key={brief.id}
                    href={`/analysis/${brief.id}`}
                    className="flex flex-col justify-between gap-2 px-5 py-4 transition-colors hover:bg-surface-muted/60 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {brief.projectName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-subtle-foreground">
                        <span>{brief.projectType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(brief.updatedAt).toLocaleDateString()}</span>
                        {brief.metadata.mode === "sample_demo" && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-unclear">Sample demo</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground tabular-nums">
                      <span>{brief.completeness.coveragePercent}% coverage</span>
                      <span aria-hidden="true">·</span>
                      <span>{p0Open} P0 open</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Quick-start example card */}
        <section className="rounded-xl border border-border bg-surface p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-accent">
            <Sparkles className="h-4 w-4" />
            <h3 className="font-display text-base font-semibold text-foreground">
              Quick-start example
            </h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Test BriefReady with a classic vague e-commerce inquiry to see Evidence Traceability, the Assumption Firewall, and P0/P1/P2 questions in action.
          </p>
          <div className="mt-4 rounded-lg border border-border bg-surface-muted/60 p-3.5">
            <p className="font-mono text-xs leading-relaxed text-foreground">
              “{SAMPLE_CLIENT_REQUEST}”
            </p>
          </div>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/workspace?example=1"
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Load in Workspace
            </Link>
            <Link
              href="/analysis/sample-ecommerce-demo"
              className="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-border px-4 py-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Open Static Demo
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
