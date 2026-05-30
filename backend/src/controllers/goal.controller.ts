import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { sendSuccess } from "../utils/response";
import { parsePagination, paginate } from "../utils/pagination";
import { AppError } from "../middleware/error-handler";
import * as goalService from "../services/goal.service";
import { emitGoalUpdate, emitMilestone } from "../websocket";

const createGoalSchema = z.object({
  group_id: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().max(2000).optional(),
  deadline: z.string().datetime().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  goal_type: z.enum(["travel", "project", "fitness", "finance", "event", "custom"]).default("custom"),
  decompose: z.boolean().default(true),
});

export async function listGoals(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, group_id, priority } = req.query as Record<string, string | undefined>;
    const pagination = parsePagination(req.query as any);
    const result = await paginate(async (cursorId, limit) => prisma.goal.findMany({
      where: {
        group: { members: { some: { userId: req.user!.sub } } },
        ...(status && status !== "all" ? { status } : {}),
        ...(group_id ? { groupId: group_id } : {}),
        ...(priority ? { priority } : {}),
        ...(cursorId ? { id: { lt: cursorId } } : {}),
      },
      include: {
        group: { select: { id: true, displayName: true } },
        tasks: { select: { id: true, status: true, assigneeId: true } },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    }), pagination);

    const goals = result.items.map((g: any) => {
      const total = g.tasks.length;
      const done = g.tasks.filter((t: any) => t.status === "done").length;
      const myTasks = g.tasks.filter((t: any) => t.assigneeId === req.user!.sub).length;
      return {
        id: g.id, group_id: g.groupId, group_name: g.group.displayName,
        title: g.title, description: g.description, deadline: g.deadline,
        priority: g.priority, status: g.status, progress: total > 0 ? done / total : 0,
        task_count: total, completed_task_count: done, my_task_count: myTasks,
        goal_type: g.goalType, created_at: g.createdAt,
      };
    });
    return sendSuccess(res, goals, 200, { cursor: result.cursor, has_more: result.hasMore });
  } catch (err) { next(err); }
}

export async function createGoal(req: Request, res: Response, next: NextFunction) {
  try {
    const data = createGoalSchema.parse(req.body);
    const goal = await goalService.createGoal({ ...data, creatorId: req.user!.sub });
    emitGoalUpdate(req.user!.sub, goal.id, { status: "created", title: goal.title });
    return sendSuccess(res, goal, 201);
  } catch (err) { next(err); }
}

export async function decomposeGoal(req: Request, res: Response, next: NextFunction) {
  try {
    const data = z.object({
      title: z.string().min(1),
      description: z.string().optional(),
      goal_type: z.enum(["travel", "project", "fitness", "finance", "event", "custom"]).default("custom"),
    }).parse(req.body);
    const tasks = await goalService.decomposeGoal(data.title, data.description, data.goal_type);
    return sendSuccess(res, { tasks });
  } catch (err) { next(err); }
}

export async function getGoal(req: Request, res: Response, next: NextFunction) {
  try {
    const goal = await prisma.goal.findUnique({
      where: { id: req.params.id as string },
      include: {
        group: { select: { id: true, displayName: true, platform: true } },
        tasks: { include: { assignee: { select: { id: true, displayName: true } } }, orderBy: { sortOrder: "asc" } },
        stateMachine: true,
        nudges: { orderBy: { sentAt: "desc" }, take: 10 },
      },
    });
    if (!goal) throw new AppError(404, "NOT_FOUND", "Goal not found");
    const total = goal.tasks.length;
    const done = goal.tasks.filter((t: any) => t.status === "done").length;
    const blocked = goal.tasks.filter((t: any) => t.status === "blocked").map((t: any) => t.title);

    return sendSuccess(res, {
      id: goal.id, group_id: goal.groupId, group_name: goal.group.displayName,
      title: goal.title, description: goal.description, deadline: goal.deadline,
      priority: goal.priority, goal_type: goal.goalType, status: goal.status,
      progress: total > 0 ? done / total : 0,
      state_machine: goal.stateMachine ? { id: goal.stateMachine.id, current_state: goal.stateMachine.currentState, transitions: goal.stateMachine.transitions } : null,
      tasks: goal.tasks.map((t: any) => ({ id: t.id, title: t.title, assignee: t.assignee ? { id: t.assignee.id, name: t.assignee.displayName } : null, status: t.status, depends_on: t.dependsOn, priority: t.priority, integration: t.integration, completed_at: t.completedAt })),
      blocked_by: blocked,
      nudges: goal.nudges.map((n: any) => ({ id: n.id, type: n.nudgeType, status: n.status, effectiveness: n.effectiveness, sent_at: n.sentAt })),
      created_at: goal.createdAt, completed_at: goal.completedAt,
    });
  } catch (err) { next(err); }
}

export async function updateGoal(req: Request, res: Response, next: NextFunction) {
  try {
    const data = z.object({
      title: z.string().min(1).max(255).optional(),
      description: z.string().max(2000).optional(),
      deadline: z.string().datetime().optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
    }).parse(req.body);
    const goal = await prisma.goal.update({
      where: { id: req.params.id as string },
      data: { ...(data.title ? { title: data.title } : {}), ...(data.description ? { description: data.description } : {}), ...(data.deadline ? { deadline: new Date(data.deadline) } : {}), ...(data.priority ? { priority: data.priority } : {}) },
    });
    emitGoalUpdate(req.user!.sub, goal.id, { status: goal.status });
    return sendSuccess(res, { id: goal.id, status: goal.status });
  } catch (err) { next(err); }
}

export async function completeGoal(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await goalService.completeGoal(req.params.id as string, req.user!.sub);
    emitGoalUpdate(req.user!.sub, req.params.id as string, { status: "completed" });
    emitMilestone(req.user!.sub, req.params.id as string, result.celebration);
    return sendSuccess(res, result);
  } catch (err) { next(err); }
}

export async function deleteGoal(req: Request, res: Response, next: NextFunction) {
  try {
    await prisma.goal.delete({ where: { id: req.params.id as string } });
    return sendSuccess(res, { deleted: true });
  } catch (err) { next(err); }
}
