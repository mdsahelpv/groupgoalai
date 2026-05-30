import { logger } from "../utils/logger";

type SentimentLabel = "positive" | "neutral" | "negative" | "frustrated" | "excited";

interface SentimentResult {
  label: SentimentLabel;
  score: number;
  emotion_scores: {
    joy: number;
    sadness: number;
    anger: number;
    surprise: number;
    fear: number;
  };
}

const POSITIVE_WORDS = new Set([
  "great", "awesome", "amazing", "fantastic", "love", "perfect", "wonderful",
  "excellent", "good", "nice", "happy", "glad", "thanks", "thank", "appreciate",
  "brilliant", "super", "cool", "yeah", "yes", "done", "finished", "complete",
]);

const NEGATIVE_WORDS = new Set([
  "bad", "terrible", "awful", "hate", "worst", "horrible", "sucks", "terrible",
  "frustrating", "annoyed", "angry", "mad", "upset", "disappointed", "tired",
  "stuck", "blocked", "problem", "issue", "failing", "failed", "wrong",
]);

const FRUSTRATION_PATTERNS = [
  /!{2,}/, /\b(?:ugh|damn|seriously|again|still not|no progress)\b/i,
  /\b(?:frustrat(?:ed|ing)|annoy(?:ed|ing)|irritat(?:ed|ing))\b/i,
];

const EXCITEMENT_PATTERNS = [
  /!{2,}/, /\b(?:woohoo|yay|omg|finally|awesome|amazing|let's go)\b/i,
  /🎉|🔥|💪|✅/,
];

export function analyzeSentiment(text: string): SentimentResult {
  const words = text.toLowerCase().split(/\s+/);
  let positiveCount = 0;
  let negativeCount = 0;

  for (const word of words) {
    const clean = word.replace(/[^a-z]/g, "");
    if (POSITIVE_WORDS.has(clean)) positiveCount++;
    if (NEGATIVE_WORDS.has(clean)) negativeCount++;
  }

  const isFrustrated = FRUSTRATION_PATTERNS.some((p) => p.test(text));
  const hasExclamationMarks = /!{3,}/.test(text);
  const hasExcitedWords = /\b(?:woohoo|yay|omg|finally|awesome|amazing|let's go)\b/i.test(text) || /🎉|🔥|💪|✅/.test(text);
  const isExcited = hasExcitedWords || (hasExclamationMarks && positiveCount > negativeCount && positiveCount >= 1);
  const total = words.length || 1;

  const joy = Math.min(1, positiveCount / Math.max(1, positiveCount + negativeCount));
  const anger = isFrustrated ? Math.min(1, negativeCount / total * 2) : 0;
  const sadness = !isFrustrated && negativeCount > positiveCount ? negativeCount / total : 0;
  const surprise = text.includes("!") && text.includes("?") ? 0.6 : 0;
  const fear = 0;

  let label: SentimentLabel = "neutral";
  let score = 0.5;

  if (isFrustrated) {
    label = "frustrated";
    score = 0.2 - Math.min(0.2, negativeCount * 0.05);
  } else if (isExcited || (positiveCount > negativeCount && positiveCount >= 2)) {
    label = "excited";
    score = 0.8 + Math.min(0.2, positiveCount * 0.05);
  } else if (positiveCount > negativeCount) {
    label = "positive";
    score = 0.6 + positiveCount * 0.05;
  } else if (negativeCount > positiveCount) {
    label = "negative";
    score = 0.3 - negativeCount * 0.05;
  }

  score = Math.max(0, Math.min(1, score));

  logger.debug({ label, score, text: text.slice(0, 50) }, "Sentiment analyzed");

  return {
    label,
    score,
    emotion_scores: {
      joy,
      sadness,
      anger,
      surprise,
      fear,
    },
  };
}
