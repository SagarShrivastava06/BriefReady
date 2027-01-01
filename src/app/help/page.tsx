"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ListChecks, Quote, ShieldAlert, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";

export default function HelpPage() {
  return (
    <AppShell
      title="Help & Support"
      subtitle="Understanding how BriefReady evaluates client messages"
    >
      <div className="mx-auto max-w-3xl space-y-8">
        <section id="workflow" className="rounded-xl border border-border bg-surface p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-foreground">
            How BriefReady works
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            BriefReady separates verified facts from ambiguity and unstated assumptions so you can clarify scope before quoting or writing code.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="border-t border-border-strong pt-4">
              <p className="font-mono text-xs font-medium text-accent">01.</p>
              <h3 className="mt-1.5 text-sm font-semibold text-foreground">Paste original request</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Keep the client’s original wording intact so quotes can be traced accurately.
              </p>
            </div>
            <div className="border-t border-border-strong pt-4">
              <p className="font-mono text-xs font-medium text-accent">02.</p>
              <h3 className="mt-1.5 text-sm font-semibold text-foreground">Review classifications</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Inspect Confirmed, Unclear, and Missing requirements plus any flagged quotes.
              </p>
            </div>
            <div className="border-t border-border-strong pt-4">
              <p className="font-mono text-xs font-medium text-accent">03.</p>
              <h3 className="mt-1.5 text-sm font-semibold text-foreground">Send P0/P1 questions</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Copy prioritized questions into your next email or discovery call and check them off as resolved.
              </p>
            </div>
            <div className="border-t border-border-strong pt-4">
              <p className="font-mono text-xs font-medium text-accent">04.</p>
              <h3 className="mt-1.5 text-sm font-semibold text-foreground">Share editable brief</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Edit inline, keep unavailable details marked “To be confirmed,” and export Markdown.
              </p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface p-5">
            <Quote className="h-4 w-4 text-accent" />
            <h3 className="mt-3 text-sm font-semibold text-foreground">Evidence Traceability</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Every confirmed quote is checked verbatim server-side against the source text. Unverified quotes are downgraded for manual review.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5">
            <ShieldAlert className="h-4 w-4 text-accent" />
            <h3 className="mt-3 text-sm font-semibold text-foreground">Assumption Firewall</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Common features not stated by the client remain excluded from confirmed scope until approved.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5">
            <ListChecks className="h-4 w-4 text-accent" />
            <h3 className="mt-3 text-sm font-semibold text-foreground">Priority Levels</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              P0 blocks start/estimates. P1 shapes scope finalization. P2 can wait until after planning.
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Important boundaries for this MVP
              </h3>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
                <li>
                  Category coverage percentages measure how many essential project categories are explicitly addressed — never AI confidence.
                </li>
                <li>
                  Saved briefs live in your browser’s localStorage and will not appear on other devices or after clearing site data.
                </li>
                <li>
                  Project briefs are structured planning documents and do not constitute legal contracts.
                </li>
                <li>
                  Live AI analysis uses Gemini on the server side. Static sample demos are always labeled clearly.
                </li>
              </ul>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                >
                  Open Analysis Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/analysis/sample-ecommerce-demo"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  Explore Sample Demo
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
