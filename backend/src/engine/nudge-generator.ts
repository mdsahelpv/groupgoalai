import { llmRouter } from "../llm/router";
import { buildNudgePrompt } from "../llm/prompts";
import { logger } from "../utils/logger";

export type NudgeStyle = "check_in" | "deadline_warning" | "milestone" | "encouragement";

interface ToneInput {
  formality: number;
  enthusiasm: number;
  directness: number;
  humor: number;
}

interface NudgeInput {
  task: string;
  goal: string;
  daysRemaining: number;
  nudgeType: NudgeStyle;
  tone?: ToneInput;
}

const FALLBACK_NUDGES: Record<NudgeStyle, string[]> = {
  check_in: [
    "Hey! Just checking in — how's '{task}' coming along for '{goal}'?",
    "Quick check on '{task}' for '{goal}' — need any help?",
    "How're things going with '{task}'? Let me know if you need support!",
  ],
  deadline_warning: [
    "⏰ Heads up! '{task}' for '{goal}' is due soon. Let's push through!",
    "Friendly reminder: '{task}' deadline is approaching. Need to adjust anything?",
    "Almost there! '{task}' for '{goal}' is due {days} — let me know how it's going.",
  ],
  milestone: [
    "🎉 Great progress on '{goal}'! '{task}' is a big step forward.",
    "Nice work completing '{task}' — '{goal}' is really coming together!",
    "You crushed '{task}'! Keep the momentum going on '{goal}'.",
  ],
  encouragement: [
    "You've got this! '{task}' might be tough but you're making great progress on '{goal}'.",
    "Small steps add up. Keep going on '{task}' for '{goal}'!",
    "Don't give up on '{task}' — '{goal}' is going to be amazing when it's done!",
  ],
};

export async function generateNudge(input: NudgeInput): Promise<string> {
  const tone = input.tone || { formality: 0.5, enthusiasm: 0.5, directness: 0.5, humor: 0.5 };

  try {
    const prompt = buildNudgePrompt(
      input.task,
      input.goal,
      input.daysRemaining,
      input.nudgeType,
      tone
    );

    const result = await llmRouter("nudge", prompt);
    const content = typeof result === "object" ? result.content : result;

    if (content && content.length > 10) {
      return content;
    }
  } catch (err) {
    logger.error({ err, ...input }, "Nudge generation via LLM failed");
  }

  const fallbacks = FALLBACK_NUDGES[input.nudgeType] || FALLBACK_NUDGES.check_in;
  const template = fallbacks[Math.floor(Math.random() * fallbacks.length)];
  return template
    .replace("{task}", input.task)
    .replace("{goal}", input.goal)
    .replace("{days}", String(input.daysRemaining));
}
