"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Check,
  FileText,
  Info,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { ClarificationManager } from "@/components/analysis/clarification-manager";
import { ProjectBriefEditor } from "@/components/analysis/project-brief-editor";
import { RequirementCard } from "@/components/analysis/requirement-card";
import { AppShell } from "@/components/layout/app-shell";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { useBriefs } from "@/components/providers/briefs-provider";
import { formatUserFacingError } from "@/lib/firestore-errors";
import { loadOrgMembers } from "@/lib/workspace-service";
import type { AnalysisRecord, RequirementStatus } from "@/types/analysis";
import {
  canManageProjectMeta,
  ROLE_META,
  type OrganizationMember,
  type ProjectVisibility,
} from "@/types/workspace";

type MainTab = "requirements" | "questions" | "brief" | "source";
type ReqFilter = "all" | RequirementStatus;

export function AnalysisDetailClient() {
  const params = useParams<{ id: string }>();
  const id = params?.id || "";
  const { user, activeWorkspace, emailVerified } = useAuthWorkspace();
  const {
    briefs,
    workspaceProjectMeta,
    hydrated,
    isCloudSynced,
    preferences,
    getBriefById,
    saveBrief,
    updateBrief,
  } = useBriefs();

  const [mainTab, setMainTab] = useState<MainTab>("requirements");
  const [reqFilter, setReqFilter] = useState<ReqFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [showCoverageDetail, setShowCoverageDetail] = useState(false);
  const [savedDemoConfirm, setSavedDemoConfirm] = useState(false);

  // Organization project access panel state
  const [orgMembers, setOrgMembers] = useState<OrganizationMember[]>([]);
  const [membersLoadedForOrg, setMembersLoadedForOrg] = useState<string | null>(null);
  const [showAccessEditor, setShowAccessEditor] = useState(false);
  const [accessSaving, setAccessSaving] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [accessSaved, setAccessSaved] = useState(false);

  const analysis = useMemo(() => getBriefById(id), [getBriefById, id]);
  const isSaved = useMemo(() => briefs.some((b) => b.id === id), [briefs, id]);
  const projectMeta = workspaceProjectMeta[id];

  const isOrgWorkspace =
    isCloudSynced && activeWorkspace.type === "organization" && Boolean(activeWorkspace.orgId);
  const activeOrgId = isOrgWorkspace ? activeWorkspace.orgId : undefined;
  const canManageMeta =
    !isOrgWorkspace ||
    !projectMeta ||
    !user ||
    canManageProjectMeta(activeWorkspace.role, projectMeta, user.uid);
  const isMemberReadOnlyMeta = isOrgWorkspace && Boolean(projectMeta) && !canManageMeta;

  useEffect(() => {
    if (!activeOrgId || !emailVerified || !showAccessEditor) return;
    if (membersLoadedForOrg === activeOrgId) return;
    let cancelled = false;
    loadOrgMembers(activeOrgId)
      .then((list) => {
        if (!cancelled) {
          setOrgMembers(list);
          setMembersLoadedForOrg(activeOrgId);
          setAccessError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAccessError(formatUserFacingError(err, "Unable to load workspace members."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrgId, emailVerified, showAccessEditor, membersLoadedForOrg]);

  const allRequirements = useMemo(() => {
    if (!analysis) return [];
    return [
      ...analysis.confirmedRequirements,
      ...analysis.unclearRequirements,
      ...analysis.missingRequirements,
    ];
  }, [analysis]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const req of allRequirements) set.add(req.category);
    return Array.from(set);
  }, [allRequirements]);

  const filteredRequirements = useMemo(() => {
    return allRequirements.filter((req) => {
      if (reqFilter !== "all" && req.status !== reqFilter) return false;
      if (categoryFilter !== "all" && req.category !== categoryFilter) return false;
      return true;
    });
  }, [allRequirements, reqFilter, categoryFilter]);

  if (!hydrated && id !== "sample-ecommerce-demo") {
    return (
      <AppShell title="Requirement Analysis">
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-surface-muted" />
        </div>
      </AppShell>
    );
  }

  if (!analysis) {
    return (
      <AppShell title="Requirement Analysis">
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-surface p-8 text-center">
          <FileText className="mx-auto h-8 w-8 text-subtle-foreground" />
          <h2 className="mt-3 font-display text-lg font-semibold text-foreground">
            Analysis not found
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {isCloudSynced
              ? `This project may have been deleted, belong to a different workspace, or require explicit team assignment inside ${activeWorkspace.orgName}.`
              : "This analysis may have been deleted or created on a different browser. Guest analyses are stored locally in this browser."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href="/briefs"
              className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Go to My Briefs
            </Link>
            <Link
              href="/workspace"
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              New Analysis
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const persistUpdate = (
    updater: (prev: AnalysisRecord) => AnalysisRecord,
    options?: {
      visibility?: ProjectVisibility;
      assignedMemberIds?: string[];
      logSummary?: string;
    }
  ) => {
    if (!isSaved) {
      saveBrief(updater(analysis), {
        visibility: options?.visibility,
        assignedMemberIds: options?.assignedMemberIds,
      });
    } else {
      updateBrief(analysis.id, updater, options);
    }
  };

  const handleSaveDemoToBriefs = () => {
    saveBrief(analysis);
    setSavedDemoConfirm(true);
    setTimeout(() => setSavedDemoConfirm(false), 2000);
  };

  const handleVisibilityChange = (nextVisibility: ProjectVisibility) => {
    if (!projectMeta || !canManageMeta) return;
    setAccessError(null);
    setAccessSaving(true);
    persistUpdate((prev) => prev, {
      visibility: nextVisibility,
      assignedMemberIds: projectMeta.assignedMemberIds,
      logSummary: `Changed visibility of "${analysis.projectName}" to ${nextVisibility}`,
    });
    setAccessSaving(false);
    setAccessSaved(true);
    setTimeout(() => setAccessSaved(false), 2000);
  };

  const handleToggleMemberAssignment = (memberUid: string) => {
    if (!projectMeta || !canManageMeta) return;
    const current = projectMeta.assignedMemberIds || [];
    const exists = current.includes(memberUid);
    const nextIds = exists
      ? current.filter((uid) => uid !== memberUid)
      : [...current, memberUid];
    const memberName =
      orgMembers.find((m) => m.uid === memberUid)?.displayName || "team member";
    setAccessError(null);
    setAccessSaving(true);
    persistUpdate((prev) => prev, {
      visibility: projectMeta.visibility,
      assignedMemberIds: nextIds,
      logSummary: exists
        ? `Unassigned ${memberName} from "${analysis.projectName}"`
        : `Assigned ${memberName} to "${analysis.projectName}"`,
    });
    setAccessSaving(false);
    setAccessSaved(true);
    setTimeout(() => setAccessSaved(false), 2000);
  };

  const isDemo = analysis.metadata.mode === "sample_demo";
  const storageLabel = !isSaved
    ? "Preview"
    : isCloudSynced
      ? `Synced to ${activeWorkspace.orgName}`
      : "Saved locally";

  return (
    <AppShell
      title="Requirement Analysis"
      subtitle={analysis.projectName}
      actions={
        <Link
          href="/briefs"
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          My Briefs
        </Link>
      }
    >
      {/* Demo / Live AI provenance banner */}
      {isDemo ? (
        <div className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-unclear-border bg-unclear-soft/60 px-4 py-3 text-xs sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-unclear" />
            <span>
              <strong className="font-semibold">Sample Demo Mode:</strong> This is a static example analysis illustrating how BriefReady works — not a live AI response.
            </span>
          </div>
          {!isSaved && (!isOrgWorkspace || canManageMeta) && (
            <button
              type="button"
              onClick={handleSaveDemoToBriefs}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              {savedDemoConfirm ? (
                <Check className="h-3.5 w-3.5 text-confirmed" />
              ) : (
                <BookmarkPlus className="h-3.5 w-3.5" />
              )}
              {savedDemoConfirm
                ? isCloudSynced
                  ? "Saved to workspace"
                  : "Saved locally"
                : "Save copy to My Briefs"}
            </button>
          )}
        </div>
      ) : (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-confirmed" />
            <span>
              <strong className="font-medium text-foreground">{analysis.metadata.modelLabel}</strong>
              <span className="mx-2 text-subtle-foreground">·</span>
              <span className="tabular-nums">
                {analysis.metadata.verifiedEvidenceCount} quotes verified verbatim
              </span>
            </span>
          </span>
          {analysis.metadata.unverifiedEvidenceCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-medium text-unclear tabular-nums">
              <AlertTriangle className="h-3.5 w-3.5" />
              {analysis.metadata.unverifiedEvidenceCount} flagged for manual review
            </span>
          )}
        </div>
      )}

      {/* Member role notice for restricted meta updates */}
      {isMemberReadOnlyMeta && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-border bg-surface-muted/60 px-4 py-3 text-xs text-muted-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-subtle-foreground" />
          <span>
            You have <strong className="font-medium text-foreground">{ROLE_META[activeWorkspace.role || "member"].label}</strong> access on this project. You can review requirements, resolve clarification questions, and update brief notes. Project status, visibility, and team assignment are managed by Owners, Admins, and assigned Project Managers.
          </span>
        </div>
      )}

      {/* Analysis Header Card */}
      <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {analysis.projectName}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-subtle-foreground">
              <span>{analysis.projectType}</span>
              <span aria-hidden="true">·</span>
              <span>Updated {new Date(analysis.updatedAt).toLocaleDateString()}</span>
              <span aria-hidden="true">·</span>
              <span>{storageLabel}</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <label htmlFor="analysis-status" className="text-xs text-subtle-foreground">
              Status
            </label>
            <select
              id="analysis-status"
              value={analysis.status}
              disabled={isMemberReadOnlyMeta}
              onChange={(e) => {
                const nextStatus = e.target.value as AnalysisRecord["status"];
                persistUpdate(
                  (prev) => ({
                    ...prev,
                    status: nextStatus,
                  }),
                  {
                    logSummary: `Updated status of "${analysis.projectName}" to ${nextStatus}`,
                  }
                );
              }}
              className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="Draft">Draft</option>
              <option value="In Review">In Review</option>
              <option value="Ready for Client">Ready for Client</option>
            </select>
          </div>
        </div>

        {/* Organization Ownership & Access Panel */}
        {isOrgWorkspace && projectMeta && (
          <div className="mt-4 rounded-lg border border-border bg-surface-muted/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                <Users className="h-4 w-4 shrink-0 text-accent" />
                <span>
                  Owner: <strong className="font-medium text-foreground">{projectMeta.ownerName}</strong>
                </span>
                <span aria-hidden="true" className="text-subtle-foreground">·</span>
                <span className="capitalize">
                  Visibility: <strong className="font-medium text-foreground">{projectMeta.visibility}</strong>
                </span>
                <span aria-hidden="true" className="text-subtle-foreground">·</span>
                <span className="tabular-nums">
                  {projectMeta.assignedMemberIds.length} assigned
                </span>
              </div>

              {canManageMeta && (
                <button
                  type="button"
                  onClick={() => setShowAccessEditor((prev) => !prev)}
                  className="shrink-0 whitespace-nowrap text-xs font-medium text-accent hover:underline"
                >
                  {showAccessEditor ? "Hide access settings" : "Manage access"}
                </button>
              )}
            </div>

            {showAccessEditor && canManageMeta && (
              <div className="mt-4 space-y-4 border-t border-border pt-4">
                {accessError && (
                  <p className="text-xs text-missing">{accessError}</p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-medium text-foreground">Project visibility:</span>
                  <div className="inline-flex rounded-lg bg-surface-muted p-0.5">
                    {(["workspace", "restricted"] as const).map((vis) => {
                      const active = projectMeta.visibility === vis;
                      return (
                        <button
                          key={vis}
                          type="button"
                          disabled={accessSaving}
                          onClick={() => handleVisibilityChange(vis)}
                          className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                            active
                              ? "bg-surface text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {vis === "workspace" ? "Whole workspace" : "Restricted"}
                        </button>
                      );
                    })}
                  </div>
                  {accessSaving && <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />}
                  {accessSaved && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-confirmed">
                      <Check className="h-3.5 w-3.5" />
                      Saved
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-xs font-medium text-foreground">
                    Assigned team members
                  </p>
                  <p className="mt-0.5 text-[11px] text-subtle-foreground">
                    When visibility is restricted, only Owners, Admins, the project owner, and assigned members can view this project.
                  </p>
                  {membersLoadedForOrg !== activeOrgId ? (
                    <p className="mt-2 text-xs text-muted-foreground">Loading members...</p>
                  ) : orgMembers.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">No organization members found.</p>
                  ) : (
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {orgMembers.map((member) => {
                        const checked = projectMeta.assignedMemberIds.includes(member.uid);
                        return (
                          <label
                            key={member.uid}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs hover:border-accent/60"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={accessSaving}
                                onChange={() => handleToggleMemberAssignment(member.uid)}
                                className="h-3.5 w-3.5 rounded border-border accent-accent"
                              />
                              <span className="truncate font-medium text-foreground">
                                {member.displayName}
                              </span>
                            </span>
                            <span className="shrink-0 text-[11px] text-subtle-foreground">
                              {ROLE_META[member.role].label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Counts Grid */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-5 sm:grid-cols-4">
          <div>
            <p className="text-xs text-subtle-foreground">Confirmed</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-confirmed">
              {analysis.confirmedRequirements.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-subtle-foreground">Unclear</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-unclear">
              {analysis.unclearRequirements.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-subtle-foreground">Missing</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-missing">
              {analysis.missingRequirements.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-subtle-foreground">Category coverage</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
              {analysis.completeness.coveragePercent}%
            </p>
          </div>
        </div>

        {/* Coverage explanation + bar */}
        <div className="mt-5 rounded-lg border border-border bg-surface-muted/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-foreground">
              Essential category coverage{" "}
              <span className="font-normal text-subtle-foreground tabular-nums">
                ({analysis.completeness.coveredCount} of {analysis.completeness.totalCategories} categories — not AI confidence)
              </span>
            </p>
            <button
              type="button"
              onClick={() => setShowCoverageDetail((prev) => !prev)}
              className="text-xs font-medium text-accent hover:underline"
            >
              {showCoverageDetail ? "Hide breakdown" : "Show breakdown"}
            </button>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${analysis.completeness.coveragePercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {analysis.completeness.summary}
          </p>

          {showCoverageDetail && (
            <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-border pt-3 sm:grid-cols-2">
              {analysis.completeness.categories.map((cat) => (
                <div key={cat.category} className="text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-foreground">{cat.category}</span>
                    <span
                      className={
                        cat.status === "confirmed"
                          ? "font-medium text-confirmed"
                          : cat.status === "unclear"
                            ? "font-medium text-unclear"
                            : "text-missing"
                      }
                    >
                      {cat.status === "confirmed"
                        ? "Covered"
                        : cat.status === "unclear"
                          ? "Partial"
                          : "Missing"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-subtle-foreground">{cat.note}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Main workspace tabs */}
      <div className="mt-6 border-b border-border">
        <div role="tablist" aria-label="Analysis views" className="-mb-px flex gap-1 overflow-x-auto">
          {(
            [
              { id: "requirements", label: "Requirements" },
              {
                id: "questions",
                label: `Clarification Questions (${analysis.clarificationQuestions.length})`,
              },
              { id: "brief", label: "Project Brief" },
              { id: "source", label: "Original Message" },
            ] as const
          ).map((tab) => {
            const active = mainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMainTab(tab.id)}
                className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                  active
                    ? "border-accent text-accent"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {mainTab === "requirements" && (
          <div className="space-y-6">
            {/* Assumption Firewall Notice */}
            <section className="rounded-xl border border-border bg-surface p-5">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    Assumption Firewall
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {analysis.assumptionFirewall.notice}
                  </p>
                  {analysis.assumptionFirewall.blockedAssumptions.length > 0 && (
                    <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs text-muted-foreground sm:grid-cols-2">
                      {analysis.assumptionFirewall.blockedAssumptions.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-subtle-foreground" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>

            {/* Filter controls */}
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div
                role="tablist"
                aria-label="Filter requirements by status"
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-surface-muted p-1"
              >
                {(
                  [
                    { id: "all", label: "All", count: allRequirements.length },
                    { id: "confirmed", label: "Confirmed", count: analysis.confirmedRequirements.length },
                    { id: "unclear", label: "Unclear", count: analysis.unclearRequirements.length },
                    { id: "missing", label: "Missing", count: analysis.missingRequirements.length },
                  ] as const
                ).map((item) => {
                  const active = reqFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setReqFilter(item.id)}
                      className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-surface text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {item.label}{" "}
                      <span className="tabular-nums text-subtle-foreground">({item.count})</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="cat-filter" className="text-xs text-subtle-foreground">
                  Category
                </label>
                <select
                  id="cat-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground focus:border-accent focus:outline-none"
                >
                  <option value="all">All categories</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Requirement cards */}
            {filteredRequirements.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface px-6 py-10 text-center text-sm text-muted-foreground">
                No requirements match the selected filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredRequirements.map((req) => (
                  <RequirementCard
                    key={req.id}
                    requirement={req}
                    showUnverifiedAlert={preferences.notifyOnUnverifiedQuotes}
                  />
                ))}
              </div>
            )}

            {/* Vague Terms */}
            {analysis.vagueTerms.length > 0 && (
              <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  Subjective or vague phrases detected
                </h3>
                <div className="mt-4 divide-y divide-border">
                  {analysis.vagueTerms.map((term, idx) => (
                    <div key={`${term.term}-${idx}`} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-mono font-semibold text-unclear">
                          “{term.term}”
                        </span>
                        <span aria-hidden="true" className="text-subtle-foreground">·</span>
                        <span className="text-subtle-foreground">
                          {term.evidenceVerified ? "Verified in source" : "Needs review"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {term.whyUnclear}
                      </p>
                      <p className="mt-1 text-xs text-foreground">
                        <span className="font-medium text-subtle-foreground">Suggested follow-up: </span>
                        {term.suggestedClarification}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {mainTab === "questions" && (
          <ClarificationManager
            questions={analysis.clarificationQuestions}
            onChange={(nextQuestions) =>
              persistUpdate((prev) => ({
                ...prev,
                clarificationQuestions: nextQuestions,
              }))
            }
          />
        )}

        {mainTab === "brief" && (
          <ProjectBriefEditor
            analysis={analysis}
            onSaveBrief={(nextBrief) =>
              persistUpdate((prev) => ({
                ...prev,
                projectBrief: nextBrief,
              }))
            }
          />
        )}

        {mainTab === "source" && (
          <div className="space-y-4">
            <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
              <h3 className="font-display text-sm font-semibold text-foreground">
                Original client request
              </h3>
              <p className="mt-3 whitespace-pre-wrap rounded-lg border border-border bg-surface-muted/50 p-4 font-mono text-xs leading-relaxed text-foreground sm:text-[13px]">
                {analysis.clientRequest}
              </p>
            </section>
            {analysis.additionalContext && (
              <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  Additional context provided
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {analysis.additionalContext}
                </p>
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
