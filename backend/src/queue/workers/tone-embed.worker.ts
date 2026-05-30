import { Worker } from "bullmq";
import { bullRedis } from "../../config/redis";
import { prisma } from "../../config/database";
import { logger } from "../../utils/logger";
import { env } from "../../config/env";

export function createToneEmbedWorker() {
  const worker = new Worker("tone-embed", async () => {
    logger.info("Starting nightly tone re-embedding");

    if (!env.OPENAI_API_KEY) {
      logger.warn("OpenAI API key not configured — skipping tone embedding");
      return { reEmbedded: 0 };
    }

    const recentMessages = await prisma.conversationMemory.findMany({
      where: {
        role: "human",
        createdAt: { gte: new Date(Date.now() - 7 * 86400000) },
      },
      select: { id: true, content: true, targetType: true, targetId: true },
      take: 5000,
    });

    const grouped = new Map<string, { targetType: string; targetId: string; messages: string[] }>();

    for (const msg of recentMessages) {
      if (!msg.content) continue;
      const key = `${msg.targetType}:${msg.targetId}`;
      if (!grouped.has(key)) {
        grouped.set(key, { targetType: msg.targetType, targetId: msg.targetId, messages: [] });
      }
      grouped.get(key)!.messages.push(msg.content);
    }

    logger.info({ groups: grouped.size, messages: recentMessages.length }, "Re-embedding in progress");

    let reEmbedded = 0;

    for (const [, group] of grouped) {
      const combined = group.messages.join("\n");
      if (combined.length < 20) continue;

      // Estimate formality/enthusiasm from message patterns
      const totalExclamations = (combined.match(/!/g) || []).length;
      const totalQuestions = (combined.match(/\?/g) || []).length;
      const totalEmoji = (combined.match(/[\p{Emoji}]/gu) || []).length;
      const msgCount = group.messages.length;

      const enthusiasm = Math.min(1, totalExclamations / (msgCount * 2));
      const emojiFreq = Math.min(1, totalEmoji / msgCount);
      const directness = Math.min(1, (totalExclamations + totalQuestions) / (msgCount * 3));

      await prisma.toneProfile.upsert({
        where: { targetType_targetId: { targetType: group.targetType, targetId: group.targetId } },
        update: {
          enthusiasm,
          emojiFrequency: emojiFreq,
          directness,
          sampleCount: { increment: msgCount },
          lastUpdated: new Date(),
        },
        create: {
          targetType: group.targetType,
          targetId: group.targetId,
          formality: 0.5,
          enthusiasm,
          directness,
          humor: 0.5,
          emojiFrequency: emojiFreq,
          sampleCount: msgCount,
        },
      });

      reEmbedded++;
    }

    logger.info({ reEmbedded }, "Tone re-embedding complete");
    return { reEmbedded };
  }, {
    connection: bullRedis,
    concurrency: 2,
  });

  worker.on("completed", (job) => {
    logger.info({ jobId: job.id, returnvalue: job.returnvalue }, "Tone embed worker completed");
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err }, "Tone embed worker failed");
  });

  return worker;
}
