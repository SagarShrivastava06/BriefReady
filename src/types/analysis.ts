export const PROJECT_TYPES = [
  "Website Development",
  "E-commerce",
  "Mobile Application",
  "Web Application",
  "API Development",
  "UI/UX Design",
  "Other",
] as const;

export type ProjectType = (typeof PROJECT_TYPES)[number];

export type RequirementStatus = "confirmed" | "unclear" | "missing";

export type QuestionPriority = "P0" | "P1" | "P2";

export interface VerifiedRequirement {
  id: string;
  title: string;
  description: string;
  category: string;
  status: RequirementStatus;
  /** Exact original quotation from client message. Empty/omitted for missing requirements. */
  evidence?: string;
  /** Whether the evidence quote was verified verbatim against the original client message. */
  evidenceVerified?: boolean;
  /** Set when an AI-provided quote could not be verified verbatim against the source text. */
  verificationNote?: string;
  /** Explanation of why the item is ambiguous or what needs to be defined. */
  reason?: string;
}

export interface VagueTerm {
  term: string;
  evidence: string;
  evidenceVerified: boolean;
  whyUnclear: string;
  suggestedClarification: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  priority: QuestionPriority;
  reason: string;
  relatedRequirement: string;
  resolved?: boolean;
  userNote?: string;
  isCustom?: boolean;
}

export interface CoverageCategory {
  category: string;
  covered: boolean;
  status: RequirementStatus;
  note: string;
}

export interface CompletenessAssessment {
  /** Percentage of essential requirement categories explicitly covered (0-100). Not AI confidence. */
  coveragePercent: number;
  coveredCount: number;
  totalCategories: number;
  summary: string;
  categories: CoverageCategory[];
}

export interface ProjectBriefSection {
  overview: string;
  objectives: string[];
  confirmedFeatures: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  technicalRequirements: string[];
  deliverables: string[];
  timeline: string;
  budget: string;
  acceptanceCriteria: string[];
  pendingDecisions: string[];
}

export interface AssumptionFirewallSummary {
  notice: string;
  blockedAssumptions: string[];
}

export interface AnalysisSourceMetadata {
  mode: "live_ai" | "sample_demo";
  modelLabel: string;
  verifiedEvidenceCount: number;
  unverifiedEvidenceCount: number;
  generatedAt: string;
}

export interface AnalysisRecord {
  id: string;
  projectName: string;
  projectType: ProjectType;
  clientRequest: string;
  additionalContext?: string;
  status: "Draft" | "In Review" | "Ready for Client";
  createdAt: string;
  updatedAt: string;
  confirmedRequirements: VerifiedRequirement[];
  unclearRequirements: VerifiedRequirement[];
  missingRequirements: VerifiedRequirement[];
  vagueTerms: VagueTerm[];
  clarificationQuestions: ClarificationQuestion[];
  completeness: CompletenessAssessment;
  projectBrief: ProjectBriefSection;
  assumptionFirewall: AssumptionFirewallSummary;
  metadata: AnalysisSourceMetadata;
}

export interface AnalyzeRequestPayload {
  projectName?: string;
  projectType?: ProjectType;
  clientRequest: string;
  additionalContext?: string;
}

export interface UserPreferences {
  displayName: string;
  role: string;
  company: string;
  appearance: "light" | "dark" | "system";
  defaultProjectType: ProjectType;
  showPrivacyBanner: boolean;
  notifyOnUnverifiedQuotes: boolean;
}
