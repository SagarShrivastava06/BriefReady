import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  computeCoverageAssessment,
  verifyRequirementList,
  verifyVagueTerms,
} from "@/lib/evidence-check";
import {
  AnalysisServiceError,
  GEMINI_MODEL,
  runRequirementAnalysis,
} from "@/lib/gemini";
import { analyzeRequestSchema } from "@/lib/validation";
import type { AnalysisRecord, VerifiedRequirement } from "@/types/analysis";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = analyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || "Invalid input payload.",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const { projectName, projectType, clientRequest, additionalContext } = parsed.data;

  try {
    const aiResult = await runRequirementAnalysis({
      projectName,
      projectType,
      clientRequest,
      additionalContext,
    });

    // Server-side verbatim Evidence Traceability verification
    const confirmedCheck = verifyRequirementList(
      clientRequest,
      aiResult.confirmedRequirements,
      "confirmed"
    );
    const unclearCheck = verifyRequirementList(
      clientRequest,
      aiResult.unclearRequirements,
      "unclear"
    );

    // Move any unverified items that were downgraded from "confirmed" into unclearRequirements
    const trueConfirmed: VerifiedRequirement[] = [];
    const downgradedToUnclear: VerifiedRequirement[] = [];
    for (const item of confirmedCheck.items) {
      if (item.status === "confirmed") {
        trueConfirmed.push(item);
      } else {
        downgradedToUnclear.push(item);
      }
    }

    const finalUnclear: VerifiedRequirement[] = [
      ...unclearCheck.items,
      ...downgradedToUnclear,
    ];

    // Ensure missing requirements never carry fabricated evidence quotes
    const finalMissing: VerifiedRequirement[] = aiResult.missingRequirements.map(
      (item, idx) => ({
        id: item.id || `miss-${idx + 1}`,
        title: item.title.trim(),
        description: item.description.trim(),
        category: item.category.trim(),
        status: "missing",
        reason: item.reason?.trim() || "Not mentioned in the original client message.",
      })
    );

    const verifiedVagueTerms = verifyVagueTerms(clientRequest, aiResult.vagueTerms);
    const completeness = computeCoverageAssessment(
      trueConfirmed,
      finalUnclear,
      finalMissing
    );

    const now = new Date().toISOString();
    const record: AnalysisRecord = {
      id: `br-${crypto.randomUUID().slice(0, 8)}`,
      projectName: projectName || `${projectType} Request`,
      projectType,
      clientRequest,
      additionalContext: additionalContext || undefined,
      status: "In Review",
      createdAt: now,
      updatedAt: now,
      confirmedRequirements: trueConfirmed,
      unclearRequirements: finalUnclear,
      missingRequirements: finalMissing,
      vagueTerms: verifiedVagueTerms,
      clarificationQuestions: aiResult.clarificationQuestions.map((q, idx) => ({
        id: q.id || `q-${idx + 1}`,
        question: q.question.trim(),
        priority: q.priority,
        reason: q.reason.trim(),
        relatedRequirement: q.relatedRequirement.trim(),
        resolved: false,
      })),
      completeness,
      projectBrief: {
        overview: aiResult.projectBrief.overview?.trim() || "To be confirmed",
        objectives: aiResult.projectBrief.objectives,
        confirmedFeatures: aiResult.projectBrief.confirmedFeatures,
        functionalRequirements: aiResult.projectBrief.functionalRequirements,
        nonFunctionalRequirements: aiResult.projectBrief.nonFunctionalRequirements,
        technicalRequirements: aiResult.projectBrief.technicalRequirements,
        deliverables: aiResult.projectBrief.deliverables,
        timeline: aiResult.projectBrief.timeline?.trim() || "To be confirmed",
        budget: aiResult.projectBrief.budget?.trim() || "To be confirmed",
        acceptanceCriteria: aiResult.projectBrief.acceptanceCriteria,
        pendingDecisions: aiResult.projectBrief.pendingDecisions,
      },
      assumptionFirewall: {
        notice:
          "BriefReady strictly separates stated client facts from industry assumptions. Items below were deliberately excluded from confirmed requirements until approved by the client.",
        blockedAssumptions: aiResult.blockedAssumptions,
      },
      metadata: {
        mode: "live_ai",
        modelLabel: `Live AI Analysis (${GEMINI_MODEL})`,
        verifiedEvidenceCount: confirmedCheck.verifiedCount + unclearCheck.verifiedCount,
        unverifiedEvidenceCount:
          confirmedCheck.unverifiedCount + unclearCheck.unverifiedCount,
        generatedAt: now,
      },
    };

    return NextResponse.json({ analysis: record }, { status: 200 });
  } catch (error) {
    if (error instanceof AnalysisServiceError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          demoAvailable: error.code === "API_KEY_MISSING",
        },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: "An unexpected error occurred while analyzing requirements.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
