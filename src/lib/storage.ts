import type { AnalysisRecord, UserPreferences } from "@/types/analysis";

const BRIEFS_STORAGE_KEY = "briefready_saved_briefs_v1";
const PREFERENCES_STORAGE_KEY = "briefready_preferences_v1";
const THEME_STORAGE_KEY = "briefready_theme_v1";

export const DEFAULT_PREFERENCES: UserPreferences = {
  displayName: "Guest Workspace",
  role: "Freelancer / Consultant",
  company: "",
  appearance: "light",
  defaultProjectType: "Web Application",
  showPrivacyBanner: true,
  notifyOnUnverifiedQuotes: true,
};

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadSavedBriefs(): AnalysisRecord[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(BRIEFS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as AnalysisRecord[];
  } catch {
    return [];
  }
}

export function persistSavedBriefs(briefs: AnalysisRecord[]): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(BRIEFS_STORAGE_KEY, JSON.stringify(briefs));
    return true;
  } catch {
    return false;
  }
}

export function loadPreferences(): UserPreferences {
  if (!canUseStorage()) return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function persistPreferences(prefs: UserPreferences): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
    window.localStorage.setItem(THEME_STORAGE_KEY, prefs.appearance);
    return true;
  } catch {
    return false;
  }
}

export function loadStoredTheme(): "light" | "dark" | "system" {
  if (!canUseStorage()) return "light";
  const val = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (val === "dark" || val === "system" || val === "light") return val;
  return "light";
}

export function formatBriefAsMarkdown(analysis: AnalysisRecord): string {
  const { projectBrief: b } = analysis;
  const listOrTbc = (items: string[]) =>
    items.length > 0 ? items.map((item) => `- ${item}`).join("\n") : "- To be confirmed";

  const lines: string[] = [
    `# Project Brief: ${analysis.projectName}`,
    "",
    `**Project Type:** ${analysis.projectType}`,
    `**Status:** ${analysis.status}`,
    `**Analysis Source:** ${analysis.metadata.modelLabel}`,
    `**Generated:** ${new Date(analysis.createdAt).toLocaleDateString()}`,
    `**Category Coverage:** ${analysis.completeness.coveragePercent}% (${analysis.completeness.coveredCount} of ${analysis.completeness.totalCategories} essential categories covered — not AI confidence)`,
    "",
    "> **Notice:** This project brief is generated from confirmed client statements for planning purposes only and is not a legally binding agreement. Items marked “To be confirmed” require explicit client sign-off.",
    "",
    "## 1. Project Overview",
    b.overview || "To be confirmed",
    "",
    "## 2. Project Objectives",
    listOrTbc(b.objectives),
    "",
    "## 3. Confirmed Features",
    listOrTbc(b.confirmedFeatures),
    "",
    "## 4. Functional Requirements",
    listOrTbc(b.functionalRequirements),
    "",
    "## 5. Non-Functional Requirements",
    listOrTbc(b.nonFunctionalRequirements),
    "",
    "## 6. Technical Requirements",
    listOrTbc(b.technicalRequirements),
    "",
    "## 7. Deliverables",
    listOrTbc(b.deliverables),
    "",
    "## 8. Timeline",
    b.timeline || "To be confirmed",
    "",
    "## 9. Budget",
    b.budget || "To be confirmed",
    "",
    "## 10. Acceptance Criteria",
    listOrTbc(b.acceptanceCriteria),
    "",
    "## 11. Pending Decisions",
    listOrTbc(b.pendingDecisions),
    "",
    "---",
    "",
    "## Prioritized Clarification Questions",
    "",
    ...(["P0", "P1", "P2"] as const).flatMap((priority) => {
      const qs = analysis.clarificationQuestions.filter((q) => q.priority === priority);
      if (qs.length === 0) return [];
      const heading =
        priority === "P0"
          ? "### P0 — Critical Before Work Starts"
          : priority === "P1"
            ? "### P1 — Important Before Scope Finalization"
            : "### P2 — Can Be Clarified Later";
      return [
        heading,
        ...qs.map((q) => `- [${q.resolved ? "x" : " "}] ${q.question}`),
        "",
      ];
    }),
  ];

  return lines.join("\n");
}
