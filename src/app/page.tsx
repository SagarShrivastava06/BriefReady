"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  FileText,
  ListChecks,
  Quote,
  ShieldCheck,
} from "lucide-react";
import { InteractivePreview } from "@/components/landing/interactive-preview";
import { MarketingFooter } from "@/components/layout/marketing-footer";
import { MarketingHeader } from "@/components/layout/marketing-header";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Paste the raw client message",
    description:
      "Drop in a WhatsApp chat, email thread, or short project brief without cleaning it up first.",
  },
  {
    step: "02",
    title: "Verify every requirement against source text",
    description:
      "BriefReady splits statements into Confirmed, Unclear, and Missing — verifying exact verbatim quotes on the server.",
  },
  {
    step: "03",
    title: "Resolve prioritized clarification questions",
    description:
      "Send targeted P0 blockers before estimating, P1 questions before finalizing scope, and defer P2 details for later.",
  },
  {
    step: "04",
    title: "Export an honest, editable project brief",
    description:
      "Copy or download a structured Markdown brief where every unconfirmed decision is clearly marked “To be confirmed.”",
  },
];

const FAQ_ITEMS = [
  {
    question: "How is BriefReady different from pasting a client message into a general chatbot?",
    answer:
      "General chatbots often fill in gaps with polite assumptions—like inventing payment gateways, admin panels, or tech stacks the client never asked for. BriefReady enforces an Assumption Firewall and checks every confirmed quote verbatim against the original message so you know exactly what was said versus what still needs a decision.",
  },
  {
    question: "What does the completeness indicator actually measure?",
    answer:
      "It measures how many of eight essential software requirement categories (such as Core Features, Design & UX, Integrations, Timeline, Budget, and Acceptance Criteria) are explicitly addressed in the client message. It is never presented as AI confidence or a guarantee of project success.",
  },
  {
    question: "What happens if a quote from the AI cannot be matched to the original text?",
    answer:
      "BriefReady verifies every quotation server-side. If a quote does not match the original client message verbatim, it is flagged for manual review and prevented from appearing as a verified confirmed requirement.",
  },
  {
    question: "Can I try BriefReady if an API key is not configured yet?",
    answer:
      "Yes. You can open the clearly labeled Sample Demo Analysis anytime to inspect a full static walkthrough of Confirmed, Unclear, and Missing requirements, Evidence Traceability, Assumption Firewall, and P0/P1/P2 questions. Live AI responses are always clearly distinguished from static sample data.",
  },
  {
    question: "Where are my saved briefs stored?",
    answer:
      "In this MVP, saved briefs and question edits are stored locally in your browser via localStorage so no unnecessary database is required. They do not synchronize across devices, and you can delete them anytime in My Briefs or Settings.",
  },
  {
    question: "Is the generated project brief a legal contract?",
    answer:
      "No. BriefReady generates planning briefs to align expectations with clients before scoping or contracting. Final agreements should be reviewed and approved by the relevant parties.",
  },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <MarketingHeader />

      <main>
        {/* Hero */}
        <section id="product" className="border-b border-border bg-surface">
          <div className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20">
            <div className="mx-auto max-w-3xl text-center">
              <h1
                className="font-display font-bold tracking-tight text-foreground"
                style={{
                  fontSize: "clamp(2.25rem, 4.4vw, 3.6rem)",
                  lineHeight: 1.08,
                  textWrap: "balance",
                }}
              >
                Stop Guessing What Your Clients Actually Want.
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Turn vague client requests into structured project requirements, actionable briefs, and prioritized clarification questions — grounded strictly in what the client actually wrote.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
                <Link
                  href="/workspace"
                  className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover sm:w-auto"
                >
                  Analyze a Client Request
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex w-full items-center justify-center whitespace-nowrap rounded-lg border border-border bg-surface px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted sm:w-auto"
                >
                  See How It Works
                </a>
              </div>
            </div>

            {/* Interactive Product Preview */}
            <div className="mx-auto mt-14 max-w-4xl">
              <InteractivePreview />
            </div>
          </div>
        </section>

        {/* Problem Section */}
        <section className="border-b border-border bg-background py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl" style={{ textWrap: "balance" }}>
                  Vague requests turn into expensive scope creep.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                  Freelancers and small development teams start projects from one-line emails and WhatsApp notes every day. When hidden gaps go unasked, both sides end up frustrated over timelines, revisions, and cost.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-xl border border-border bg-surface p-6 sm:p-8">
                  <p className="text-xs font-medium text-subtle-foreground">Typical client message</p>
                  <p className="mt-2 font-mono text-base leading-relaxed text-foreground">
                    “I need a modern e-commerce website as soon as possible.”
                  </p>
                  <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-border pt-6 text-sm sm:grid-cols-2">
                    {[
                      "What does “modern” mean visually?",
                      "Which payment gateway should be used?",
                      "Is user login or guest checkout needed?",
                      "Who adds products and manages orders?",
                      "What is the exact launch deadline?",
                      "What budget defines the initial scope?",
                      "Which hosting and security rules apply?",
                      "What counts as successful completion?",
                    ].map((question) => (
                      <div key={question} className="flex items-start gap-2.5 text-muted-foreground">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-subtle-foreground/60" aria-hidden="true" />
                        <span>{question}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Core Differentiators + Key Features (Asymmetric Bento) */}
        <section id="features" className="border-b border-border bg-surface py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl" style={{ textWrap: "balance" }}>
                Built for accuracy, not confident guesswork.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                “BriefReady does not guess what clients mean. It shows what they said, what remains unclear, and what needs to be decided.”
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-6">
              {/* Differentiator 1 */}
              <div className="rounded-xl border border-border bg-background p-7 md:col-span-3">
                <Quote className="h-5 w-5 text-accent" />
                <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                  Evidence Traceability
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Every Confirmed and Unclear requirement carries an exact quotation from the client’s original message. Quotes are checked verbatim server-side — any unverified quote is flagged for review instead of presented as fact.
                </p>
                <div className="mt-5 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-confirmed">Verified substring</span>
                  <span className="mx-2 text-subtle-foreground">·</span>
                  <span className="font-mono text-foreground">“with a product catalog”</span>
                </div>
              </div>

              {/* Differentiator 2 */}
              <div className="rounded-xl border border-border bg-background p-7 md:col-span-3">
                <ShieldCheck className="h-5 w-5 text-accent" />
                <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                  Assumption Firewall
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  If a client asks for an e-commerce site, BriefReady refuses to assume Stripe, Razorpay, user accounts, inventory systems, or reviews. Unmentioned details remain strictly in Missing until confirmed.
                </p>
                <p className="mt-5 text-xs text-subtle-foreground">
                  Blocked from confirmed scope: Payment provider · Admin panel · Login · Reviews
                </p>
              </div>

              {/* Differentiator 3 */}
              <div className="rounded-xl border border-border bg-background p-7 md:col-span-4">
                <ListChecks className="h-5 w-5 text-accent" />
                <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                  Smart Clarification Prioritization
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Stop sending clients overwhelming 30-item questionnaires. BriefReady generates context-specific questions grouped by real decision impact so you unblock estimating first.
                </p>
                <div className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-4 text-xs sm:grid-cols-3">
                  <div>
                    <p className="font-mono font-semibold text-missing">P0</p>
                    <p className="mt-0.5 text-muted-foreground">Critical before work starts</p>
                  </div>
                  <div>
                    <p className="font-mono font-semibold text-unclear">P1</p>
                    <p className="mt-0.5 text-muted-foreground">Important before scope freeze</p>
                  </div>
                  <div>
                    <p className="font-mono font-semibold text-subtle-foreground">P2</p>
                    <p className="mt-0.5 text-muted-foreground">Can be clarified later</p>
                  </div>
                </div>
              </div>

              {/* Project Brief Generator */}
              <div className="rounded-xl border border-border bg-background p-7 md:col-span-2">
                <FileText className="h-5 w-5 text-accent" />
                <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                  Editable Project Briefs
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Structured across 11 sections using only confirmed facts. Unavailable details clearly read “To be confirmed.” Edit inline, copy, or export as Markdown.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-b border-border bg-background py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                How BriefReady works
              </h2>
              <p className="mt-3 text-base text-muted-foreground">
                From raw message to client-ready clarification plan in four straightforward steps.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS.map((item) => (
                <div key={item.step} className="border-t border-border-strong pt-5">
                  <span className="font-mono text-sm font-medium text-accent tabular-nums">
                    {item.step}.
                  </span>
                  <h3 className="mt-3 font-display text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits / About */}
        <section id="about" className="border-b border-border bg-surface py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-background p-8">
                <h3 className="font-display text-2xl font-semibold text-foreground">
                  For Freelancers
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Protect fixed-price projects before signing. Turn unstructured inquiries into calm, confident discovery questions that show clients you think through the details.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-foreground">
                  <li>Spot missing payment, auth, and deadline details immediately</li>
                  <li>Avoid free rework caused by subjective words like “modern” or “simple”</li>
                  <li>Keep client alignment briefs organized in your browser</li>
                </ul>
              </div>

              <div className="rounded-xl border border-border bg-background p-8">
                <h3 className="font-display text-2xl font-semibold text-foreground">
                  For Agencies & Small Teams
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Standardize intake reviews across account managers, designers, and engineers so proposals rest on verified statements rather than optimistic assumptions.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-foreground">
                  <li>Trace every scoped line item back to client wording</li>
                  <li>Prioritize P0 blockers for kickoff calls before sprint planning</li>
                  <li>Export clean Markdown briefs ready for Notion, Docs, or email</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-b border-border bg-background py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <h2 className="text-center font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Frequently asked questions
            </h2>
            <div className="mt-10 divide-y divide-border border-y border-border">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.question}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 py-5 text-left"
                    >
                      <span className="text-sm font-semibold text-foreground sm:text-base">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-subtle-foreground transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-5 text-sm leading-relaxed text-muted-foreground">
                        {item.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-surface py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
            <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl" style={{ textWrap: "balance" }}>
              Bring clarity to your next client kickoff.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground">
              Paste a raw client request to inspect what is confirmed, unclear, and missing — or walk through the interactive sample analysis right away.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/workspace"
                className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover sm:w-auto"
              >
                Analyze a Client Request
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/analysis/sample-ecommerce-demo"
                className="inline-flex w-full items-center justify-center whitespace-nowrap rounded-lg border border-border px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted sm:w-auto"
              >
                Explore Sample Demo
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
