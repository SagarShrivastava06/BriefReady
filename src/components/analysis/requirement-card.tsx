import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MinusCircle,
  ShieldCheck,
} from "lucide-react";
import type { VerifiedRequirement } from "@/types/analysis";

interface RequirementCardProps {
  requirement: VerifiedRequirement;
  showUnverifiedAlert?: boolean;
}

export function RequirementCard({
  requirement,
  showUnverifiedAlert = true,
}: RequirementCardProps) {
  const { status, title, description, category, evidence, evidenceVerified, verificationNote, reason } =
    requirement;

  const styles =
    status === "confirmed"
      ? {
          card: "border-confirmed-border bg-confirmed-soft/25",
          label: "text-confirmed",
          labelText: "Confirmed",
          Icon: CheckCircle2,
        }
      : status === "unclear"
        ? {
            card: "border-unclear-border bg-unclear-soft/25",
            label: "text-unclear",
            labelText: "Unclear",
            Icon: HelpCircle,
          }
        : {
            card: "border-missing-border bg-missing-soft/20",
            label: "text-missing",
            labelText: "Missing",
            Icon: MinusCircle,
          };

  const Icon = styles.Icon;

  return (
    <article className={`rounded-xl border p-5 ${styles.card}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${styles.label}`} />
          <div className="min-w-0">
            <h4 className="font-display text-sm font-semibold text-foreground sm:text-[15px]">
              {title}
            </h4>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-subtle-foreground">
              <span>{category}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${styles.label}`}>{styles.labelText}</span>
            </p>
          </div>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{description}</p>

      {reason && status !== "confirmed" && (
        <p className="mt-2 text-xs leading-relaxed text-subtle-foreground">
          <span className="font-medium text-foreground">Why this matters: </span>
          {reason}
        </p>
      )}

      {/* Evidence Traceability (Confirmed & Unclear only — never fabricated for Missing) */}
      {status !== "missing" && evidence && (
        <div className="mt-3.5 rounded-lg border border-border bg-surface px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-subtle-foreground">
              Evidence from original message
            </span>
            {evidenceVerified ? (
              <span className="inline-flex items-center gap-1 font-medium text-confirmed">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified verbatim
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-unclear">
                <AlertTriangle className="h-3.5 w-3.5" />
                Unverified quote
              </span>
            )}
          </div>
          <p className="mt-1.5 font-mono text-xs leading-relaxed text-foreground">
            “{evidence}”
          </p>
          {showUnverifiedAlert && !evidenceVerified && verificationNote && (
            <p className="mt-2 text-xs text-unclear">{verificationNote}</p>
          )}
        </div>
      )}

      {status === "missing" && (
        <p className="mt-3 text-xs text-subtle-foreground">
          No quotation available — this requirement was not mentioned in the client’s original message.
        </p>
      )}
    </article>
  );
}
