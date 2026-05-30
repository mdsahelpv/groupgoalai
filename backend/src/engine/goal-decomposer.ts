import { llmRouter } from "../llm/router";
import { buildDecomposePrompt } from "../llm/prompts";
import { logger } from "../utils/logger";

export interface DecomposedTask {
  title: string;
  description: string;
  estimated_days: number;
  depends_on: number[];
  assignee_role: string | null;
  can_automate: boolean;
  integration_type: string | null;
  priority: "low" | "medium" | "high";
}

export interface DecomposedGoal {
  tasks: DecomposedTask[];
  estimated_total_days: number;
  parallel_possible: boolean;
}

const DEFAULT_TASKS: Record<string, string[]> = {
  travel: ["Book flights", "Reserve accommodation", "Plan itinerary", "Book restaurants", "Arrange transport"],
  project: ["Define scope", "Assign tasks", "Set milestones", "Execute", "Review and deliver"],
  fitness: ["Set baseline", "Create workout plan", "Week 1-4", "Week 5-8", "Final assessment"],
  finance: ["Assess current state", "Set budget", "Start saving", "Track progress", "Review"],
  event: ["Pick date", "Book venue", "Send invites", "Confirm vendors", "Execute"],
  custom: ["Task 1", "Task 2", "Task 3"],
};

export async function decomposeGoal(
  title: string,
  description: string = "",
  goalType: string = "custom"
): Promise<DecomposedGoal> {
  try {
    const prompt = buildDecomposePrompt(title, description, goalType);
    const result = await llmRouter("decompose", prompt);

    if (result?.tasks?.length) {
      return {
        tasks: result.tasks.map((t: any) => ({
          title: t.title,
          description: t.description || "",
          estimated_days: t.estimated_days || 1,
          depends_on: t.depends_on || [],
          assignee_role: t.assignee_role || null,
          can_automate: t.can_automate || false,
          integration_type: t.integration_type || null,
          priority: t.priority || "medium",
        })),
        estimated_total_days: result.estimated_total_days || 14,
        parallel_possible: result.parallel_possible ?? true,
      };
    }

    logger.warn({ title, goalType }, "LLM returned no tasks — falling back to defaults");
  } catch (err) {
    logger.error({ err, title, goalType }, "Goal decomposition failed — falling back to defaults");
  }

  return getDefaultDecomposition(title, goalType);
}

function getDefaultDecomposition(title: string, goalType: string): DecomposedGoal {
  const tasks = (DEFAULT_TASKS[goalType] || DEFAULT_TASKS.custom).map((t, i) => ({
    title: t,
    description: "",
    estimated_days: 2,
    depends_on: i > 0 ? [i - 1] : [],
    assignee_role: null,
    can_automate: false,
    integration_type: null,
    priority: "medium" as const,
  }));

  return {
    tasks,
    estimated_total_days: tasks.length * 2,
    parallel_possible: false,
  };
}
