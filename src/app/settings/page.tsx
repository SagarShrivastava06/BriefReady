"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, ShieldCheck, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { useBriefs } from "@/components/providers/briefs-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { PROJECT_TYPES, type ProjectType, type UserPreferences } from "@/types/analysis";
import { ACCOUNT_TYPE_META, ROLE_META } from "@/types/workspace";

function SettingsForm({
  initialPreferences,
}: {
  initialPreferences: UserPreferences;
}) {
  const { user, emailVerified, profile, activeWorkspace, memberships } = useAuthWorkspace();
  const { updatePreferences, clearAllLocalData, briefs, isCloudSynced } = useBriefs();
  const { theme, setTheme } = useTheme();

  const [displayName, setDisplayName] = useState(initialPreferences.displayName);
  const [role, setRole] = useState(initialPreferences.role);
  const [company, setCompany] = useState(initialPreferences.company);
  const [defaultProjectType, setDefaultProjectType] = useState<ProjectType>(
    initialPreferences.defaultProjectType
  );
  const [showPrivacyBanner, setShowPrivacyBanner] = useState(
    initialPreferences.showPrivacyBanner
  );
  const [notifyOnUnverifiedQuotes, setNotifyOnUnverifiedQuotes] = useState(
    initialPreferences.notifyOnUnverifiedQuotes
  );

  const [saved, setSaved] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updatePreferences({
      displayName: displayName.trim() || "Guest Workspace",
      role: role.trim(),
      company: company.trim(),
      defaultProjectType,
      showPrivacyBanner,
      notifyOnUnverifiedQuotes,
      appearance: theme,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Account & Workspaces summary */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground">
              Account & workspaces
            </h2>
            {user ? (
              <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                <p>
                  Signed in as <strong className="font-medium text-foreground">{user.email}</strong>
                  <span aria-hidden="true" className="mx-2 text-subtle-foreground">·</span>
                  <span className={emailVerified ? "font-medium text-confirmed" : "font-medium text-unclear"}>
                    {emailVerified ? "Email verified" : "Verification pending"}
                  </span>
                </p>
                <p>
                  Account type:{" "}
                  <strong className="font-medium text-foreground">
                    {profile ? ACCOUNT_TYPE_META[profile.accountType].label : "Not selected yet"}
                  </strong>
                  <span aria-hidden="true" className="mx-2 text-subtle-foreground">·</span>
                  Active workspace:{" "}
                  <strong className="font-medium text-foreground">{activeWorkspace.orgName}</strong>
                  {activeWorkspace.type === "organization" && activeWorkspace.role && (
                    <span> ({ROLE_META[activeWorkspace.role].label})</span>
                  )}
                </p>
                <p className="text-subtle-foreground tabular-nums">
                  Member of {memberships.length} company workspace{memberships.length === 1 ? "" : "s"}
                </p>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground">
                You are currently browsing in guest mode using browser-local storage. Sign in to sync briefs securely and access company workspaces.
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {user ? (
              <>
                <Link
                  href="/onboarding"
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  {emailVerified ? "Account type" : "Verify email"}
                </Link>
                <Link
                  href="/workspace/company"
                  className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                >
                  Company Workspaces
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                >
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile info (local display fallback) */}
        <section className="rounded-xl border border-border bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-foreground">
            Browser profile defaults
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Used for local preferences and guest header display in this browser.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-foreground">
                Display name
              </label>
              <input
                id="pref-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pref-role" className="block text-xs font-medium text-foreground">
                Role
              </label>
              <input
                id="pref-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Product Engineer"
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="pref-company" className="block text-xs font-medium text-foreground">
                Studio / Agency <span className="font-normal text-subtle-foreground">(optional)</span>
              </label>
              <input
                id="pref-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Northstar Digital"
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Appearance */}
        <section className="rounded-xl border border-border bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-foreground">
            Appearance
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Choose how BriefReady renders in this browser.
          </p>
          <div className="mt-4 inline-flex flex-wrap gap-1 rounded-lg bg-surface-muted p-1">
            {(["light", "dark", "system"] as const).map((mode) => {
              const active = theme === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setTheme(mode);
                    updatePreferences({ appearance: mode });
                  }}
                  className={`rounded-md px-4 py-1.5 text-xs font-medium capitalize transition-colors ${
                    active
                      ? "bg-surface text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </section>

        {/* Workspace Preferences */}
        <section className="rounded-xl border border-border bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-foreground">
            Workspace defaults
          </h2>
          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="pref-type"
                className="block text-xs font-medium text-foreground"
              >
                Default project type
              </label>
              <select
                id="pref-type"
                value={defaultProjectType}
                onChange={(e) => setDefaultProjectType(e.target.value as ProjectType)}
                className="mt-1.5 block w-full max-w-xs rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              >
                {PROJECT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={showPrivacyBanner}
                onChange={(e) => setShowPrivacyBanner(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border accent-accent"
              />
              <span className="text-xs leading-relaxed">
                <strong className="block font-medium text-foreground">
                  Show privacy reminder in workspace
                </strong>
                <span className="text-muted-foreground">
                  Reminds users not to paste passwords, API keys, or confidential personal records.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={notifyOnUnverifiedQuotes}
                onChange={(e) => setNotifyOnUnverifiedQuotes(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border accent-accent"
              />
              <span className="text-xs leading-relaxed">
                <strong className="block font-medium text-foreground">
                  Highlight unverified quote warnings
                </strong>
                <span className="text-muted-foreground">
                  Displays detailed warnings when an AI-quoted snippet does not match the client message verbatim.
                </span>
              </span>
            </label>
          </div>

          <div className="mt-6 flex items-center gap-3 border-t border-border pt-4">
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Save preferences
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-confirmed">
                <Check className="h-3.5 w-3.5" />
                Saved locally
              </span>
            )}
          </div>
        </section>
      </form>

      {/* Privacy & Data Handling */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-foreground">
              Privacy & data handling
            </h2>
            <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
              <li>
                Gemini API calls execute exclusively on the server via{" "}
                <span className="font-mono text-foreground">/api/analyze</span>. API keys are never exposed in client code.
              </li>
              <li>
                Single-turn AI analysis requests pass{" "}
                <span className="font-mono text-foreground">store: false</span> so client messages are not retained server-side.
              </li>
              <li>
                {isCloudSynced ? (
                  <>
                    Your signed-in briefs ({briefs.length} in{" "}
                    <strong className="font-medium text-foreground">{activeWorkspace.orgName}</strong>) are stored in Firestore with strict tenant isolation and verified-email security rules.
                  </>
                ) : (
                  <>
                    Guest briefs ({briefs.length} currently stored) live only inside this browser’s localStorage until you sign in to a BriefReady account.
                  </>
                )}
              </li>
            </ul>

            <div className="mt-5 border-t border-border pt-4">
              {confirmClear ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-medium text-missing">
                    {isCloudSynced
                      ? "Clear local guest briefs and reset browser preferences? Cloud-synced projects are not deleted."
                      : `Delete all ${briefs.length} saved guest briefs and reset local preferences?`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearAllLocalData();
                      setTheme("light");
                      setConfirmClear(false);
                    }}
                    className="rounded-lg bg-missing px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                  >
                    Yes, clear local browser data
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-missing-border bg-missing-soft/40 px-3.5 py-2 text-xs font-medium text-missing hover:bg-missing-soft"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear local browser data
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function SettingsPage() {
  const { preferences, hydrated } = useBriefs();

  return (
    <AppShell
      title="Settings"
      subtitle="Preferences saved locally in this browser"
    >
      <SettingsForm
        key={hydrated ? `${preferences.displayName}-${preferences.role}-${preferences.company}-${preferences.defaultProjectType}-${preferences.showPrivacyBanner}-${preferences.notifyOnUnverifiedQuotes}` : "ssr"}
        initialPreferences={preferences}
      />
    </AppShell>
  );
}
