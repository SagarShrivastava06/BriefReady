import React from "react";
import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-foreground"
            >
              <BrandMark className="h-5 w-5" />
              <span>BriefReady</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Turn unclear client requests into structured project requirements, verifiable evidence, and prioritized clarification questions.
            </p>
            <p className="mt-3 text-xs text-subtle-foreground">
              Generated project briefs are planning aids and are not legally binding agreements. Avoid pasting confidential client credentials or personal data.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">Product</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link href="/workspace" className="hover:text-foreground">
                  Analysis Workspace
                </Link>
              </li>
              <li>
                <Link href="/analysis/sample-ecommerce-demo" className="hover:text-foreground">
                  Interactive Demo
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-foreground">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/briefs" className="hover:text-foreground">
                  My Briefs
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">Resources</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <a href="#how-it-works" className="hover:text-foreground">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-foreground">
                  Core Differentiators
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-foreground">
                  FAQ
                </a>
              </li>
              <li>
                <Link href="/login" className="hover:text-foreground">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-subtle-foreground sm:flex-row sm:items-center">
          <p>© 2027 BriefReady. All rights reserved.</p>
          <p>BriefReady does not guess what clients mean — it shows what is confirmed, unclear, and missing.</p>
        </div>
      </div>
    </footer>
  );
}
