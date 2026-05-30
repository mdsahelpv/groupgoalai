import { prisma } from "../config/database";
import { AppError } from "../middleware/error-handler";
import { logger } from "../utils/logger";


interface CreateGoalInput {
  group_id: string;
  title: string;
  description?: string;
  deadline?: string;
  priority: string;
  goal_type: string;
  creatorId: string;
  decompose: boolean;
}

export async function createGoal(input: CreateGoalInput) {
  const group = await prisma.group.findUnique({ where: { id: input.group_id } });
  if (!group) throw new AppError(404, "NOT_FOUND", "Group not found");

  const goal = await prisma.goal.create({
    data: {
      groupId: input.group_id,
      creatorId: input.creatorId,
      title: input.title,
      description: input.description,
      deadline: input.deadline ? new Date(input.deadline) : null,
      priority: input.priority,
      goalType: input.goal_type,
    },
  });

  await prisma.group.update({
    where: { id: input.group_id },
    data: { goalCount: { increment: 1 }, lastActiveAt: new Date() },
  });

  let tasks: any[] = [];

  if (input.decompose) {
    try {
      tasks = await decomposeGoal(input.title, input.description, input.goal_type);
      await prisma.task.createMany({
        data: tasks.map((t, i) => ({
          goalId: goal.id,
          title: t.title,
          description: t.description,
          priority: t.priority || "medium",
          sortOrder: i,
          dependsOn: [],
        })),
      });
    } catch (err) {
      logger.warn({ err, goalId: goal.id }, "Goal decomposition failed — creating empty goal");
    }
  }

    const createdTasks = await prisma.task.findMany({
    where: { goalId: goal.id },
    orderBy: { sortOrder: "asc" },
  });

  return {
    id: goal.id,
    title: goal.title,
    status: goal.status,
    progress: 0,
    tasks: createdTasks.map((t) => ({
      title: t.title,
      assignee_id: t.assigneeId,
      status: t.status,
      priority: t.priority,
    })),
  };
}

export async function decomposeGoal(
  title: string,
  description?: string,
  goalType?: string
): Promise<any[]> {
  const { llmRouter } = await import("../llm/router");
  const { buildDecomposePrompt } = await import("../llm/prompts");

  const prompt = buildDecomposePrompt(title, description || "", goalType || "custom");
  const result = await llmRouter("decompose", prompt);

  if (!result?.tasks?.length) {
    return getDefaultTasks(title, goalType);
  }

  return result.tasks.map((t: any) => ({
    title: t.title,
    description: t.description || "",
    estimated_days: t.estimated_days || 1,
    priority: t.priority || "medium",
    depends_on: t.depends_on || [],
    assignee_role: t.assignee_role || null,
    can_automate: t.can_automate || false,
    integration_type: t.integration_type || null,
  }));
}

function getDefaultTasks(title: string, goalType?: string): any[] {
  const defaults: Record<string, string[]> = {
    travel: ["Book flights", "Reserve accommodation", "Plan itinerary", "Book restaurants", "Arrange transport"],
    project: ["Define scope", "Assign tasks", "Set milestones", "Execute", "Review and deliver"],
    fitness: ["Set baseline", "Create workout plan", "Week 1-4", "Week 5-8", "Final assessment"],
    finance: ["Assess current state", "Set budget", "Start saving", "Track progress", "Review"],
    event: ["Pick date", "Book venue", "Send invites", "Confirm vendors", "Execute"],
    custom: ["Task 1", "Task 2", "Task 3"],
  };

  return (defaults[goalType || "custom"] || defaults.custom).map((t) => ({
    title: t,
    description: "",
    estimated_days: 2,
    priority: "medium",
    depends_on: [],
  }));
}

export async function completeGoal(goalId: string, userId: string) {
  const goal = await prisma.goal.findUnique({
    where: { id: goalId },
    include: { tasks: true },
  });

  if (!goal) throw new AppError(404, "NOT_FOUND", "Goal not found");

  const pendingTasks = goal.tasks.filter((t) => t.status !== "done" && t.status !== "skipped");
  if (pendingTasks.length > 0) {
    throw new AppError(422, "UNPROCESSABLE", `Cannot complete: ${pendingTasks.length} task(s) not done`);
  }

  const updated = await prisma.goal.update({
    where: { id: goalId },
    data: { status: "completed", completedAt: new Date(), progress: 1.0 },
  });

  const total = goal.tasks.length;
  const onTime = goal.tasks.filter(
    (t) => t.completedAt && (!goal.deadline || t.completedAt <= goal.deadline)
  ).length;

  return {
    status: "completed",
    completed_at: updated.completedAt,
    celebration: {
      type: "confetti",
      message: `"${goal.title}" completed! 🎉`,
      stats: {
        total_tasks: total,
        completed_on_time: onTime,
        total_cost_saved: 0,
        total_nudges_sent: 0,
      },
    },
  };
}
