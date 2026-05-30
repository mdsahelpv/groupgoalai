import { prisma } from "../config/database";
import { AppError } from "../middleware/error-handler";
import { emitTaskComplete } from "../websocket";

interface CreateTaskInput {
  goalId: string;
  title: string;
  assignee_id?: string;
  priority?: string;
  depends_on?: string[];
}

export async function createTask(input: CreateTaskInput) {
  const goal = await prisma.goal.findUnique({ where: { id: input.goalId } });
  if (!goal) throw new AppError(404, "NOT_FOUND", "Goal not found");

  const lastTask = await prisma.task.findFirst({
    where: { goalId: input.goalId },
    orderBy: { sortOrder: "desc" },
  });

  const task = await prisma.task.create({
    data: {
      goalId: input.goalId,
      title: input.title,
      assigneeId: input.assignee_id || null,
      priority: input.priority || "medium",
      dependsOn: input.depends_on || [],
      sortOrder: (lastTask?.sortOrder || 0) + 1,
    },
  });

  return { id: task.id, title: task.title, status: task.status };
}

export async function updateTask(taskId: string, data: Record<string, any>, userId: string) {
  if (data.status === "done") {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { goal: true },
    });

    if (task && task.dependsOn.length > 0) {
      const deps = await prisma.task.findMany({
        where: { id: { in: task.dependsOn } },
      });
      const incomplete = deps.filter((d) => d.status !== "done" && d.status !== "skipped");
      if (incomplete.length > 0) {
        throw new AppError(422, "UNPROCESSABLE",
          `Dependencies not met: ${incomplete.map((d) => d.title).join(", ")}`);
      }
    }
  }

  const updateData: any = {};
  if (data.title) updateData.title = data.title;
  if (data.status) updateData.status = data.status;
  if (data.assignee_id !== undefined) updateData.assigneeId = data.assignee_id;
  if (data.priority) updateData.priority = data.priority;
  if (data.status === "done") updateData.completedAt = new Date();

  const task = await prisma.task.update({
    where: { id: taskId },
    data: updateData,
  });

  if (data.status === "done") {
    const allTasks = await prisma.task.findMany({ where: { goalId: task.goalId } });
    const total = allTasks.length;
    const done = allTasks.filter((t) => t.status === "done" || t.status === "skipped").length;

    await prisma.goal.update({
      where: { id: task.goalId },
      data: { progress: total > 0 ? done / total : 0 },
    });

    const unblockedTasks = await prisma.task.findMany({
      where: {
        goalId: task.goalId,
        status: "blocked",
        dependsOn: { has: task.id },
      },
    });

    emitTaskComplete(userId, { id: task.id, goal_id: task.goalId, title: task.title, status: task.status });

    return {
      id: task.id,
      status: task.status,
      completed_at: task.completedAt,
      unblocked_tasks: unblockedTasks.map((t) => t.id),
    };
  }

  return { id: task.id, status: task.status };
}

export async function completeTask(taskId: string, userId: string) {
  const task = await prisma.task.update({
    where: { id: taskId },
    data: { status: "done", completedAt: new Date() },
  });

  const allTasks = await prisma.task.findMany({ where: { goalId: task.goalId } });
  const total = allTasks.length;
  const doneCount = allTasks.filter((t) => t.status === "done" || t.status === "skipped").length;

  await prisma.goal.update({
    where: { id: task.goalId },
    data: { progress: total > 0 ? doneCount / total : 0 },
  });

  emitTaskComplete(userId, { id: task.id, goal_id: task.goalId, title: task.title, status: task.status });

  return { id: task.id, status: task.status, completed_at: task.completedAt };
}
