import type {
  CompletenessAssessment,
  CoverageCategory,
  RequirementStatus,
  VagueTerm,
  VerifiedRequirement,
} from "@/types/analysis";

interface MatchResult {
  verified: boolean;
  exactQuote: string;
}

/**
 * Verifies that an AI-supplied quote appears verbatim in the original client request.
 * Uses strict case-sensitive match first, then normalized whitespace/curly-quote match
 * that still returns the exact slice from the original source string.
 */
export function verifyEvidenceQuote(
  sourceText: string,
  candidateQuote?: string
): MatchResult {
  const cleanedCandidate = (candidateQuote ?? "").trim().replace(/^["“”'`]+|["“”'`]+$/g, "").trim();
  if (!cleanedCandidate || !sourceText.trim()) {
    return { verified: false, exactQuote: "" };
  }

  // 1. Exact substring match
  const exactIndex = sourceText.indexOf(cleanedCandidate);
  if (exactIndex !== -1) {
    return {
      verified: true,
      exactQuote: sourceText.slice(exactIndex, exactIndex + cleanedCandidate.length),
    };
  }

  // 2. Case-insensitive exact match (preserves original casing from source)
  const lowerSource = sourceText.toLowerCase();
  const lowerCandidate = cleanedCandidate.toLowerCase();
  const ciIndex = lowerSource.indexOf(lowerCandidate);
  if (ciIndex !== -1) {
    return {
      verified: true,
      exactQuote: sourceText.slice(ciIndex, ciIndex + cleanedCandidate.length),
    };
  }

  // 3. Collapsed-whitespace + normalized punctuation match, returning exact source slice
  const indexMap: number[] = [];
  let normalizedSource = "";
  let prevWasSpace = false;

  for (let i = 0; i < sourceText.length; i++) {
    let ch = sourceText[i];
    if (ch === "“" || ch === "”") ch = '"';
    if (ch === "’" || ch === "‘") ch = "'";
    if (ch === "—" || ch === "–") ch = "-";
    const isSpace = /\s/.test(ch);
    if (isSpace) {
      if (!prevWasSpace && normalizedSource.length > 0) {
        normalizedSource += " ";
        indexMap.push(i);
      }
      prevWasSpace = true;
    } else {
      normalizedSource += ch.toLowerCase();
      indexMap.push(i);
      prevWasSpace = false;
    }
  }

  const normalizedCandidate = cleanedCandidate
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

  const normIndex = normalizedSource.indexOf(normalizedCandidate);
  if (normIndex !== -1) {
    const startIdx = indexMap[normIndex];
    const endMapPos = normIndex + normalizedCandidate.length - 1;
    const endIdx = (indexMap[endMapPos] ?? startIdx) + 1;
    return {
      verified: true,
      exactQuote: sourceText.slice(startIdx, endIdx).trim(),
    };
  }

  return { verified: false, exactQuote: cleanedCandidate };
}

export function verifyRequirementList(
  sourceText: string,
  items: Array<{
    id: string;
    title: string;
    description: string;
    category: string;
    evidence?: string;
    reason?: string;
  }>,
  status: "confirmed" | "unclear"
): { items: VerifiedRequirement[]; verifiedCount: number; unverifiedCount: number } {
  let verifiedCount = 0;
  let unverifiedCount = 0;

  const verifiedItems: VerifiedRequirement[] = items.map((item, idx) => {
    const match = verifyEvidenceQuote(sourceText, item.evidence);
    if (match.verified) {
      verifiedCount += 1;
      return {
        id: item.id || `${status}-${idx + 1}`,
        title: item.title.trim(),
        description: item.description.trim(),
        category: item.category.trim(),
        status,
        evidence: match.exactQuote,
        evidenceVerified: true,
        reason: item.reason?.trim() || undefined,
      };
    }

    unverifiedCount += 1;
    return {
      id: item.id || `${status}-${idx + 1}`,
      title: item.title.trim(),
      description: item.description.trim(),
      category: item.category.trim(),
      // Assumption Firewall safeguard: downgrade unverified "confirmed" items to "unclear" for review
      status: status === "confirmed" ? "unclear" : status,
      evidence: match.exactQuote || undefined,
      evidenceVerified: false,
      verificationNote:
        "Quoted text could not be verified verbatim in the original message. Review carefully before treating this as confirmed.",
      reason:
        item.reason?.trim() ||
        "Flagged for manual review because the quoted evidence did not match the source message exactly.",
    };
  });

  return { items: verifiedItems, verifiedCount, unverifiedCount };
}

export function verifyVagueTerms(
  sourceText: string,
  terms: Array<{
    term: string;
    evidence: string;
    whyUnclear: string;
    suggestedClarification: string;
  }>
): VagueTerm[] {
  return terms.map((item) => {
    const match = verifyEvidenceQuote(sourceText, item.evidence);
    return {
      term: item.term.trim(),
      evidence: match.verified ? match.exactQuote : item.evidence.trim(),
      evidenceVerified: match.verified,
      whyUnclear: item.whyUnclear.trim(),
      suggestedClarification: item.suggestedClarification.trim(),
    };
  });
}

const ESSENTIAL_CATEGORIES: Array<{ label: string; keywords: string[] }> = [
  { label: "Core Features", keywords: ["feature", "functional", "catalog", "product", "workflow", "module", "core"] },
  { label: "Design & UX", keywords: ["design", "ui", "ux", "visual", "brand", "style", "layout", "responsive", "theme"] },
  { label: "Authentication & Roles", keywords: ["auth", "login", "account", "user", "role", "permission", "admin", "access"] },
  { label: "Integrations & Payments", keywords: ["payment", "gateway", "api", "integration", "checkout", "stripe", "razorpay", "third-party", "webhook"] },
  { label: "Timeline & Milestones", keywords: ["timeline", "deadline", "schedule", "launch", "delivery", "date", "milestone"] },
  { label: "Budget & Commercials", keywords: ["budget", "cost", "pricing", "investment", "commercial", "rate"] },
  { label: "Hosting & Security", keywords: ["hosting", "deploy", "cloud", "security", "compliance", "privacy", "ssl", "performance", "scalability"] },
  { label: "Acceptance Criteria", keywords: ["acceptance", "success", "metric", "kpi", "testing", "criteria", "sign-off", "deliverable"] },
];

/**
 * Calculates honest coverage across essential requirement categories.
 * Clearly distinguishes category coverage from AI confidence.
 */
export function computeCoverageAssessment(
  confirmed: VerifiedRequirement[],
  unclear: VerifiedRequirement[],
  missing: VerifiedRequirement[]
): CompletenessAssessment {
  const categories: CoverageCategory[] = ESSENTIAL_CATEGORIES.map((def) => {
    const matches = (req: VerifiedRequirement) => {
      const hay = `${req.category} ${req.title} ${req.description}`.toLowerCase();
      return def.keywords.some((kw) => hay.includes(kw));
    };

    const hasConfirmed = confirmed.some(matches);
    const hasUnclear = unclear.some(matches);
    const hasMissing = missing.some(matches);

    let status: RequirementStatus = "missing";
    let covered = false;
    let note = "Not yet specified in the client message.";

    if (hasConfirmed && !hasUnclear && !hasMissing) {
      status = "confirmed";
      covered = true;
      note = "Explicitly mentioned with verified evidence.";
    } else if (hasConfirmed && (hasUnclear || hasMissing)) {
      status = "unclear";
      covered = true;
      note = "Partially specified; additional details still need confirmation.";
    } else if (hasUnclear) {
      status = "unclear";
      covered = false;
      note = "Mentioned ambiguously and needs clarification.";
    }

    return {
      category: def.label,
      covered,
      status,
      note,
    };
  });

  const coveredCount = categories.filter((c) => c.covered).length;
  const totalCategories = categories.length;
  const coveragePercent = Math.round((coveredCount / totalCategories) * 100);

  let summary = "";
  if (coveragePercent < 35) {
    summary = `Only ${coveredCount} of ${totalCategories} essential project categories are clearly covered. Clarify P0 questions before quoting or starting development.`;
  } else if (coveragePercent < 70) {
    summary = `${coveredCount} of ${totalCategories} essential project categories have confirmed detail. Resolve remaining ambiguities to prevent scope creep.`;
  } else {
    summary = `${coveredCount} of ${totalCategories} essential project categories are documented with evidence. Review open P1/P2 items before final sign-off.`;
  }

  return {
    coveragePercent,
    coveredCount,
    totalCategories,
    summary,
    categories,
  };
}
