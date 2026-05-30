import { prisma } from "../config/database";
import { logger } from "../utils/logger";
import { llmRouter } from "../llm/router";
import { buildNudgePrompt } from "../llm/prompts";
import { getGroupTone } from "../engine/tone-adaptor";
import { emitNudge } from "../websocket";
import { dispatchNudge } from "./notification.service";

export async function getNudgeHistory(userId: string, options: { status?: string; goal_id?: string; cursor?: string; limit: number }) {
  const items = await prisma.nudge.findMany({
    where: {
      recipientId: userId,
      ...(options.status ? { status: options.status } : {}),
      ...(options.goal_id ? { goalId: options.goal_id } : {}),
      ...(options.cursor ? { id: { lt: options.cursor } } : {}),
    },
    include: { goal: { select: { title: true } } },
    orderBy: { sentAt: "desc" },
    take: options.limit + 1,
  });

  const hasMore = items.length > options.limit;
  if (hasMore) items.pop();

  const nudges = items.map((n) => ({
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

  return { items: nudges, hasMore, cursor: hasMore ? items[items.length - 1]?.id || null : null };
}

export async function recordNudgeEffect(nudgeId: string, followUpAction: string, userRating?: number) {
  const effectivenessMap: Record<string, number> = {
    task_completed: 1.0,
    task_started: 0.7,
    snoozed: 0.3,
    dismissed: 0,
  };

  const effectiveness = effectivenessMap[followUpAction] ?? 0.5;

  if (effectiveness !== null) {
    await prisma.nudge.update({
      where: { id: nudgeId },
      data: { effectiveness },
    });
  }

  return { effectiveness };
}

export async function processNudgeBatch() {
  const overdueTasks = await prisma.task.findMany({
    where: {
      status: { in: ["pending", "in_progress"] },
      goal: { status: "active", deadline: { not: null } },
    },
    include: {
      assignee: { select: { id: true, displayName: true, preferences: true, platformIds: true } },
      goal: { select: { id: true, title: true, deadline: true, groupId: true } },
    },
    take: 200,
  });

  let sent = 0;

  for (const task of overdueTasks) {
    if (!task.assignee) continue;

    const hoursSinceUpdate = task.completedAt
      ? (Date.now() - new Date(task.completedAt).getTime()) / 3600000
      : 48;
    if (hoursSinceUpdate < 24) continue;

    const daysRemaining = task.goal.deadline
      ? Math.ceil((new Date(task.goal.deadline).getTime() - Date.now()) / 86400000)
      : 7;

    const tone = await getGroupTone(task.goal.groupId);
    const result = await llmRouter("nudge", buildNudgePrompt(
      task.title, task.goal.title, daysRemaining, "check_in",
      {
        formality: tone?.formality || 0.5,
        enthusiasm: tone?.enthusiasm || 0.5,
        directness: tone?.directness || 0.5,
        humor: tone?.humor || 0.5,
      }
    ));

    const nudgeText = typeof result === "object" ? result.content : result;

    const createdNudge = await prisma.nudge.create({
      data: {
        goalId: task.goalId,
        recipientId: task.assignee.id,
        nudgeType: daysRemaining <= 2 ? "deadline_warning" : "check_in",
        channel: "dm",
        content: nudgeText || `Hey! Just a reminder about "${task.title}" for "${task.goal.title}".`,
        status: "sent",
        sentAt: new Date(),
      },
    });

    emitNudge(task.assignee.id, {
      id: createdNudge.id,
      goal_id: task.goalId,
      type: createdNudge.nudgeType,
      content: createdNudge.content,
    });

    const prefs = (task.assignee.preferences || {}) as any;
    const channels: string[] = prefs.notification_channels || ["push"];
    const platformIds = (task.assignee.platformIds || {}) as Record<string, string>;

    for (const ch of channels) {
      const recipientId = platformIds[ch];
      if (!recipientId) continue;

      const result = await dispatchNudge({
        platform: ch as any,
        recipientId,
        content: createdNudge.content,
        goalTitle: task.goal.title,
      });

      if (!result.success) {
        logger.warn({ taskId: task.id, platform: ch, error: result.error }, "Nudge dispatch failed");
      }
    }

    sent++;
  }

  return { nudgesSent: sent };
}
