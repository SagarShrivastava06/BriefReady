"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  Loader2,
  MailCheck,
  RefreshCw,
  UserCheck,
  Users,
} from "lucide-react";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { BrandMark } from "@/components/ui/brand-mark";
import { formatUserFacingError } from "@/lib/firestore-errors";
import {
  acceptInvitation,
  createCompanyWorkspace,
  upsertOnboardingProfile,
} from "@/lib/workspace-service";
import { ACCOUNT_TYPE_META, type AccountType, type OrganizationInvitation } from "@/types/workspace";

const ACCOUNT_OPTIONS: Array<{
  type: AccountType;
  icon: typeof UserCheck;
  highlights: string[];
}> = [
  {
    type: "freelancer",
    icon: UserCheck,
    highlights: ["Personal brief library", "Evidence-verified analysis", "Editable client briefs"],
  },
  {
    type: "client",
    icon: Users,
    highlights: ["Clarify project ideas early", "Answer P0/P1 questions", "Share structured requirements"],
  },
  {
    type: "company",
    icon: Building2,
    highlights: ["Multi-member workspaces", "Owner / Admin / PM / Member roles", "Audit history & switching"],
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const {
    user,
    authReady,
    emailVerified,
    profile,
    pendingInvites,
    resendVerificationEmail,
    refreshAuthUser,
    refreshWorkspaceData,
    logOut,
  } = useAuthWorkspace();

  const [selectedType, setSelectedType] = useState<AccountType>(
    profile?.accountType ?? "freelancer"
  );
  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || ""
  );
  const [companyName, setCompanyName] = useState("");
  const [companyDescription, setCompanyDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [verificationMsg, setVerificationMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8 text-center">
          <BrandMark className="mx-auto h-8 w-8" />
          <h1 className="mt-4 font-display text-xl font-bold text-foreground">
            Sign in to continue onboarding
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            BriefReady uses one unified account for Freelancer, Client, and Company workspaces.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/login"
              className="flex-1 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const resolvedDisplayName =
    displayName.trim() || user.displayName || user.email?.split("@")[0] || "BriefReady User";

  const handleResend = async () => {
    setError(null);
    setVerificationMsg(null);
    try {
      await resendVerificationEmail();
      setVerificationMsg(`Verification email sent to ${user.email}. Click the link, then refresh below.`);
    } catch (err) {
      setError(formatUserFacingError(err, "Unable to resend verification email."));
    }
  };

  const handleRefreshVerification = async () => {
    setError(null);
    setVerificationMsg(null);
    const verified = await refreshAuthUser();
    if (!verified) {
      setVerificationMsg("Still unverified. Check your inbox (and spam folder) for the link.");
    }
  };

  const handleAcceptInvite = async (inv: OrganizationInvitation) => {
    if (!user.email) return;
    setError(null);
    setAcceptingId(inv.id);
    try {
      if (!profile) {
        await upsertOnboardingProfile({
          uid: user.uid,
          email: user.email,
          displayName: resolvedDisplayName,
          accountType: "company",
        });
      }
      await acceptInvitation({
        invitation: inv,
        uid: user.uid,
        email: user.email,
        displayName: resolvedDisplayName,
      });
      await refreshWorkspaceData();
      router.push("/workspace/company");
    } catch (err) {
      setError(formatUserFacingError(err, "Could not accept invitation."));
      setAcceptingId(null);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.email) {
      setError("Your account must have an email address to continue.");
      return;
    }
    if (selectedType === "company" && companyName.trim().length < 2) {
      setError("Enter a company workspace name (at least 2 characters), or select Freelancer/Client.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await upsertOnboardingProfile({
        uid: user.uid,
        email: user.email,
        displayName: resolvedDisplayName,
        accountType: selectedType,
        companyLabel: selectedType === "company" ? companyName.trim() : undefined,
      });

      if (selectedType === "company") {
        await createCompanyWorkspace({
          uid: user.uid,
          email: user.email,
          displayName: resolvedDisplayName,
          name: companyName.trim(),
          description: companyDescription.trim(),
        });
      }

      await refreshWorkspaceData();
      router.push(ACCOUNT_TYPE_META[selectedType].dashboardPath);
    } catch (err) {
      setError(formatUserFacingError(err, "Unable to complete onboarding."));
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-foreground"
          >
            <BrandMark className="h-6 w-6" />
            <span>BriefReady</span>
          </Link>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="hidden sm:inline">{user.email}</span>
            <button
              type="button"
              onClick={async () => {
                await logOut();
                router.push("/");
              }}
              className="font-medium text-foreground hover:text-accent"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <div className="text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Set up your BriefReady workspace
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Select how you plan to use BriefReady. Your account type and permissions are stored securely in the database. You can also join or create company workspaces later.
          </p>
        </div>

        {/* Email verification gate for unverified email/password signups */}
        {!emailVerified && (
          <div className="mt-8 rounded-xl border border-unclear-border bg-unclear-soft/60 p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-unclear" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Verify your email to unlock workspace creation
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    BriefReady enforces verified email addresses in its database security rules. We sent a verification link to <strong className="font-medium text-foreground">{user.email}</strong>.
                  </p>
                  {verificationMsg && (
                    <p className="mt-2 text-xs font-medium text-foreground">{verificationMsg}</p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleResend}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  Resend link
                </button>
                <button
                  type="button"
                  onClick={handleRefreshVerification}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  I’ve verified
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pending Invitations Banner */}
        {emailVerified && pendingInvites.length > 0 && (
          <section className="mt-8 rounded-xl border border-border bg-surface p-5">
            <h2 className="font-display text-sm font-semibold text-foreground">
              You have pending company workspace invitations
            </h2>
            <div className="mt-3 divide-y divide-border">
              {pendingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col justify-between gap-3 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="text-xs">
                    <p className="font-semibold text-foreground">{inv.orgName}</p>
                    <p className="text-muted-foreground">
                      Invited by {inv.invitedByName} · Role:{" "}
                      <span className="font-medium uppercase text-foreground">{inv.role}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={acceptingId === inv.id}
                    onClick={() => handleAcceptInvite(inv)}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                  >
                    {acceptingId === inv.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Accept & join
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <form onSubmit={handleCompleteOnboarding} className="mt-8 space-y-6">
          {/* Display Name */}
          <div className="rounded-xl border border-border bg-surface p-5">
            <label htmlFor="onb-name" className="block text-sm font-medium text-foreground">
              Your display name
            </label>
            <input
              id="onb-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={user.displayName || "Alex Rivera"}
              className="mt-1.5 block w-full max-w-md rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
            />
          </div>

          {/* 3 Account Type Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {ACCOUNT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const meta = ACCOUNT_TYPE_META[opt.type];
              const active = selectedType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setSelectedType(opt.type)}
                  className={`flex flex-col rounded-xl border p-6 text-left transition-colors ${
                    active
                      ? "border-accent bg-accent-soft/40"
                      : "border-border bg-surface hover:border-border-strong"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon
                      className={`h-5 w-5 ${active ? "text-accent" : "text-subtle-foreground"}`}
                    />
                    {active && <Check className="h-4 w-4 text-accent" />}
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                    {meta.label}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {meta.description}
                  </p>
                  <ul className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
                    {opt.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          {/* Company Workspace Setup (shown only when Company selected) */}
          {selectedType === "company" && (
            <div className="rounded-xl border border-border bg-surface p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-foreground">
                  Create your first company workspace
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  You will be assigned as Owner and can invite Admins, Project Managers, and Members by email.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="onb-company-name" className="block text-xs font-medium text-foreground">
                    Company / agency name *
                  </label>
                  <input
                    id="onb-company-name"
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Northstar Product Studio"
                    className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="onb-company-desc" className="block text-xs font-medium text-foreground">
                    Description <span className="font-normal text-subtle-foreground">(optional)</span>
                  </label>
                  <input
                    id="onb-company-desc"
                    type="text"
                    value={companyDescription}
                    onChange={(e) => setCompanyDescription(e.target.value)}
                    placeholder="e.g. Client intake & scoping workspace"
                    className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-missing-border bg-missing-soft/60 p-3.5 text-xs text-foreground">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-missing" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!emailVerified || submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Setting up workspace...
                </>
              ) : (
                <>
                  Continue to {ACCOUNT_TYPE_META[selectedType].shortLabel} workspace
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
