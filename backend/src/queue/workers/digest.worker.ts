import { Worker } from "bullmq";
import { bullRedis } from "../../config/redis";
import { prisma } from "../../config/database";
import { logger } from "../../utils/logger";
import { emitToUser } from "../../websocket";

export function createDigestWorker() {
  const worker = new Worker("nudges", async (job) => {
    if (job.name !== "weekly-digest") return;

    logger.info("Generating weekly digests");

    const activeUsers = await prisma.user.findMany({
      where: {
        deletedAt: null,
        lastActiveAt: { gte: new Date(Date.now() - 14 * 86400000) },
        preferences: { path: ["nudge_schedule"], not: "none" },
      },
      select: { id: true, displayName: true },
      take: 500,
    });

    logger.info({ userCount: activeUsers.length }, "Generating digests for users");

    for (const user of activeUsers) {
      try {
        const weekAgo = new Date(Date.now() - 7 * 86400000);

        const completedTasks = await prisma.task.count({
          where: {
            assigneeId: user.id,
            completedAt: { gte: weekAgo },
          },
        });

        const nudgesReceived = await prisma.nudge.count({
          where: {
            recipientId: user.id,
            sentAt: { gte: weekAgo },
          },
        });

        const goalsActive = await prisma.goal.count({
          where: {
            status: "active",
            group: { members: { some: { userId: user.id } } },
          },
        });

        const goalsCompleted = await prisma.goal.count({
          where: {
            status: "completed",
            completedAt: { gte: weekAgo },
            group: { members: { some: { userId: user.id } } },
          },
        });

        const digest = {
          type: "weekly_digest",
          week_ending: new Date().toISOString().slice(0, 10),
          stats: {
            tasks_completed: completedTasks,
            nudges_received: nudgesReceived,
            goals_active: goalsActive,
            goals_completed: goalsCompleted,
          },
          message: buildDigestMessage(user.displayName, {
            completedTasks,
            nudgesReceived,
            goalsActive,
            goalsCompleted,
          }),
        };

        emitToUser(user.id, "digest:weekly", digest);
      } catch (err) {
        logger.error({ err, userId: user.id }, "Failed to generate digest for user");
      }
    }

    return { digestsGenerated: activeUsers.length };
  }, {
    connection: bullRedis,
    concurrency: 10,
  });

  worker.on("completed", (job) => {
    logger.info({ jobId: job.id, returnvalue: job.returnvalue }, "Digest worker completed");
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err }, "Digest worker failed");
  });

  return worker;
}

function buildDigestMessage(
  name: string | null,
  stats: { completedTasks: number; nudgesReceived: number; goalsActive: number; goalsCompleted: number }
): string {
  const greeting = name ? `Hey ${name}!` : "Hey!";
  const parts: string[] = [greeting, "Here's your weekly recap:\n"];

  if (stats.completedTasks > 0) {
    parts.push(`✅ Completed ${stats.completedTasks} task${stats.completedTasks !== 1 ? "s" : ""} this week`);
  } else {
    parts.push("📋 No tasks completed this week — let's get some done next week!");
  }

  if (stats.goalsCompleted > 0) {
    parts.push(`🏆 ${stats.goalsCompleted} goal${stats.goalsCompleted !== 1 ? "s" : ""} completed!`);
  }

  parts.push(`🎯 ${stats.goalsActive} active goal${stats.goalsActive !== 1 ? "s" : ""}`);
  parts.push(`💬 ${stats.nudgesReceived} nudge${stats.nudgesReceived !== 1 ? "s" : ""} received`);

  parts.push("\nKeep up the great work! 💪");

  return parts.join("\n");
}
