"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FilePlus2, FolderOpen, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { useBriefs } from "@/components/providers/briefs-provider";
import type { AnalysisRecord } from "@/types/analysis";
import { canCreateOrgProject, canManageOrgMembers } from "@/types/workspace";

export default function MyBriefsPage() {
  const { user, activeWorkspace } = useAuthWorkspace();
  const {
    briefs,
    workspaceProjectMeta,
    hydrated,
    isCloudSynced,
    deleteBrief,
    ensureSampleDemo,
  } = useBriefs();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AnalysisRecord["status"]>("ALL");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isOrgWorkspace = isCloudSynced && activeWorkspace.type === "organization";
  const canCreate = !isOrgWorkspace || canCreateOrgProject(activeWorkspace.role);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return briefs.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.projectName.toLowerCase().includes(q) ||
        b.projectType.toLowerCase().includes(q)
      );
    });
  }, [briefs, search, statusFilter]);

  const handleLoadDemo = () => {
    ensureSampleDemo();
  };

  return (
    <AppShell
      title="My Briefs"
      subtitle={
        isCloudSynced
          ? `Synced with ${activeWorkspace.orgName}`
          : "Saved analyses stored locally in this browser"
      }
      actions={
        canCreate ? (
          <Link
            href="/workspace"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover sm:text-sm"
          >
            <FilePlus2 className="h-4 w-4" />
            New Analysis
          </Link>
        ) : (
          <Link
            href="/workspace/company"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-border px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted sm:text-sm"
          >
            Company Console
          </Link>
        )
      }
    >
      <div className="mb-5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-muted-foreground">
        {isCloudSynced ? (
          isOrgWorkspace ? (
            <>
              Showing briefs accessible inside{" "}
              <strong className="font-medium text-foreground">{activeWorkspace.orgName}</strong>.
              Projects respect organization roles and visibility settings.
            </>
          ) : (
            <>
              Briefs in your{" "}
              <strong className="font-medium text-foreground">Personal Workspace</strong> sync securely to your verified BriefReady account.
            </>
          )
        ) : (
          <>
            Guest briefs are stored in your browser’s local storage.{" "}
            <Link href="/login" className="font-medium text-accent hover:underline">
              Sign in
            </Link>{" "}
            to sync across devices or join a company workspace.
          </>
        )}
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project name or type..."
            className="block w-full rounded-lg border border-border bg-surface py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-subtle-foreground focus:border-accent focus:outline-none"
          />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-surface-muted p-1">
          {(["ALL", "Draft", "In Review", "Ready for Client"] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {status === "ALL" ? "All" : status}
              </button>
            );
          })}
        </div>
      </div>

      {/* List / Empty State */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        {!hydrated ? (
          <div className="space-y-3 p-5">
            <div className="h-14 animate-pulse rounded-lg bg-surface-muted" />
            <div className="h-14 animate-pulse rounded-lg bg-surface-muted" />
          </div>
        ) : briefs.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <FolderOpen className="mx-auto h-9 w-9 text-subtle-foreground" />
            <h2 className="mt-3 font-display text-base font-semibold text-foreground">
              No saved briefs yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
              {canCreate
                ? "When you analyze a client request or save the sample demo, your editable brief will appear here."
                : "Projects visible to the whole company or assigned to you will appear here."}
            </p>
            {canCreate && (
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                >
                  Analyze a Client Request
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                {!isCloudSynced && (
                  <button
                    type="button"
                    onClick={handleLoadDemo}
                    className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    Save Sample Demo Locally
                  </button>
                )}
              </div>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            No briefs match your search or status filter.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((brief) => {
              const isConfirming = confirmDeleteId === brief.id;
              const meta = workspaceProjectMeta[brief.id];
              const canDelete =
                !isOrgWorkspace ||
                canManageOrgMembers(activeWorkspace.role) ||
                (activeWorkspace.role === "pm" && meta?.ownerId === user?.uid);

              return (
                <div
                  key={brief.id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/analysis/${brief.id}`}
                      className="block truncate font-display text-sm font-semibold text-foreground hover:text-accent sm:text-[15px]"
                    >
                      {brief.projectName}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-subtle-foreground">
                      <span>{brief.projectType}</span>
                      <span aria-hidden="true">·</span>
                      <span>Created {new Date(brief.createdAt).toLocaleDateString()}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-muted-foreground">{brief.status}</span>
                      {isOrgWorkspace && meta && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{meta.visibility}</span>
                        </>
                      )}
                      {brief.metadata.mode === "sample_demo" && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-unclear">Sample demo</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="mr-2 text-xs text-subtle-foreground tabular-nums">
                      {brief.completeness.coveragePercent}% coverage
                    </span>

                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            deleteBrief(brief.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-missing px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href={`/analysis/${brief.id}`}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                        >
                          Open
                        </Link>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(brief.id)}
                            aria-label={`Delete ${brief.projectName}`}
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
    </AppShell>
  );
}
