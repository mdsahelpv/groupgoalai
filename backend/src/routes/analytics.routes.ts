import { Router } from "express";
import { prisma } from "../config/database";
import { authenticate } from "../middleware/auth";
import { sendSuccess } from "../utils/response";
import { AppError } from "../middleware/error-handler";

export const analyticsRoutes = Router();
analyticsRoutes.use(authenticate);

analyticsRoutes.get("/goals", async (req, res, next) => {
  try {
    const { period = "30d", group_id } = req.query as any;
    const daysMap: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };
    const days = daysMap[period] || 30;
    const since = new Date(Date.now() - days * 86400000);

    const whereBase = {
      group: { members: { some: { userId: req.user!.sub } } },
      ...(group_id ? { groupId: group_id } : {}),
    };

    const totalGoals = await prisma.goal.count({ where: whereBase });
    const completedGoals = await prisma.goal.count({
      where: { ...whereBase, status: "completed", completedAt: { gte: since } },
    });
    const activeGoals = await prisma.goal.count({
      where: { ...whereBase, status: "active" },
    });
    const overdueGoals = await prisma.goal.count({
      where: { ...whereBase, status: "active", deadline: { lt: new Date() } },
    });

    const nudgeStats = await prisma.nudge.aggregate({
      where: { goal: whereBase, sentAt: { gte: since } },
      _avg: { effectiveness: true },
    });

    const topBlockers = await prisma.task.findMany({
      where: { goal: whereBase, status: "blocked" },
      select: { title: true },
      take: 5,
    });

    const blockerCounts: Record<string, number> = {};
    for (const t of topBlockers) {
      blockerCounts[t.title] = (blockerCounts[t.title] || 0) + 1;
    }
    const topBlockerList = Object.entries(blockerCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([task, frequency]) => ({ task, frequency }));

    const recentGoals = await prisma.goal.findMany({
      where: { ...whereBase, createdAt: { gte: since } },
      select: { createdAt: true, status: true },
      orderBy: { createdAt: "asc" },
    });
    const trendMap: Record<string, { created: number; completed: number }> = {};
    for (const g of recentGoals) {
      const weekKey = g.createdAt.toISOString().slice(0, 10);
      if (!trendMap[weekKey]) trendMap[weekKey] = { created: 0, completed: 0 };
      trendMap[weekKey].created++;
      if (g.status === "completed") trendMap[weekKey].completed++;
    }
    const trend = Object.entries(trendMap)
      .slice(-12)
      .map(([date, counts]) => ({ date, ...counts }));

    return sendSuccess(res, {
      total_goals: totalGoals,
      completed_goals: completedGoals,
      completion_rate: totalGoals > 0 ? completedGoals / totalGoals : 0,
      active_goals: activeGoals,
      overdue_goals: overdueGoals,
      nudge_effectiveness: {
        check_in: nudgeStats._avg.effectiveness || 0,
      },
      top_blockers: topBlockerList,
      trend,
    });
  } catch (err) {
    next(err);
  }
});

analyticsRoutes.get("/team", async (req, res, next) => {
  try {
    const members = await prisma.groupMember.findMany({
      where: { group: { members: { some: { userId: req.user!.sub } } } },
      include: {
        user: { select: { id: true, displayName: true } },
      },
      orderBy: { responseRate: "desc" },
    });

    const memberMap = new Map<string, { id: string; name: string; responseRate: number; tasksCompleted: number }>();
    for (const m of members) {
      if (!memberMap.has(m.userId)) {
        memberMap.set(m.userId, {
          id: m.user.id,
          name: m.user.displayName || "Unknown",
          responseRate: m.responseRate,
          tasksCompleted: 0,
        });
      }
    }

    return sendSuccess(res, {
      active_users: memberMap.size,
      avg_response_rate: members.length > 0
        ? members.reduce((s, m) => s + m.responseRate, 0) / members.length
        : 0,
      members: Array.from(memberMap.values()),
    });
  } catch (err) {
    next(err);
  }
});
