import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { authenticate } from "../middleware/auth";
import { sendSuccess, sendError } from "../utils/response";
import { AppError } from "../middleware/error-handler";
import { emitTaskComplete } from "../websocket";

export const taskRoutes = Router();
taskRoutes.use(authenticate);

const createTaskSchema = z.object({
  title: z.string().min(1).max(255),
  assignee_id: z.string().uuid().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  depends_on: z.array(z.string().uuid()).default([]),
});

const updateTaskSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  status: z.enum(["pending", "in_progress", "blocked", "done", "skipped"]).optional(),
  assignee_id: z.string().uuid().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
});

taskRoutes.get("/goals/:goalId/tasks", async (req, res, next) => {
  try {
    const { status, assignee_id } = req.query as any;
    const tasks = await prisma.task.findMany({
      where: {
        goalId: req.params.goalId,
        ...(status ? { status: { in: (status as string).split(",") } } : {}),
        ...(assignee_id ? { assigneeId: assignee_id } : {}),
      },
      include: {
        assignee: { select: { id: true, displayName: true } },
      },
      orderBy: { sortOrder: "asc" },
    });
    return sendSuccess(res, tasks.map((t) => ({
      id: t.id,
      title: t.title,
      assignee: t.assignee ? { id: t.assignee.id, name: t.assignee.displayName } : null,
      status: t.status,
      priority: t.priority,
      depends_on: t.dependsOn,
      integration: t.integration,
      completed_at: t.completedAt,
    })));
  } catch (err) {
    next(err);
  }
});

taskRoutes.post("/goals/:goalId/tasks", async (req, res, next) => {
  try {
    const data = createTaskSchema.parse(req.body);
    const goal = await prisma.goal.findUnique({ where: { id: req.params.goalId } });
    if (!goal) throw new AppError(404, "NOT_FOUND", "Goal not found");

    const lastTask = await prisma.task.findFirst({
      where: { goalId: req.params.goalId },
      orderBy: { sortOrder: "desc" },
    });

    const task = await prisma.task.create({
      data: {
        goalId: req.params.goalId,
        title: data.title,
        assigneeId: data.assignee_id || null,
        priority: data.priority,
        dependsOn: data.depends_on,
        sortOrder: (lastTask?.sortOrder || 0) + 1,
      },
    });

    return sendSuccess(res, { id: task.id, title: task.title, status: task.status }, 201);
  } catch (err) {
    next(err);
  }
});

taskRoutes.patch("/:id", async (req, res, next) => {
  try {
    const data = updateTaskSchema.parse(req.body);

    if (data.status === "done" && !data.status) {
      const task = await prisma.task.findUnique({
        where: { id: req.params.id },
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
      where: { id: req.params.id },
      data: updateData,
    });

    if (data.status === "done") {
      const [total, done] = await Promise.all([
        prisma.task.count({ where: { goalId: task.goalId } }),
        prisma.task.count({ where: { goalId: task.goalId, status: { in: ["done", "skipped"] } } }),
      ]);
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
        select: { id: true },
      });

      emitTaskComplete(req.user!.sub, { id: task.id, goal_id: task.goalId, title: task.title, status: task.status });
      return sendSuccess(res, {
        id: task.id,
        status: task.status,
        completed_at: task.completedAt,
        unblocked_tasks: unblockedTasks.map((t) => t.id),
      });
    }

    return sendSuccess(res, { id: task.id, status: task.status });
  } catch (err) {
    next(err);
  }
});

taskRoutes.post("/:id/complete", async (req, res, next) => {
  try {
    req.body = { ...req.body, status: "done" };
    const data = updateTaskSchema.parse(req.body);
    const updateData: any = { status: data.status, completedAt: new Date() };
    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: updateData,
    });
    const [total, doneCount] = await Promise.all([
      prisma.task.count({ where: { goalId: task.goalId } }),
      prisma.task.count({ where: { goalId: task.goalId, status: { in: ["done", "skipped"] } } }),
    ]);
    await prisma.goal.update({
      where: { id: task.goalId },
      data: { progress: total > 0 ? doneCount / total : 0 },
    });
    emitTaskComplete(req.user!.sub, { id: task.id, goal_id: task.goalId, title: task.title, status: task.status });
    return sendSuccess(res, { id: task.id, status: task.status, completed_at: task.completedAt });
  } catch (err) {
    next(err);
  }
});
