import { prisma } from "../config/database";
import { logger } from "../utils/logger";
import { getCached, setCache, delCache, cacheKey } from "../utils/cache";

interface ToneUpdateInput {
  formality?: number;
  enthusiasm?: number;
  directness?: number;
  humor?: number;
  emoji_frequency?: number;
  slang_terms?: string[];
  common_phrases?: string[];
}

export async function getToneProfile(targetType: "group" | "user", targetId: string) {
  const ck = cacheKey("tone", `${targetType}:${targetId}`);
  const cached = await getCached<any>(ck);
  if (cached) return cached;

  const profile = await prisma.toneProfile.findUnique({
    where: { targetType_targetId: { targetType, targetId } },
  });

  if (!profile) return null;

  const result = {
    id: profile.id,
    formality: profile.formality,
    enthusiasm: profile.enthusiasm,
    directness: profile.directness,
    humor: profile.humor,
    emoji_frequency: profile.emojiFrequency,
    slang_terms: profile.slangTerms,
    common_phrases: profile.commonPhrases,
    sample_count: profile.sampleCount,
    last_updated: profile.lastUpdated,
  };

  await setCache(ck, result, 600);
  return result;
}

export async function updateToneProfile(targetType: "group" | "user", targetId: string, input: ToneUpdateInput) {
  const existing = await prisma.toneProfile.findUnique({
    where: { targetType_targetId: { targetType, targetId } },
  });

  if (!existing) {
    const profile = await prisma.toneProfile.create({
      data: {
        targetType,
        targetId,
        formality: input.formality ?? 0.5,
        enthusiasm: input.enthusiasm ?? 0.5,
        directness: input.directness ?? 0.5,
        humor: input.humor ?? 0.5,
        emojiFrequency: input.emoji_frequency ?? 0.5,
        slangTerms: input.slang_terms ?? [],
        commonPhrases: input.common_phrases ?? [],
        sampleCount: 1,
      },
    });
    await delCache(cacheKey("tone", `${targetType}:${targetId}`));
    return profile;
  }

  const profile = await prisma.toneProfile.update({
    where: { targetType_targetId: { targetType, targetId } },
    data: {
      ...(input.formality !== undefined ? { formality: input.formality } : {}),
      ...(input.enthusiasm !== undefined ? { enthusiasm: input.enthusiasm } : {}),
      ...(input.directness !== undefined ? { directness: input.directness } : {}),
      ...(input.humor !== undefined ? { humor: input.humor } : {}),
      ...(input.emoji_frequency !== undefined ? { emojiFrequency: input.emoji_frequency } : {}),
      ...(input.slang_terms ? { slangTerms: input.slang_terms } : {}),
      ...(input.common_phrases ? { commonPhrases: input.common_phrases } : {}),
      sampleCount: { increment: 1 },
    },
  });

  await delCache(cacheKey("tone", `${targetType}:${targetId}`));
  return profile;
}

export async function analyzeMessageTone(message: string) {
  const wordCount = message.split(/\s+/).length;
  if (wordCount < 3) return null;

  const emojiCount = (message.match(/[\p{Emoji}]/gu) || []).length;
  const exclamationCount = (message.match(/!/g) || []).length;

  return {
    formality: 0.5,
    enthusiasm: Math.min(1, exclamationCount / 5),
    emoji_frequency: Math.min(1, emojiCount / 3),
  };
}
