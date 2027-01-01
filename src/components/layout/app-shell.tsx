"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Building2,
  ChevronDown,
  FilePlus2,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { useBriefs } from "@/components/providers/briefs-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { BrandMark } from "@/components/ui/brand-mark";
import { ACCOUNT_TYPE_META, ROLE_META } from "@/types/workspace";

interface AppShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const SIDEBAR_ITEMS = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "New Analysis", href: "/workspace", icon: FilePlus2 },
  { label: "My Briefs", href: "/briefs", icon: FolderKanban },
  { label: "Company Workspace", href: "/workspace/company", icon: Building2 },
  { label: "How It Works", href: "/help#workflow", icon: BookOpen },
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Help & Support", href: "/help", icon: HelpCircle },
];

export function AppShell({ title, subtitle, actions, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, emailVerified, profile, activeWorkspace, logOut } = useAuthWorkspace();
  const { preferences, isCloudSynced } = useBriefs();
  const { resolvedTheme, setTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const displayName =
    (user && profile?.displayName) ||
    user?.displayName ||
    preferences.displayName ||
    "Guest Workspace";

  const roleSubtitle =
    activeWorkspace.type === "organization" && activeWorkspace.role
      ? `${activeWorkspace.orgName} · ${ROLE_META[activeWorkspace.role].label}`
      : profile
        ? ACCOUNT_TYPE_META[profile.accountType].label
        : user
          ? user.email || "Signed in"
          : preferences.role || "Local session";

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const isActive = (href: string) => {
    const clean = href.split("#")[0];
    if (clean === "/dashboard") return pathname === "/dashboard";
    if (clean === "/workspace") return pathname === "/workspace";
    if (clean === "/workspace/company") return pathname === "/workspace/company";
    if (clean === "/briefs") return pathname === "/briefs" || pathname.startsWith("/analysis/");
    if (clean === "/settings") return pathname === "/settings";
    if (clean === "/help") return pathname === "/help" && !href.includes("#");
    return false;
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    await logOut();
    router.push("/");
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-foreground whitespace-nowrap"
          >
            <BrandMark className="h-6 w-6 shrink-0" />
            <span>BriefReady</span>
          </Link>
        </div>

        <WorkspaceSwitcher />

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Workspace navigation">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4 text-xs leading-relaxed text-subtle-foreground">
          <p className="font-medium text-foreground">
            {isCloudSynced ? "Synced via Firestore" : "Browser-local mode"}
          </p>
          <p className="mt-1">
            {isCloudSynced
              ? activeWorkspace.type === "organization"
                ? "Company workspace access enforced by role-based security rules."
                : "Personal briefs are isolated to your verified account."
              : "Sign in to sync projects and collaborate in company workspaces."}
          </p>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-border px-5">
              <Link
                href="/"
                className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-foreground"
                onClick={() => setSidebarOpen(false)}
              >
                <BrandMark className="h-6 w-6" />
                <span>BriefReady</span>
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <WorkspaceSwitcher onSelect={() => setSidebarOpen(false)} />

            <nav className="flex-1 space-y-1 px-3 py-4">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-accent-soft text-accent"
                        : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-semibold tracking-tight text-foreground sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-subtle-foreground sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {actions}

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-label="Open profile menu"
                className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm transition-colors hover:bg-surface-muted"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft text-xs font-semibold text-accent">
                  {initials || "G"}
                </span>
                <span className="hidden max-w-[130px] truncate text-xs font-medium text-foreground sm:inline">
                  {displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-subtle-foreground" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
                    <div className="border-b border-border px-3 py-2">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {displayName}
                      </p>
                      <p className="truncate text-[11px] text-subtle-foreground">
                        {roleSubtitle}
                      </p>
                    </div>
                    {user && !emailVerified && (
                      <Link
                        href="/onboarding"
                        onClick={() => setMenuOpen(false)}
                        className="mt-1 block rounded-lg bg-unclear-soft/60 px-3 py-2 text-xs font-medium text-unclear"
                      >
                        Verify email to finish setup
                      </Link>
                    )}
                    {user && emailVerified && (
                      <Link
                        href="/onboarding"
                        onClick={() => setMenuOpen(false)}
                        className="mt-1 block rounded-lg px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                      >
                        Account type & onboarding
                      </Link>
                    )}
                    <Link
                      href="/workspace/company"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-lg px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                    >
                      Company Workspace
                    </Link>
                    <Link
                      href="/settings"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-lg px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                    >
                      Settings
                    </Link>
                    {user ? (
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-missing hover:bg-missing-soft/60"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </button>
                    ) : (
                      <Link
                        href="/login"
                        onClick={() => setMenuOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs font-medium text-accent hover:bg-accent-soft"
                      >
                        Sign in / Create account
                      </Link>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
