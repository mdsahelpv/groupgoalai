import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { sendSuccess } from "../utils/response";
import * as taskService from "../services/task.service";

const createTaskSchema = z.object({
  title: z.string().min(1).max(255),
  assignee_id: z.string().uuid().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  depends_on: z.array(z.string().uuid()).default([]),
});

export async function listTasks(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, assignee_id } = req.query as Record<string, string | undefined>;
    const tasks = await prisma.task.findMany({
      where: {
        goalId: req.params.goalId as string,
        ...(status ? { status: { in: (status as string).split(",") as any } } : {}),
        ...(assignee_id ? { assigneeId: assignee_id } : {}),
      },
      include: { assignee: { select: { id: true, displayName: true } } },
      orderBy: { sortOrder: "asc" },
    });
    return sendSuccess(res, tasks.map((t: any) => ({ id: t.id, title: t.title, assignee: t.assignee ? { id: t.assignee.id, name: t.assignee.displayName } : null, status: t.status, priority: t.priority, depends_on: t.dependsOn, integration: t.integration, completed_at: t.completedAt })));
  } catch (err) { next(err); }
}

export async function createTask(req: Request, res: Response, next: NextFunction) {
  try {
    const data = createTaskSchema.parse(req.body);
    const task = await taskService.createTask({ ...data, goalId: req.params.goalId as string });
    return sendSuccess(res, task, 201);
  } catch (err) { next(err); }
}

export async function updateTask(req: Request, res: Response, next: NextFunction) {
  try {
    const data = z.object({
      title: z.string().min(1).max(255).optional(),
      status: z.enum(["pending", "in_progress", "blocked", "done", "skipped"]).optional(),
      assignee_id: z.string().uuid().nullable().optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
    }).parse(req.body);
    const result = await taskService.updateTask(req.params.id as string, data, req.user!.sub);
    return sendSuccess(res, result);
  } catch (err) { next(err); }
}

export async function completeTask(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await taskService.completeTask(req.params.id as string, req.user!.sub);
    return sendSuccess(res, result);
  } catch (err) { next(err); }
}
