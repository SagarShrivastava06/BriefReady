import { GoogleGenAI } from "@google/genai";
import { ANALYSIS_SYSTEM_INSTRUCTION, buildAnalysisPrompt } from "@/lib/prompts";
import {
  geminiAnalysisOutputSchema,
  geminiOutputJsonSchema,
  type GeminiAnalysisOutput,
} from "@/lib/validation";
import type { ProjectType } from "@/types/analysis";

export class AnalysisServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = "AnalysisServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const GEMINI_MODEL = "gemini-helium";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AnalysisServiceError(
      "AI analysis is currently unavailable because GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets, or explore the clearly labeled Sample Demo Analysis.",
      503,
      "API_KEY_MISSING"
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null) {
    const rec = error as Record<string, unknown>;
    if (typeof rec.status === "number") return rec.status;
    if (typeof rec.statusCode === "number") return rec.statusCode;
  }
  return undefined;
}

function isRetryableError(error: unknown): boolean {
  const status = getHttpStatus(error);
  if (status && (status === 500 || status === 502 || status === 503 || status === 504)) {
    return true;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : "";
  return msg.includes("fetch failed") || msg.includes("timeout") || msg.includes("econnreset");
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    const stripped = trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    return stripped;
  }
  return trimmed;
}

export async function runRequirementAnalysis(params: {
  projectName?: string;
  projectType: ProjectType;
  clientRequest: string;
  additionalContext?: string;
}): Promise<GeminiAnalysisOutput> {
  const ai = getGeminiClient();
  const prompt = buildAnalysisPrompt(params);

  let lastError: unknown;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction: ANALYSIS_SYSTEM_INSTRUCTION,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: geminiOutputJsonSchema,
        },
      });

      const outputText = interaction.output_text;
      if (!outputText || !outputText.trim()) {
        throw new AnalysisServiceError(
          "The AI model returned an empty analysis response. Please try again.",
          502,
          "EMPTY_AI_RESPONSE"
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(extractJsonText(outputText));
      } catch {
        throw new AnalysisServiceError(
          "The AI response could not be parsed as valid JSON. Please retry the analysis.",
          502,
          "MALFORMED_JSON"
        );
      }

      const validated = geminiAnalysisOutputSchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new AnalysisServiceError(
          "The AI response did not match the expected requirement analysis schema. Please try again.",
          502,
          "INVALID_AI_SCHEMA"
        );
      }

      return validated.data;
    } catch (error) {
      if (error instanceof AnalysisServiceError) {
        throw error;
      }

      lastError = error;
      const status = getHttpStatus(error);
      const message = error instanceof Error ? error.message : "";

      if (status === 429 || message.includes("RESOURCE_EXHAUSTED")) {
        throw new AnalysisServiceError(
          "AI analysis rate limit reached. Please wait a moment and try again, or check your API quota in Settings > Secrets.",
          429,
          "RATE_LIMITED"
        );
      }

      if (
        status === 403 ||
        status === 401 ||
        message.includes("API_KEY_INVALID") ||
        message.includes("PERMISSION_DENIED")
      ) {
        throw new AnalysisServiceError(
          "The configured Gemini API key was rejected or lacks permission. Please verify it in Settings > Secrets.",
          403,
          "API_KEY_INVALID"
        );
      }

      if (attempt < maxAttempts && isRetryableError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
        continue;
      }

      break;
    }
  }

  const fallbackMessage =
    lastError instanceof Error && lastError.message
      ? `Unable to complete AI analysis right now. ${lastError.message.slice(0, 140)}`
      : "Unable to complete AI analysis right now. Please try again.";

  throw new AnalysisServiceError(fallbackMessage, 502, "UPSTREAM_AI_ERROR");
}
