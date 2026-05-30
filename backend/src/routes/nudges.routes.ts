import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { authenticate } from "../middleware/auth";
import { sendSuccess } from "../utils/response";
import { parsePagination, paginate } from "../utils/pagination";

export const nudgeRoutes = Router();
nudgeRoutes.use(authenticate);

nudgeRoutes.get("/", async (req, res, next) => {
  try {
    const { status, goal_id } = req.query as any;
    const pagination = parsePagination(req.query as any);

    const result = await paginate(
      async (cursorId, limit) => {
        return prisma.nudge.findMany({
          where: {
            recipientId: req.user!.sub,
            ...(status ? { status } : {}),
            ...(goal_id ? { goalId: goal_id } : {}),
            ...(cursorId ? { id: { lt: cursorId } } : {}),
          },
          include: {
            goal: { select: { title: true } },
          },
          orderBy: { sentAt: "desc" },
          take: limit,
        });
      },
      pagination
    );

    const nudges = result.items.map((n) => ({
      id: n.id,
      goal_id: n.goalId,
      goal_title: n.goal.title,
      nudge_type: n.nudgeType,
      channel: n.channel,
      content: n.content,
      status: n.status,
      effectiveness: n.effectiveness,
      sent_at: n.sentAt,
      read_at: n.readAt,
      clicked_at: n.clickedAt,
    }));

    return sendSuccess(res, nudges, 200, { cursor: result.cursor, has_more: result.hasMore });
  } catch (err) {
    next(err);
  }
});

nudgeRoutes.post("/:id/effect", async (req, res, next) => {
  try {
    const data = z.object({
      follow_up_action: z.enum(["task_completed", "task_started", "dismissed", "snoozed"]),
      follow_up_task_id: z.string().uuid().optional(),
      user_rating: z.number().min(1).max(5).optional(),
    }).parse(req.body);

    const effectivenessMap: Record<string, number> = {
      task_completed: 1.0,
      task_started: 0.7,
      snoozed: 0.3,
      dismissed: 0,
    };

    const effectiveness = data.follow_up_action
      ? effectivenessMap[data.follow_up_action] ?? 0.5
      : null;

    if (effectiveness !== null) {
      await prisma.nudge.update({
        where: { id: req.params.id },
        data: { effectiveness },
      });
    }

    return sendSuccess(res, { effectiveness });
  } catch (err) {
    next(err);
  }
});
