"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Check, ChevronDown, Plus, User } from "lucide-react";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { ACCOUNT_TYPE_META, ROLE_META } from "@/types/workspace";

export function WorkspaceSwitcher({ onSelect }: { onSelect?: () => void }) {
  const router = useRouter();
  const {
    user,
    emailVerified,
    profile,
    memberships,
    activeWorkspace,
    pendingInvites,
    switchWorkspace,
  } = useAuthWorkspace();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  if (!user || !emailVerified) {
    return (
      <div className="border-b border-border px-3 py-3">
        <div className="rounded-lg border border-border bg-surface-muted/60 px-3 py-2.5">
          <p className="text-xs font-medium text-foreground">Guest preview mode</p>
          <p className="mt-0.5 text-[11px] text-subtle-foreground">
            Sign in for synced accounts and company workspaces.
          </p>
          <Link
            href="/login"
            onClick={onSelect}
            className="mt-2 inline-flex text-xs font-semibold text-accent hover:underline"
          >
            Sign in or register
          </Link>
        </div>
      </div>
    );
  }

  const personalLabel =
    profile?.accountType === "client"
      ? "Client Workspace"
      : "Personal Workspace";

  const handleSwitchPersonal = async () => {
    setOpen(false);
    setSwitching(true);
    try {
      await switchWorkspace({ type: "personal" });
      onSelect?.();
      router.push("/dashboard");
    } finally {
      setSwitching(false);
    }
  };

  const handleSwitchOrg = async (orgId: string) => {
    setOpen(false);
    setSwitching(true);
    try {
      await switchWorkspace({ type: "organization", orgId });
      onSelect?.();
      router.push("/workspace/company");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="relative border-b border-border px-3 py-3">
      <button
        type="button"
        disabled={switching}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-left transition-colors hover:bg-surface-muted disabled:opacity-60"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {activeWorkspace.type === "organization" ? (
            <Building2 className="h-4 w-4 shrink-0 text-accent" />
          ) : (
            <User className="h-4 w-4 shrink-0 text-subtle-foreground" />
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">
              {activeWorkspace.type === "organization"
                ? activeWorkspace.orgName
                : personalLabel}
            </p>
            <p className="truncate text-[11px] text-subtle-foreground">
              {activeWorkspace.type === "organization" && activeWorkspace.role
                ? ROLE_META[activeWorkspace.role].label
                : profile
                  ? ACCOUNT_TYPE_META[profile.accountType].shortLabel
                  : "Individual"}
            </p>
          </div>
        </div>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-subtle-foreground" />
      </button>

      {pendingInvites.length > 0 && (
        <Link
          href="/workspace/company"
          onClick={onSelect}
          className="mt-2 block rounded-md bg-accent-soft px-2.5 py-1.5 text-[11px] font-medium text-accent hover:opacity-90"
        >
          {pendingInvites.length} pending workspace{" "}
          {pendingInvites.length === 1 ? "invitation" : "invitations"}
        </Link>
      )}

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-3 right-3 z-20 mt-1.5 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
            <p className="px-2.5 py-1 text-[11px] font-medium text-subtle-foreground">
              Personal
            </p>
            <button
              type="button"
              onClick={handleSwitchPersonal}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-surface-muted"
            >
              <span className="flex min-w-0 items-center gap-2">
                <User className="h-3.5 w-3.5 shrink-0 text-subtle-foreground" />
                <span className="truncate font-medium text-foreground">{personalLabel}</span>
              </span>
              {activeWorkspace.type === "personal" && (
                <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
              )}
            </button>

            <div className="my-1.5 border-t border-border" />
            <p className="px-2.5 py-1 text-[11px] font-medium text-subtle-foreground">
              Company workspaces
            </p>

            {memberships.length === 0 ? (
              <p className="px-2.5 py-1.5 text-[11px] text-subtle-foreground">
                No company workspaces yet.
              </p>
            ) : (
              memberships.map((m) => {
                const isSelected =
                  activeWorkspace.type === "organization" &&
                  activeWorkspace.orgId === m.orgId;
                return (
                  <button
                    key={m.orgId}
                    type="button"
                    onClick={() => handleSwitchOrg(m.orgId)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-surface-muted"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">
                          {m.orgName}
                        </span>
                        <span className="block text-[11px] text-subtle-foreground">
                          {ROLE_META[m.role].label}
                        </span>
                      </span>
                    </span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
                    )}
                  </button>
                );
              })
            )}

            <div className="mt-1.5 border-t border-border pt-1.5">
              <Link
                href="/workspace/company?new=1"
                onClick={() => {
                  setOpen(false);
                  onSelect?.();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-accent hover:bg-accent-soft"
              >
                <Plus className="h-3.5 w-3.5" />
                Create company workspace
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
