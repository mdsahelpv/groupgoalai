import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { sendSuccess } from "../utils/response";
import { parsePagination, paginate } from "../utils/pagination";
import * as groupService from "../services/group.service";

const createGroupSchema = z.object({
  display_name: z.string().min(1).max(255),
  platform: z.enum(["whatsapp", "telegram", "slack", "discord"]),
  platform_group_id: z.string().min(1),
  language: z.string().length(2).default("en"),
});

export async function listGroups(req: Request, res: Response, next: NextFunction) {
  try {
    const { search } = req.query as any;
    const pagination = parsePagination(req.query as any);
    const result = await paginate(async (cursorId, limit) => prisma.group.findMany({
      where: {
        members: { some: { userId: req.user!.sub } },
        ...(search ? { displayName: { contains: search, mode: "insensitive" } } : {}),
        ...(cursorId ? { id: { lt: cursorId } } : {}),
      },
      include: {
        members: { where: { userId: req.user!.sub }, select: { role: true } },
        _count: { select: { goals: true, members: true } },
      },
      orderBy: { lastActiveAt: "desc" },
      take: limit,
    }), pagination);

    const groups = result.items.map((g) => ({
      id: g.id,
      display_name: g.displayName,
      platform: g.platform,
      platform_group_id: g.platformGroupId,
      language: g.language,
      goal_count: g._count.goals,
      member_count: g._count.members,
      my_role: g.members[0]?.role || "member",
      last_active_at: g.lastActiveAt,
    }));

    return sendSuccess(res, groups, 200, { cursor: result.cursor, has_more: result.hasMore });
  } catch (err) {
    next(err);
  }
}

export async function createGroup(req: Request, res: Response, next: NextFunction) {
  try {
    const data = createGroupSchema.parse(req.body);
    const group = await groupService.createGroup({ ...data, creatorId: req.user!.sub });
    return sendSuccess(res, group, 201);
  } catch (err) {
    next(err);
  }
}

export async function getGroup(req: Request, res: Response, next: NextFunction) {
  try {
    const detail = await groupService.getGroupDetail(req.params.id as string);
    return sendSuccess(res, detail);
  } catch (err) {
    next(err);
  }
}

export async function updateGroup(req: Request, res: Response, next: NextFunction) {
  try {
    const data = z.object({
      display_name: z.string().min(1).max(255).optional(),
      language: z.string().length(2).optional(),
      settings: z.object({
        nudge_rules: z.object({ frequency: z.string(), channel: z.string() }).optional(),
        quiet_hours: z.object({ start: z.string(), end: z.string() }).optional(),
      }).optional(),
    }).parse(req.body);
    const result = await groupService.updateGroup(req.params.id as string, data);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function addMember(req: Request, res: Response, next: NextFunction) {
  try {
    const { user_id } = z.object({ user_id: z.string().uuid() }).parse(req.body);
    const result = await groupService.addMember(req.params.id as string, user_id);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function removeMember(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await groupService.removeMember(req.params.id as string, req.params.userId as string);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}
