import { Worker } from "bullmq";
import { bullRedis } from "../../config/redis";
import { prisma } from "../../config/database";
import { logger } from "../../utils/logger";

export function createDataPurgeWorker() {
  const worker = new Worker("data-purge", async () => {
    logger.info("Starting daily data purge");

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);

    // Purge expired conversation memories
    const deletedMemories = await prisma.conversationMemory.deleteMany({
      where: { ttl: { lt: new Date() } },
    });

    // Purge soft-deleted users
    const deletedUsers = await prisma.user.deleteMany({
      where: { deletedAt: { lt: thirtyDaysAgo } },
    });

    // Archive nudges older than 90 days
    const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000);
    const archivedNudges = await prisma.nudge.deleteMany({
      where: { sentAt: { lt: ninetyDaysAgo } },
    });

    // Delete orphan tone profiles (no target found)
    const orphanedTones = await prisma.toneProfile.deleteMany({
      where: {
        OR: [
          { targetType: "user", users: { none: {} } },
          { targetType: "group", groups: { none: {} } },
        ],
        lastUpdated: { lt: thirtyDaysAgo },
      },
    });

    // Delete goals stuck in "created" for > 30 days
    const staleGoals = await prisma.goal.deleteMany({
      where: {
        status: "active",
        createdAt: { lt: thirtyDaysAgo },
        tasks: { none: {} },
      },
    });

    logger.info({
      deletedMemories: deletedMemories.count,
      deletedUsers: deletedUsers.count,
      archivedNudges: archivedNudges.count,
      orphanedTones: orphanedTones.count,
      staleGoals: staleGoals.count,
    }, "Data purge complete");

    return {
      memoriesPurged: deletedMemories.count,
      usersPurged: deletedUsers.count,
      nudgesArchived: archivedNudges.count,
      tonesPurged: orphanedTones.count,
      staleGoalsRemoved: staleGoals.count,
    };
  }, {
    connection: bullRedis,
    concurrency: 1,
  });

  return worker;
}
