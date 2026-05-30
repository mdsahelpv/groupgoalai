import crypto from "crypto";
import { prisma } from "../config/database";
import { logger } from "../utils/logger";

interface CacheEntry {
  prompt_hash: string;
  response: string;
  model: string;
  tokens_in: number;
  tokens_out: number;
  created_at: Date;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function hashPrompt(prompt: string): string {
  return crypto.createHash("sha256").update(prompt).digest("hex");
}

export async function getCachedResponse(
  prompt: string,
  model: string
): Promise<CacheEntry | null> {
  const promptHash = hashPrompt(prompt);

  const entry = await prisma.conversationMemory.findFirst({
    where: {
      messageHash: promptHash,
      ttl: { gte: new Date() },
    },
  });

  if (!entry) return null;

  logger.debug({ model, promptHash: promptHash.slice(0, 8) }, "LLM cache hit");
  return {
    prompt_hash: promptHash,
    response: entry.content || "",
    model,
    tokens_in: 0,
    tokens_out: 0,
    created_at: entry.createdAt,
  };
}

export async function setCachedResponse(
  prompt: string,
  response: string,
  model: string,
  targetType: string = "llm_cache",
  targetId: string = "global"
): Promise<void> {
  const promptHash = hashPrompt(prompt);

  try {
    const existing = await prisma.conversationMemory.findFirst({
      where: { targetType, targetId, messageHash: promptHash },
    });

    if (existing) {
      await prisma.conversationMemory.update({
        where: { id: existing.id },
        data: { content: response, ttl: new Date(Date.now() + CACHE_TTL_MS) },
      });
    } else {
      await prisma.conversationMemory.create({
        data: {
          targetType,
          targetId,
          messageHash: promptHash,
          role: "assistant",
          content: response,
          ttl: new Date(Date.now() + CACHE_TTL_MS),
        },
      });
    }
  } catch (err) {
    logger.warn({ err }, "Failed to cache LLM response");
  }
}

export async function clearCache(): Promise<void> {
  await prisma.conversationMemory.deleteMany({
    where: { targetType: "llm_cache" },
  });
  logger.info("LLM cache cleared");
}
