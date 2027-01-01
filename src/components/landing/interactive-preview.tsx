"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, HelpCircle, MinusCircle, ShieldAlert } from "lucide-react";
import { createSampleDemoAnalysis } from "@/lib/sample-data";

type PreviewTab = "confirmed" | "unclear" | "missing" | "questions";

export function InteractivePreview() {
  const sample = useMemo(() => createSampleDemoAnalysis(), []);
  const [activeTab, setActiveTab] = useState<PreviewTab>("confirmed");

  const tabs: Array<{ id: PreviewTab; label: string; count: number }> = [
    { id: "confirmed", label: "Confirmed", count: sample.confirmedRequirements.length },
    { id: "unclear", label: "Unclear", count: sample.unclearRequirements.length },
    { id: "missing", label: "Missing", count: sample.missingRequirements.length },
    { id: "questions", label: "Questions", count: sample.clarificationQuestions.length },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[0_12px_40px_rgba(15,23,42,0.06)] dark:shadow-none">
      {/* Top preview header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-5 py-3.5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Sample Analysis</span>
          <span aria-hidden="true">·</span>
          <span>Modern E-Commerce Storefront</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">2 of 8 categories covered</span>
        </div>
        <Link
          href="/analysis/sample-ecommerce-demo"
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-accent hover:text-accent-hover"
        >
          Open Full Demo
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Original client request strip */}
      <div className="border-b border-border px-5 py-4">
        <p className="text-xs font-medium text-subtle-foreground">Original client message</p>
        <p className="mt-1.5 font-mono text-[13px] leading-relaxed text-foreground">
          “{sample.clientRequest}”
        </p>
      </div>

      {/* Interactive segmented tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
        <div
          role="tablist"
          aria-label="Preview analysis categories"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-surface-muted p-1"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}{" "}
                <span className="tabular-nums text-subtle-foreground">({tab.count})</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-subtle-foreground">
          Static example — click tabs to inspect
        </span>
      </div>

      {/* Active tab body */}
      <div className="p-5">
        {activeTab === "confirmed" && (
          <div className="space-y-3">
            {sample.confirmedRequirements.slice(0, 3).map((req) => (
              <div
                key={req.id}
                className="rounded-lg border border-confirmed-border bg-confirmed-soft/40 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-confirmed" />
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">{req.title}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {req.description}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-xs font-medium text-confirmed">
                    Confirmed
                  </span>
                </div>
                <div className="mt-3 rounded-md border border-border bg-surface px-3 py-2 text-xs">
                  <span className="font-medium text-subtle-foreground">Verified quote: </span>
                  <span className="font-mono text-foreground">“{req.evidence}”</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "unclear" && (
          <div className="space-y-3">
            {sample.unclearRequirements.map((req) => (
              <div
                key={req.id}
                className="rounded-lg border border-unclear-border bg-unclear-soft/40 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-unclear" />
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">{req.title}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {req.reason}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-xs font-medium text-unclear">
                    Unclear
                  </span>
                </div>
                <div className="mt-3 rounded-md border border-border bg-surface px-3 py-2 text-xs">
                  <span className="font-medium text-subtle-foreground">Verified quote: </span>
                  <span className="font-mono text-foreground">“{req.evidence}”</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "missing" && (
          <div className="space-y-3">
            {sample.missingRequirements.slice(0, 4).map((req) => (
              <div
                key={req.id}
                className="rounded-lg border border-missing-border bg-missing-soft/35 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-missing" />
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">{req.title}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {req.description}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-xs font-medium text-missing">
                    Missing
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "questions" && (
          <div className="space-y-3">
            {sample.clarificationQuestions.slice(0, 4).map((q) => (
              <div key={q.id} className="rounded-lg border border-border bg-surface-muted/40 p-4">
                <div className="flex items-center gap-2 text-xs text-subtle-foreground">
                  <span className="font-mono font-semibold text-foreground">{q.priority}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {q.priority === "P0"
                      ? "Critical Before Work Starts"
                      : q.priority === "P1"
                        ? "Important Before Scope Finalization"
                        : "Can Be Clarified Later"}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-foreground">{q.question}</p>
                <p className="mt-1 text-xs text-muted-foreground">{q.reason}</p>
              </div>
            ))}
          </div>
        )}

        {/* Assumption Firewall footer inside preview */}
        <div className="mt-4 flex items-start gap-3 rounded-lg border border-border bg-surface-muted/60 px-4 py-3 text-xs text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <div>
            <span className="font-semibold text-foreground">Assumption Firewall active: </span>
            Stripe, Razorpay, user accounts, admin dashboard, and order tracking were not assumed as confirmed because the client never mentioned them.
          </div>
        </div>
      </div>
    </div>
  );
}
