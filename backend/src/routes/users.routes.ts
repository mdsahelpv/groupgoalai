import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import { authenticate } from "../middleware/auth";
import { sendSuccess, sendError } from "../utils/response";
import { AppError } from "../middleware/error-handler";
import { logger } from "../utils/logger";

export const userRoutes = Router();
userRoutes.use(authenticate);

const updateSchema = z.object({
  display_name: z.string().min(1).max(100).optional(),
  timezone: z.string().max(50).optional(),
  preferences: z.object({
    nudge_schedule: z.enum(["default", "aggressive", "gentle"]).optional(),
    quiet_hours_start: z.string().optional(),
    quiet_hours_end: z.string().optional(),
    max_daily_nudges: z.number().min(1).max(10).optional(),
    notification_channels: z.array(z.enum(["push", "whatsapp", "telegram"])).optional(),
  }).optional(),
});

userRoutes.get("/me", async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      include: {
        toneProfile: true,
        groupMemberships: {
          include: { group: { select: { id: true, displayName: true, platform: true } } },
        },
      },
    });

    if (!user || user.deletedAt) {
      throw new AppError(404, "NOT_FOUND", "User not found");
    }

    const activeGoals = await prisma.goal.count({
      where: { status: "active", group: { members: { some: { userId: user.id } } } },
    });

    const completedGoals = await prisma.goal.count({
      where: { status: "completed", group: { members: { some: { userId: user.id } } } },
    });

    return sendSuccess(res, {
      id: user.id,
      phone: user.phone,
      display_name: user.displayName,
      avatar_url: user.avatarUrl,
      timezone: user.timezone,
      email: user.email,
      tone_profile_id: user.toneProfileId,
      preferences: user.preferences,
      plan: user.plan,
      created_at: user.createdAt,
      group_count: user.groupMemberships.length,
      active_goal_count: activeGoals,
      completion_rate: (activeGoals + completedGoals) > 0
        ? completedGoals / (activeGoals + completedGoals)
        : 0,
    });
  } catch (err) {
    next(err);
  }
});

userRoutes.patch("/me", async (req, res, next) => {
  try {
    const data = updateSchema.parse(req.body);
    const updateData: any = {};

    if (data.display_name) updateData.displayName = data.display_name;
    if (data.timezone) updateData.timezone = data.timezone;
    if (data.preferences) updateData.preferences = data.preferences;

    const user = await prisma.user.update({
      where: { id: req.user!.sub },
      data: updateData,
    });

    return sendSuccess(res, { id: user.id, display_name: user.displayName, timezone: user.timezone });
  } catch (err) {
    next(err);
  }
});

userRoutes.get("/me/export", async (req, res, next) => {
  try {
    const userId = req.user!.sub;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) throw new AppError(404, "NOT_FOUND", "User not found");

    const [goals, memberships, nudges] = await Promise.all([
      prisma.goal.findMany({
        where: { group: { members: { some: { userId } } } },
        include: { tasks: true },
      }),
      prisma.groupMember.findMany({
        where: { userId },
        include: { group: { select: { id: true, displayName: true, platform: true } } },
      }),
      prisma.nudge.findMany({ where: { recipientId: userId } }),
    ]);

    return sendSuccess(res, {
      profile: {
        id: user.id, phone: user.phone, display_name: user.displayName,
        email: user.email, timezone: user.timezone, plan: user.plan,
        consent_opt_in: user.consentOptIn, created_at: user.createdAt,
      },
      groups: memberships.map((m) => ({ id: m.group.id, name: m.group.displayName, platform: m.group.platform, role: m.role })),
      goals: goals.map((g) => ({
        id: g.id, title: g.title, status: g.status, progress: g.progress,
        tasks: g.tasks.map((t) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority })),
      })),
      nudges: nudges.map((n) => ({ id: n.id, type: n.nudgeType, status: n.status, content: n.content, sent_at: n.sentAt })),
    });
  } catch (err) { next(err); }
});

userRoutes.delete("/me", async (req, res, next) => {
  try {
    await prisma.user.update({
      where: { id: req.user!.sub },
      data: { deletedAt: new Date() },
    });

    logger.info({ userId: req.user!.sub }, "User soft-deleted");
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});
