import { llmRouter } from "../llm/router";
import { buildIntentPrompt } from "../llm/prompts";
import { logger } from "../utils/logger";

export type Intent =
  | "GOAL_CREATION"
  | "TASK_STATUS"
  | "TASK_COMPLETE"
  | "CHECK_IN"
  | "DELEGATION"
  | "GENERAL_CHAT"
  | "OFF_TOPIC";

const KEYWORD_MAP: Array<{ keywords: string[]; intent: Intent }> = [
  { keywords: ["create goal", "new goal", "set a goal", "start a new", "we should"], intent: "GOAL_CREATION" },
  { keywords: ["how is", "status", "progress", "update", "where are we"], intent: "TASK_STATUS" },
  { keywords: ["done", "finished", "completed", "wrapped up", "submitted"], intent: "TASK_COMPLETE" },
  { keywords: ["check", "how are", "any update", "what's the status", "following up"], intent: "CHECK_IN" },
  { keywords: ["assign", "you handle", "can you take", "delegate", "hand over"], intent: "DELEGATION" },
];

export function classifyIntentKeyword(message: string): Intent | null {
  const lower = message.toLowerCase();
  for (const { keywords, intent } of KEYWORD_MAP) {
    if (keywords.some((k) => lower.includes(k))) {
      return intent;
    }
  }
  return null;
}

export async function classifyIntent(
  message: string,
  context: string = ""
): Promise<{ intent: Intent; confidence: number }> {
  const keywordIntent = classifyIntentKeyword(message);
  if (keywordIntent && keywordIntent !== "GENERAL_CHAT") {
    return { intent: keywordIntent, confidence: 0.8 };
  }

  try {
    const prompt = buildIntentPrompt(message, context);
    const result = await llmRouter("intent", prompt);

    if (result?.intent && ["GOAL_CREATION", "TASK_STATUS", "TASK_COMPLETE", "CHECK_IN", "DELEGATION", "GENERAL_CHAT", "OFF_TOPIC"].includes(result.intent)) {
      return {
        intent: result.intent as Intent,
        confidence: result.confidence || 0.7,
      };
    }
  } catch (err) {
    logger.error({ err, message }, "Intent classification via LLM failed");
  }

  return { intent: "GENERAL_CHAT", confidence: 0.5 };
}
