"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Info, Pencil, Save, X } from "lucide-react";
import { formatBriefAsMarkdown } from "@/lib/storage";
import type { AnalysisRecord, ProjectBriefSection } from "@/types/analysis";

interface ProjectBriefEditorProps {
  analysis: AnalysisRecord;
  onSaveBrief: (nextBrief: ProjectBriefSection) => void;
}

const LIST_SECTIONS: Array<{
  key: keyof Pick<
    ProjectBriefSection,
    | "objectives"
    | "confirmedFeatures"
    | "functionalRequirements"
    | "nonFunctionalRequirements"
    | "technicalRequirements"
    | "deliverables"
    | "acceptanceCriteria"
    | "pendingDecisions"
  >;
  number: string;
  label: string;
}> = [
  { key: "objectives", number: "02", label: "Project Objectives" },
  { key: "confirmedFeatures", number: "03", label: "Confirmed Features" },
  { key: "functionalRequirements", number: "04", label: "Functional Requirements" },
  { key: "nonFunctionalRequirements", number: "05", label: "Non-Functional Requirements" },
  { key: "technicalRequirements", number: "06", label: "Technical Requirements" },
  { key: "deliverables", number: "07", label: "Deliverables" },
  { key: "acceptanceCriteria", number: "10", label: "Acceptance Criteria" },
  { key: "pendingDecisions", number: "11", label: "Pending Decisions" },
];

export function ProjectBriefEditor({ analysis, onSaveBrief }: ProjectBriefEditorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProjectBriefSection>(analysis.projectBrief);
  const [copied, setCopied] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const startEditing = () => {
    setDraft(analysis.projectBrief);
    setEditing(true);
  };

  const handleSave = () => {
    onSaveBrief({
      ...draft,
      overview: draft.overview.trim() || "To be confirmed",
      timeline: draft.timeline.trim() || "To be confirmed",
      budget: draft.budget.trim() || "To be confirmed",
    });
    setEditing(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleCopy = async () => {
    const md = formatBriefAsMarkdown(analysis);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownload = (ext: "md" | "txt") => {
    const content = formatBriefAsMarkdown(analysis);
    const blob = new Blob([content], {
      type: ext === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = analysis.projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "project-brief";
    a.href = url;
    a.download = `${slug}-brief.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const brief = editing ? draft : analysis.projectBrief;

  const updateListField = (
    key: (typeof LIST_SECTIONS)[number]["key"],
    rawText: string
  ) => {
    const lines = rawText
      .split("\n")
      .map((l) => l.replace(/^[-*]\s*/, "").trim())
      .filter(Boolean);
    setDraft((prev) => ({ ...prev, [key]: lines }));
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
        <div className="text-xs text-muted-foreground">
          {savedToast ? (
            <span className="font-medium text-confirmed">Changes saved locally in this browser.</span>
          ) : (
            <span>Generated strictly from confirmed statements. Unavailable details read “To be confirmed.”</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editing ? (
            <>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
              >
                <Save className="h-3.5 w-3.5" />
                Save brief
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit brief
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-confirmed" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy brief"}
              </button>
              <button
                type="button"
                onClick={() => handleDownload("md")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
              >
                <Download className="h-3.5 w-3.5" />
                Download .md
              </button>
              <button
                type="button"
                onClick={() => handleDownload("txt")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                .txt
              </button>
            </>
          )}
        </div>
      </div>

      {/* Non-legal planning disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted/60 px-4 py-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span>
          This brief is a structured planning draft — not a legally binding contract. Review every “To be confirmed” item with the client before committing to scope, price, or schedule.
        </span>
      </div>

      {/* Brief Document */}
      <div className="divide-y divide-border rounded-xl border border-border bg-surface">
        {/* 01. Overview */}
        <section className="p-5 sm:p-6">
          <h3 className="font-display text-sm font-semibold text-foreground">
            <span className="mr-2 font-mono text-xs text-accent">01.</span>
            Project Overview
          </h3>
          {editing ? (
            <textarea
              rows={3}
              value={draft.overview}
              onChange={(e) => setDraft((prev) => ({ ...prev, overview: e.target.value }))}
              className="mt-2.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
            />
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {brief.overview || "To be confirmed"}
            </p>
          )}
        </section>

        {/* Sections 02-07 */}
        {LIST_SECTIONS.slice(0, 6).map((sec) => (
          <section key={sec.key} className="p-5 sm:p-6">
            <h3 className="font-display text-sm font-semibold text-foreground">
              <span className="mr-2 font-mono text-xs text-accent">{sec.number}.</span>
              {sec.label}
            </h3>
            {editing ? (
              <textarea
                rows={Math.max(3, brief[sec.key].length)}
                value={draft[sec.key].join("\n")}
                onChange={(e) => updateListField(sec.key, e.target.value)}
                placeholder="One item per line"
                className="mt-2.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            ) : brief[sec.key].length > 0 ? (
              <ul className="mt-2.5 space-y-1.5 text-sm text-muted-foreground">
                {brief[sec.key].map((item, idx) => (
                  <li key={`${sec.key}-${idx}`} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-subtle-foreground/60" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm italic text-subtle-foreground">To be confirmed</p>
            )}
          </section>
        ))}

        {/* 08. Timeline & 09. Budget */}
        <section className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="p-5 sm:p-6">
            <h3 className="font-display text-sm font-semibold text-foreground">
              <span className="mr-2 font-mono text-xs text-accent">08.</span>
              Timeline
            </h3>
            {editing ? (
              <input
                type="text"
                value={draft.timeline}
                onChange={(e) => setDraft((prev) => ({ ...prev, timeline: e.target.value }))}
                className="mt-2.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {brief.timeline || "To be confirmed"}
              </p>
            )}
          </div>
          <div className="p-5 sm:p-6">
            <h3 className="font-display text-sm font-semibold text-foreground">
              <span className="mr-2 font-mono text-xs text-accent">09.</span>
              Budget
            </h3>
            {editing ? (
              <input
                type="text"
                value={draft.budget}
                onChange={(e) => setDraft((prev) => ({ ...prev, budget: e.target.value }))}
                className="mt-2.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {brief.budget || "To be confirmed"}
              </p>
            )}
          </div>
        </section>

        {/* Sections 10-11 */}
        {LIST_SECTIONS.slice(6).map((sec) => (
          <section key={sec.key} className="p-5 sm:p-6">
            <h3 className="font-display text-sm font-semibold text-foreground">
              <span className="mr-2 font-mono text-xs text-accent">{sec.number}.</span>
              {sec.label}
            </h3>
            {editing ? (
              <textarea
                rows={Math.max(3, brief[sec.key].length)}
                value={draft[sec.key].join("\n")}
                onChange={(e) => updateListField(sec.key, e.target.value)}
                placeholder="One item per line"
                className="mt-2.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            ) : brief[sec.key].length > 0 ? (
              <ul className="mt-2.5 space-y-1.5 text-sm text-muted-foreground">
                {brief[sec.key].map((item, idx) => (
                  <li key={`${sec.key}-${idx}`} className="flex items-start gap-2.5">
                    <span
                      className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                        sec.key === "pendingDecisions"
                          ? "bg-unclear"
                          : "bg-subtle-foreground/60"
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm italic text-subtle-foreground">To be confirmed</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
