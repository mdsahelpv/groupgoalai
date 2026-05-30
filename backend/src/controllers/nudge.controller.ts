import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { sendSuccess } from "../utils/response";
import { parsePagination, paginate } from "../utils/pagination";
import * as nudgeService from "../services/nudge.service";

export async function listNudges(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, goal_id } = req.query as any;
    const pagination = parsePagination(req.query as any);
    const result = await nudgeService.getNudgeHistory(req.user!.sub, { status, goal_id, cursor: pagination.cursor, limit: pagination.limit });
    return sendSuccess(res, result.items, 200, { cursor: result.cursor, has_more: result.hasMore });
  } catch (err) { next(err); }
}

export async function recordEffectiveness(req: Request, res: Response, next: NextFunction) {
  try {
    const data = z.object({
      follow_up_action: z.enum(["task_completed", "task_started", "dismissed", "snoozed"]),
      follow_up_task_id: z.string().uuid().optional(),
      user_rating: z.number().min(1).max(5).optional(),
    }).parse(req.body);
    const result = await nudgeService.recordNudgeEffect(req.params.id as string, data.follow_up_action, data.user_rating);
    return sendSuccess(res, result);
  } catch (err) { next(err); }
}
