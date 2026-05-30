import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import * as userService from "../services/user.service";
import { sendSuccess } from "../utils/response";

const updateSchema = z.object({
  display_name: z.string().min(1).max(100).optional(),
  timezone: z.string().max(50).optional(),
  avatar_url: z.string().url().optional(),
  preferences: z.object({
    nudge_schedule: z.enum(["default", "aggressive", "gentle"]).optional(),
    quiet_hours_start: z.string().optional(),
    quiet_hours_end: z.string().optional(),
    max_daily_nudges: z.number().min(1).max(10).optional(),
    notification_channels: z.array(z.enum(["push", "whatsapp", "telegram", "slack", "discord"])).optional(),
  }).optional(),
});

export async function getProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const profile = await userService.getUserProfile(req.user!.sub);
    return sendSuccess(res, profile);
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const data = updateSchema.parse(req.body);
    const result = await userService.updateUserProfile(req.user!.sub, data);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function deleteAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await userService.softDeleteUser(req.user!.sub);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getStats(req: Request, res: Response, next: NextFunction) {
  try {
    const stats = await userService.getUserStats(req.user!.sub);
    return sendSuccess(res, stats);
  } catch (err) {
    next(err);
  }
}
