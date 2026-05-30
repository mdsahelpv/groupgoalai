import crypto from "crypto";
import { prisma } from "../config/database";
import { logger } from "../utils/logger";

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_MEMORIES_PER_TARGET = 50;

export async function storeMemory(
  targetType: string,
  targetId: string,
  role: "user" | "assistant" | "system",
  content: string,
  metadata: Record<string, any> = {},
  ttlMs: number = DEFAULT_TTL_MS
) {
  const messageHash = crypto.createHash("sha256").update(content).digest("hex");

  try {
    const existing = await prisma.conversationMemory.findFirst({
      where: { targetType, targetId, messageHash },
    });

    if (existing) {
      await prisma.conversationMemory.update({
        where: { id: existing.id },
        data: { content, metadata, ttl: new Date(Date.now() + ttlMs) },
      });
    } else {
      await prisma.conversationMemory.create({
        data: { targetType, targetId, messageHash, role, content, metadata, ttl: new Date(Date.now() + ttlMs) },
      });
    }

    await trimExcessMemories(targetType, targetId);
  } catch (err) {
    logger.error({ err, targetType, targetId }, "Failed to store memory");
  }
}

export async function getMemories(
  targetType: string,
  targetId: string,
  limit: number = 20
) {
  const memories = await prisma.conversationMemory.findMany({
    where: {
      targetType,
      targetId,
      ttl: { gte: new Date() },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return memories.reverse().map((m) => ({
    role: m.role,
    content: m.content,
    metadata: m.metadata,
    created_at: m.createdAt,
  }));
}

export async function getConversationContext(
  targetType: string,
  targetId: string,
  maxMessages: number = 10
): Promise<string> {
  const memories = await getMemories(targetType, targetId, maxMessages);

  if (memories.length === 0) return "";

  return memories
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");
}

export async function deleteMemories(targetType: string, targetId: string) {
  await prisma.conversationMemory.deleteMany({
    where: { targetType, targetId },
  });
  logger.info({ targetType, targetId }, "Memories deleted");
}

export async function cleanupExpiredMemories() {
  const result = await prisma.conversationMemory.deleteMany({
    where: { ttl: { lt: new Date() } },
  });
  if (result.count > 0) {
    logger.info({ count: result.count }, "Expired memories cleaned up");
  }
  return result.count;
}

async function trimExcessMemories(targetType: string, targetId: string) {
  const count = await prisma.conversationMemory.count({
    where: { targetType, targetId, ttl: { gte: new Date() } },
  });

  if (count > MAX_MEMORIES_PER_TARGET) {
    const excess = await prisma.conversationMemory.findMany({
      where: { targetType, targetId, ttl: { gte: new Date() } },
      orderBy: { createdAt: "asc" },
      take: count - MAX_MEMORIES_PER_TARGET,
      select: { id: true },
    });

    await prisma.conversationMemory.deleteMany({
      where: { id: { in: excess.map((m) => m.id) } },
    });

    logger.debug({ targetType, targetId, removed: excess.length }, "Trimmed excess memories");
  }
}
