import { logger } from "../utils/logger";

interface ScoredResult {
  content: string;
  confidence: number;
  needsEscalation: boolean;
  reason?: string;
}

const LOW_CONFIDENCE_PATTERNS = [
  /\b(?:I'?(?:m| am) not sure|I don'?t know|maybe|perhaps|I think|not certain|could be|might be)\b/i,
  /\b(?:unclear|ambiguous|confus(?:ed|ing)|unable to determine)\b/i,
  /\b(?:as an AI|language model|I don'?t have access)\b/i,
  /^\?{2,}$/,
  /^[.!]{3,}$/,
];

const HALLUCINATION_PATTERNS = [
  /\b(?:according to my database|based on my training)\b/i,
  /\b(?:I can'?t actually|I cannot actually)\b/i,
  /\b(?:fictional|hypothetical|theoretical)\s+(?:scenario|example)\b/i,
];

export function scoreConfidence(
  content: string,
  model: string,
  latencyMs: number,
  tokenCount: number
): ScoredResult {
  let score = 1.0;
  const reasons: string[] = [];

  if (!content || content.trim().length === 0) {
    return { content, confidence: 0, needsEscalation: true, reason: "Empty response" };
  }

  for (const pattern of LOW_CONFIDENCE_PATTERNS) {
    if (pattern.test(content)) {
      score -= 0.25;
      reasons.push("Low-confidence language detected");
      break;
    }
  }

  for (const pattern of HALLUCINATION_PATTERNS) {
    if (pattern.test(content)) {
      score -= 0.35;
      reasons.push("Hallucination pattern detected");
      break;
    }
  }

  if (content.length < 10) {
    score -= 0.15;
    reasons.push("Response too short");
  }

  if (latencyMs < 100) {
    score -= 0.1;
    reasons.push("Suspiciously fast response");
  }

  if (tokenCount > 500) {
    score -= 0.1;
    reasons.push("Unusually long response");
  }

  if (model === "gpt-4o-mini" && score < 0.7) {
    score -= 0.1;
    reasons.push("Low confidence on cheaper model");
  }

  score = Math.max(0, Math.min(1, score));
  const needsEscalation = score < 0.7;

  if (needsEscalation) {
    logger.warn({ score, reasons: reasons.join("; "), contentPreview: content.slice(0, 100) }, "Low confidence — escalation recommended");
  }

  return {
    content,
    confidence: Math.round(score * 100) / 100,
    needsEscalation,
    reason: reasons.length > 0 ? reasons.join("; ") : undefined,
  };
}

export function shouldAcceptResponse(confidence: number, threshold = 0.7): boolean {
  return confidence >= threshold;
}
