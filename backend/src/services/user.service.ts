import { prisma } from "../config/database";
import { AppError } from "../middleware/error-handler";
import { logger } from "../utils/logger";

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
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

  return {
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
  };
}

export async function updateUserProfile(userId: string, data: Record<string, any>) {
  const updateData: any = {};
  if (data.display_name) updateData.displayName = data.display_name;
  if (data.timezone) updateData.timezone = data.timezone;
  if (data.avatar_url) updateData.avatarUrl = data.avatar_url;
  if (data.preferences) updateData.preferences = data.preferences;

  const user = await prisma.user.update({
    where: { id: userId },
    data: updateData,
  });

  return { id: user.id, display_name: user.displayName, timezone: user.timezone };
}

export async function softDeleteUser(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { deletedAt: new Date() },
  });
  logger.info({ userId }, "User soft-deleted");
  return { deleted: true };
}

export async function getUserStats(userId: string) {
  const [totalGoals, completedGoals, activeGoals, totalTasks, completedTasks] = await Promise.all([
    prisma.goal.count({ where: { group: { members: { some: { userId } } } } }),
    prisma.goal.count({ where: { status: "completed", group: { members: { some: { userId } } } } }),
    prisma.goal.count({ where: { status: "active", group: { members: { some: { userId } } } } }),
    prisma.task.count({ where: { assigneeId: userId } }),
    prisma.task.count({ where: { assigneeId: userId, status: "done" } }),
  ]);

  return {
    total_goals: totalGoals,
    completed_goals: completedGoals,
    active_goals: activeGoals,
    completion_rate: totalGoals > 0 ? completedGoals / totalGoals : 0,
    total_tasks: totalTasks,
    completed_tasks: completedTasks,
    task_completion_rate: totalTasks > 0 ? completedTasks / totalTasks : 0,
  };
}
