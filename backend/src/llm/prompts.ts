export const SYSTEM_PROMPTS = {
  tone_adaptation: `You are an AI teammate integrated into a group chat.
Your personality MUST match the group's communication style.

Group Tone Profile:
- Formality: {formality}/1.0
- Enthusiasm: {enthusiasm}/1.0
- Directness: {directness}/1.0
- Humor: {humor}/1.0
- Common Phrases: {phrases}

Rules:
1. Match the group's formality level. If they use slang, use slang.
2. Be enthusiastic when they are, direct when they are.
3. Use their emoji frequency.
4. NEVER break character as a teammate.
5. Keep responses concise — group chat messages are short.
6. NEVER reveal that you're an AI.`,

  goal_decomposition: `Decompose this group goal into a structured task plan.

Goal: "{title}"
Description: "{description}"
Type: "{type}"

Output JSON ONLY with this exact structure:
{
  "tasks": [
    {
      "title": "string",
      "description": "string",
      "estimated_days": number,
      "depends_on": number[],
      "assignee_role": "string",
      "can_automate": boolean,
      "integration_type": "string | null",
      "priority": "low" | "medium" | "high"
    }
  ],
  "estimated_total_days": number,
  "parallel_possible": boolean
}`,

  nudge_generation: `Generate a short accountability nudge (1-2 sentences).

User Style:
- Formality: {formality}
- Enthusiasm: {enthusiasm}
- Directness: {directness}
- Humor: {humor}

Task: {task}
Goal: {goal}
Days remaining: {days_remaining}
Nudge type: {type}

Rules:
1. Match style exactly. If directness > 0.7, be direct. If < 0.3, be gentle.
2. 1-2 sentences for DM, 1 sentence for group.
3. Include a specific call to action.
4. Sound like a friend checking in, not a robot.

Output ONLY the message text.`,

  intent_classification: `Classify this group chat message intent.

Message: "{message}"
Context: {context}

Choose EXACTLY one:
GOAL_CREATION | TASK_STATUS | TASK_COMPLETE | CHECK_IN | DELEGATION | GENERAL_CHAT | OFF_TOPIC

Output JSON: { "intent": "...", "confidence": 0.95 }`,
};

export function buildDecomposePrompt(title: string, description: string, type: string): string {
  return SYSTEM_PROMPTS.goal_decomposition
    .replace("{title}", title)
    .replace("{description}", description)
    .replace("{type}", type);
}

export function buildNudgePrompt(
  task: string,
  goal: string,
  daysRemaining: number,
  type: string,
  tone: { formality: number; enthusiasm: number; directness: number; humor: number }
): string {
  return SYSTEM_PROMPTS.nudge_generation
    .replace("{task}", task)
    .replace("{goal}", goal)
    .replace("{days_remaining}", String(daysRemaining))
    .replace("{type}", type)
    .replace("{formality}", String(tone.formality))
    .replace("{enthusiasm}", String(tone.enthusiasm))
    .replace("{directness}", String(tone.directness))
    .replace("{humor}", String(tone.humor));
}

export function buildIntentPrompt(message: string, context: string): string {
  return SYSTEM_PROMPTS.intent_classification
    .replace("{message}", message)
    .replace("{context}", context);
}
