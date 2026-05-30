import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { authenticate } from "../middleware/auth";
import { sendSuccess } from "../utils/response";
import { parsePagination, paginate } from "../utils/pagination";
import { AppError } from "../middleware/error-handler";

export const groupRoutes = Router();
groupRoutes.use(authenticate);

const createGroupSchema = z.object({
  display_name: z.string().min(1).max(255),
  platform: z.enum(["whatsapp", "telegram", "slack", "discord"]),
  platform_group_id: z.string().min(1),
  language: z.string().length(2).default("en"),
});

groupRoutes.get("/", async (req, res, next) => {
  try {
    const { search } = req.query as any;
    const pagination = parsePagination(req.query as any);

    const result = await paginate(
      async (cursorId, limit) => {
        return prisma.group.findMany({
          where: {
            members: { some: { userId: req.user!.sub } },
            ...(search ? { displayName: { contains: search, mode: "insensitive" } } : {}),
            ...(cursorId ? { id: { lt: cursorId } } : {}),
          },
          include: {
            members: {
              where: { userId: req.user!.sub },
              select: { role: true },
            },
            _count: { select: { goals: true, members: true } },
          },
          orderBy: { lastActiveAt: "desc" },
          take: limit,
        });
      },
      pagination
    );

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
});

groupRoutes.post("/", async (req, res, next) => {
  try {
    const data = createGroupSchema.parse(req.body);
    const group = await prisma.group.create({
      data: {
        displayName: data.display_name,
        platform: data.platform,
        platformGroupId: data.platform_group_id,
        language: data.language,
        creatorId: req.user!.sub,
        memberCount: 1,
        members: {
          create: { userId: req.user!.sub, role: "owner" },
        },
      },
    });
    return sendSuccess(res, { id: group.id, display_name: group.displayName }, 201);
  } catch (err) {
    next(err);
  }
});

groupRoutes.get("/:id", async (req, res, next) => {
  try {
    const group = await prisma.group.findUnique({
      where: { id: req.params.id },
      include: {
        toneProfile: true,
        goals: {
          where: { status: "active" },
          select: { id: true, title: true, status: true, progress: true, deadline: true },
        },
        members: {
          include: {
            user: { select: { id: true, displayName: true, avatarUrl: true } },
          },
        },
      },
    });

    if (!group) throw new AppError(404, "NOT_FOUND", "Group not found");

    return sendSuccess(res, {
      id: group.id,
      display_name: group.displayName,
      platform: group.platform,
      language: group.language,
      tone_profile: group.toneProfile ? {
        formality: group.toneProfile.formality,
        enthusiasm: group.toneProfile.enthusiasm,
        directness: group.toneProfile.directness,
        humor: group.toneProfile.humor,
        emoji_frequency: group.toneProfile.emojiFrequency,
        slang_terms: group.toneProfile.slangTerms,
      } : null,
      goals: group.goals,
      members: group.members.map((m) => ({
        user_id: m.user.id,
        display_name: m.user.displayName,
        role: m.role,
        response_rate: m.responseRate,
        active_task_count: 0,
      })),
      settings: group.settings,
    });
  } catch (err) {
    next(err);
  }
});

groupRoutes.patch("/:id", async (req, res, next) => {
  try {
    const data = z.object({
      display_name: z.string().min(1).max(255).optional(),
      language: z.string().length(2).optional(),
      settings: z.object({
        nudge_rules: z.object({ frequency: z.string(), channel: z.string() }).optional(),
        quiet_hours: z.object({ start: z.string(), end: z.string() }).optional(),
      }).optional(),
    }).parse(req.body);

    const updateData: any = {};
    if (data.display_name) updateData.displayName = data.display_name;
    if (data.language) updateData.language = data.language;
    if (data.settings) updateData.settings = data.settings;

    const group = await prisma.group.update({
      where: { id: req.params.id },
      data: updateData,
    });

    return sendSuccess(res, { id: group.id, display_name: group.displayName });
  } catch (err) {
    next(err);
  }
});
