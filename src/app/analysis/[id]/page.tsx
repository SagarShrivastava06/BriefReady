import React, { Suspense } from "react";
import { AnalysisDetailClient } from "@/components/analysis/analysis-detail-client";

export default function AnalysisPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-64">
          <div className="mx-auto max-w-6xl space-y-4">
            <div className="h-14 animate-pulse rounded-xl bg-surface-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-surface-muted" />
            <div className="h-64 animate-pulse rounded-xl bg-surface-muted" />
          </div>
        </div>
      }
    >
      <AnalysisDetailClient />
    </Suspense>
  );
}
