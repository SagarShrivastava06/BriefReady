import { z } from "zod";
import { PROJECT_TYPES } from "@/types/analysis";

export const analyzeRequestSchema = z.object({
  projectName: z
    .string()
    .trim()
    .max(120, "Project name must be 120 characters or fewer.")
    .optional()
    .default(""),
  projectType: z.enum(PROJECT_TYPES).optional().default("Other"),
  clientRequest: z
    .string()
    .trim()
    .min(15, "Please paste at least 15 characters of the client's request so BriefReady can analyze it.")
    .max(20000, "Client request is too long (maximum 20,000 characters)."),
  additionalContext: z
    .string()
    .trim()
    .max(4000, "Additional context must be 4,000 characters or fewer.")
    .optional()
    .default(""),
});

export const rawRequirementItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  evidence: z.string().optional().default(""),
  reason: z.string().optional().default(""),
});

export const rawMissingItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  reason: z.string().optional().default(""),
});

export const rawVagueTermSchema = z.object({
  term: z.string().min(1),
  evidence: z.string().min(1),
  whyUnclear: z.string().min(1),
  suggestedClarification: z.string().min(1),
});

export const rawQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  priority: z.enum(["P0", "P1", "P2"]),
  reason: z.string().min(1),
  relatedRequirement: z.string().min(1),
});

export const rawBriefSchema = z.object({
  overview: z.string().min(1),
  objectives: z.array(z.string()).default([]),
  confirmedFeatures: z.array(z.string()).default([]),
  functionalRequirements: z.array(z.string()).default([]),
  nonFunctionalRequirements: z.array(z.string()).default([]),
  technicalRequirements: z.array(z.string()).default([]),
  deliverables: z.array(z.string()).default([]),
  timeline: z.string().min(1).default("To be confirmed"),
  budget: z.string().min(1).default("To be confirmed"),
  acceptanceCriteria: z.array(z.string()).default([]),
  pendingDecisions: z.array(z.string()).default([]),
});

export const geminiAnalysisOutputSchema = z.object({
  confirmedRequirements: z.array(rawRequirementItemSchema).default([]),
  unclearRequirements: z.array(rawRequirementItemSchema).default([]),
  missingRequirements: z.array(rawMissingItemSchema).default([]),
  vagueTerms: z.array(rawVagueTermSchema).default([]),
  clarificationQuestions: z.array(rawQuestionSchema).default([]),
  blockedAssumptions: z.array(z.string()).default([]),
  projectBrief: rawBriefSchema,
});

export type GeminiAnalysisOutput = z.infer<typeof geminiAnalysisOutputSchema>;

/** JSON Schema passed to Gemini Interactions API response_format */
export const geminiOutputJsonSchema: Record<string, unknown> = {
  type: "object",
  properties: {
    confirmedRequirements: {
      type: "array",
      description:
        "Requirements explicitly and unambiguously stated in the original client message. Never include assumptions or vague requests.",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          evidence: {
            type: "string",
            description: "Exact verbatim substring copied directly from the original client request.",
          },
          reason: { type: "string" },
        },
        required: ["id", "title", "description", "category", "evidence"],
      },
    },
    unclearRequirements: {
      type: "array",
      description:
        "Items mentioned in the client message that are vague, subjective, incomplete, or ambiguous.",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          evidence: {
            type: "string",
            description: "Exact verbatim substring copied directly from the original client request.",
          },
          reason: { type: "string" },
        },
        required: ["id", "title", "description", "category", "evidence", "reason"],
      },
    },
    missingRequirements: {
      type: "array",
      description:
        "Essential project details not mentioned at all in the original request. Do NOT invent evidence quotes.",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          reason: { type: "string" },
        },
        required: ["id", "title", "description", "category", "reason"],
      },
    },
    vagueTerms: {
      type: "array",
      description: "Subjective or ambiguous words/phrases used by the client (e.g. modern, fast, ASAP, simple).",
      items: {
        type: "object",
        properties: {
          term: { type: "string" },
          evidence: { type: "string" },
          whyUnclear: { type: "string" },
          suggestedClarification: { type: "string" },
        },
        required: ["term", "evidence", "whyUnclear", "suggestedClarification"],
      },
    },
    clarificationQuestions: {
      type: "array",
      description: "Context-specific clarification questions prioritized as P0 (critical before work starts), P1 (important before scope finalization), or P2 (can be clarified later).",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          question: { type: "string" },
          priority: { type: "string", enum: ["P0", "P1", "P2"] },
          reason: { type: "string" },
          relatedRequirement: { type: "string" },
        },
        required: ["id", "question", "priority", "reason", "relatedRequirement"],
      },
    },
    blockedAssumptions: {
      type: "array",
      description:
        "Common industry assumptions deliberately NOT treated as confirmed facts (e.g. 'Stripe or Razorpay payment gateway', 'Admin dashboard', 'User login/authentication').",
      items: { type: "string" },
    },
    projectBrief: {
      type: "object",
      properties: {
        overview: { type: "string" },
        objectives: { type: "array", items: { type: "string" } },
        confirmedFeatures: { type: "array", items: { type: "string" } },
        functionalRequirements: { type: "array", items: { type: "string" } },
        nonFunctionalRequirements: { type: "array", items: { type: "string" } },
        technicalRequirements: { type: "array", items: { type: "string" } },
        deliverables: { type: "array", items: { type: "string" } },
        timeline: { type: "string" },
        budget: { type: "string" },
        acceptanceCriteria: { type: "array", items: { type: "string" } },
        pendingDecisions: { type: "array", items: { type: "string" } },
      },
      required: [
        "overview",
        "objectives",
        "confirmedFeatures",
        "functionalRequirements",
        "nonFunctionalRequirements",
        "technicalRequirements",
        "deliverables",
        "timeline",
        "budget",
        "acceptanceCriteria",
        "pendingDecisions",
      ],
    },
  },
  required: [
    "confirmedRequirements",
    "unclearRequirements",
    "missingRequirements",
    "vagueTerms",
    "clarificationQuestions",
    "blockedAssumptions",
    "projectBrief",
  ],
};

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export const signupSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name."),
    email: z.string().trim().email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/\d/, "Include at least one number."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    acceptTerms: z.literal(true, {
      error: "Please accept the Terms and Privacy notice to continue.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});
