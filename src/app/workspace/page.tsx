"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eraser,
  FileText,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { useBriefs } from "@/components/providers/briefs-provider";
import { SAMPLE_CLIENT_REQUEST, SAMPLE_PROJECT_NAME } from "@/lib/sample-data";
import { analyzeRequestSchema } from "@/lib/validation";
import { PROJECT_TYPES, type ProjectType } from "@/types/analysis";
import { canCreateOrgProject, ROLE_META } from "@/types/workspace";

function WorkspaceFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeWorkspace, switchWorkspace } = useAuthWorkspace();
  const { saveBrief, preferences, ensureSampleDemo, isCloudSynced } = useBriefs();

  const isExampleSeed = searchParams.get("example") === "1";

  const [projectName, setProjectName] = useState(
    isExampleSeed ? SAMPLE_PROJECT_NAME : ""
  );
  const [selectedProjectType, setSelectedProjectType] = useState<ProjectType | null>(
    isExampleSeed ? "E-commerce" : null
  );
  const [clientRequest, setClientRequest] = useState(
    isExampleSeed ? SAMPLE_CLIENT_REQUEST : ""
  );
  const [additionalContext, setAdditionalContext] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const projectType = selectedProjectType ?? preferences.defaultProjectType;
  const isOrgWorkspace = isCloudSynced && activeWorkspace.type === "organization";
  const blockedByRole = isOrgWorkspace && !canCreateOrgProject(activeWorkspace.role);

  const handleLoadExample = () => {
    setProjectName(SAMPLE_PROJECT_NAME);
    setSelectedProjectType("E-commerce");
    setClientRequest(SAMPLE_CLIENT_REQUEST);
    setAdditionalContext("");
    setError(null);
    setApiKeyMissing(false);
  };

  const handleClear = () => {
    setProjectName("");
    setClientRequest("");
    setAdditionalContext("");
    setError(null);
    setApiKeyMissing(false);
  };

  const handleOpenDemo = () => {
    const demo = ensureSampleDemo();
    router.push(`/analysis/${demo.id}`);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setApiKeyMissing(false);

    const parsed = analyzeRequestSchema.safeParse({
      projectName,
      projectType,
      clientRequest,
      additionalContext,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check your input and try again.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data?.code === "API_KEY_MISSING") {
          setApiKeyMissing(true);
        }
        setError(data?.error || "Unable to analyze requirements right now. Please try again.");
        setSubmitting(false);
        return;
      }

      if (!data?.analysis?.id) {
        setError("Received an unexpected response from the server. Please try again.");
        setSubmitting(false);
        return;
      }

      saveBrief(data.analysis);
      router.push(`/analysis/${data.analysis.id}`);
    } catch {
      setError("Network error while contacting the analysis service. Please check your connection and retry.");
      setSubmitting(false);
    }
  };

  const charCount = clientRequest.length;

  if (blockedByRole) {
    return (
      <AppShell
        title="New Analysis"
        subtitle={`${activeWorkspace.orgName} · ${ROLE_META[activeWorkspace.role || "member"].label}`}
      >
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-surface p-8 text-center">
          <Lock className="mx-auto h-9 w-9 text-subtle-foreground" />
          <h2 className="mt-4 font-display text-xl font-bold text-foreground">
            Project creation requires elevated role
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Your current role in{" "}
            <strong className="font-medium text-foreground">{activeWorkspace.orgName}</strong> is{" "}
            <strong className="font-medium text-foreground">
              {ROLE_META[activeWorkspace.role || "member"].label}
            </strong>
            . Owners, Admins, and Project Managers can create new company projects, or you can switch to your Personal Workspace to analyze a private brief.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await switchWorkspace({ type: "personal" });
              }}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Switch to Personal Workspace
            </button>
            <Link
              href="/briefs"
              className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              View Accessible Briefs
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="New Analysis"
      subtitle={
        isCloudSynced
          ? `Saving to ${activeWorkspace.orgName}`
          : "Paste a client message to extract verified requirements"
      }
    >
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Analyze Client Requirements
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Paste your client’s original message and let BriefReady identify what is clear, unclear, and missing.{" "}
            {isCloudSynced ? (
              <span>
                This brief will be saved in{" "}
                <strong className="font-medium text-foreground">{activeWorkspace.orgName}</strong>.
              </span>
            ) : (
              <span>Saved locally in this browser until you sign in.</span>
            )}
          </p>
        </div>

        <form
          onSubmit={handleAnalyze}
          noValidate
          className="rounded-xl border border-border bg-surface p-5 sm:p-7"
        >
          {/* Top toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <span className="text-xs font-medium text-subtle-foreground">
              Original message stays separated from assumptions
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadExample}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5 text-accent" />
                Example request
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={submitting || (!projectName && !clientRequest && !additionalContext)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear input
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="project-name"
                className="block text-sm font-medium text-foreground"
              >
                Project name <span className="font-normal text-subtle-foreground">(optional)</span>
              </label>
              <input
                id="project-name"
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                disabled={submitting}
                maxLength={120}
                placeholder="e.g. Boutique E-Commerce Redesign"
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-subtle-foreground focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="project-type"
                className="block text-sm font-medium text-foreground"
              >
                Project type <span className="font-normal text-subtle-foreground">(optional)</span>
              </label>
              <select
                id="project-type"
                value={projectType}
                onChange={(e) => setSelectedProjectType(e.target.value as ProjectType)}
                disabled={submitting}
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none disabled:opacity-60"
              >
                {PROJECT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="client-request"
                className="block text-sm font-medium text-foreground"
              >
                Client request <span className="text-missing">*</span>
              </label>
              <span
                className={`text-xs tabular-nums ${
                  charCount > 19000 ? "text-missing" : "text-subtle-foreground"
                }`}
              >
                {charCount.toLocaleString()} / 20,000 characters
              </span>
            </div>
            <textarea
              id="client-request"
              required
              rows={8}
              maxLength={20000}
              disabled={submitting}
              value={clientRequest}
              onChange={(e) => {
                setClientRequest(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Example: I need a modern e-commerce website with a product catalog and online payment. It should be ready as soon as possible."
              className="mt-1.5 block w-full resize-y rounded-lg border border-border bg-surface px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-subtle-foreground focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="mt-5">
            <label
              htmlFor="additional-context"
              className="block text-sm font-medium text-foreground"
            >
              Additional context <span className="font-normal text-subtle-foreground">(optional)</span>
            </label>
            <textarea
              id="additional-context"
              rows={3}
              maxLength={4000}
              disabled={submitting}
              value={additionalContext}
              onChange={(e) => setAdditionalContext(e.target.value)}
              placeholder="Add team constraints, existing stack notes, or discovery call context. BriefReady never treats these notes as verbatim client quotes."
              className="mt-1.5 block w-full resize-y rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-subtle-foreground focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          {preferences.showPrivacyBanner && (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted/60 p-3.5 text-xs leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-subtle-foreground" />
              <span>
                <strong className="font-medium text-foreground">Privacy notice:</strong> Requests are sent server-side for analysis without permanent server retention. Please avoid pasting passwords, API keys, payment data, or confidential personal records.
              </span>
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-lg border border-missing-border bg-missing-soft/60 p-4 text-sm text-foreground">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-missing" />
                <div className="space-y-2">
                  <p className="text-xs leading-relaxed sm:text-sm">{error}</p>
                  {apiKeyMissing && (
                    <button
                      type="button"
                      onClick={handleOpenDemo}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted"
                    >
                      Open Sample Demo Analysis (Static Example)
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-xs text-subtle-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
              <span>Evidence verification & Assumption Firewall run automatically</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing requirements...
                </>
              ) : (
                <>
                  Analyze Requirements
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-5 py-4 text-xs text-muted-foreground">
          <span>Want to preview the full results experience before running a live request?</span>
          <button
            type="button"
            onClick={handleOpenDemo}
            className="inline-flex items-center gap-1 font-semibold text-accent hover:text-accent-hover"
          >
            Open Sample Demo
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </AppShell>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-64">
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="h-10 w-64 animate-pulse rounded-lg bg-surface-muted" />
            <div className="h-96 animate-pulse rounded-xl bg-surface-muted" />
          </div>
        </div>
      }
    >
      <WorkspaceFormContent />
    </Suspense>
  );
}
