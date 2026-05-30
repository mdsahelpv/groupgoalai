import { Worker } from "bullmq";
import { bullRedis } from "../../config/redis";
import { prisma } from "../../config/database";
import { logger } from "../../utils/logger";
import { llmRouter } from "../../llm/router";
import { buildNudgePrompt } from "../../llm/prompts";
import { getGroupTone } from "../../engine/tone-adaptor";
import { emitNudge } from "../../websocket";
import { dispatchNudge } from "../../services/notification.service";

export function createNudgeWorker() {
  const worker = new Worker("nudges", async (job) => {
    logger.info({ jobId: job.id }, "Processing nudge batch");

    const overdueTasks = await prisma.task.findMany({
      where: {
        status: { in: ["pending", "in_progress"] },
        goal: {
          status: "active",
          deadline: { not: null },
        },
      },
      include: {
        assignee: { select: { id: true, displayName: true, preferences: true, timezone: true, platformIds: true } },
        goal: { select: { id: true, title: true, deadline: true, groupId: true } },
      },
      take: 200,
    });

    logger.info({ count: overdueTasks.length }, "Overdue tasks found");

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
      const content = await llmRouter("nudge", buildNudgePrompt(
        task.title, task.goal.title, daysRemaining, "check_in",
        {
          formality: tone?.formality || 0.5,
          enthusiasm: tone?.enthusiasm || 0.5,
          directness: tone?.directness || 0.5,
          humor: tone?.humor || 0.5,
        }
      ));

      const nudgeText = typeof content === "object" ? content.content : content;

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

      emitNudge(task.assignee.id, { id: createdNudge.id, goal_id: task.goalId, type: createdNudge.nudgeType, content: createdNudge.content });
      logger.info({ taskId: task.id, userId: task.assignee.id }, "Nudge sent");

      // ─── Outbound platform dispatch ─────────────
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

        if (result.success) {
          logger.info({ taskId: task.id, platform: ch, msgId: result.platformMsgId }, "Nudge dispatched");
        } else {
          logger.warn({ taskId: task.id, platform: ch, error: result.error }, "Nudge dispatch failed");
        }
      }
    }

    return { nudgesSent: overdueTasks.length };
  }, {
    connection: bullRedis,
    concurrency: 5,
    limiter: { max: 50, duration: 1000 },
  });

  worker.on("completed", (job) => {
    logger.info({ jobId: job.id, returnvalue: job.returnvalue }, "Nudge worker completed");
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err }, "Nudge worker failed");
  });

  return worker;
}
