import { prisma } from "../config/database";
import { logger } from "../utils/logger";
import { getCached, setCache, delCache, cacheKey } from "../utils/cache";

interface ToneAttributes {
  formality: number;
  enthusiasm: number;
  directness: number;
  humor: number;
  emoji_frequency: number;
  slang_terms: string[];
  common_phrases: string[];
}

const TONE_CACHE_TTL = 600;

async function cachedToneLookup(targetType: string, targetId: string): Promise<ToneAttributes | null> {
  const ck = cacheKey("tone", `${targetType}:${targetId}`);
  const cached = await getCached<ToneAttributes>(ck);
  if (cached) return cached;

  let result: ToneAttributes | null = null;

  if (targetType === "group") {
    const group = await prisma.group.findUnique({
      where: { id: targetId },
      include: { toneProfile: true },
    });
    if (group?.toneProfile) {
      result = {
        formality: group.toneProfile.formality,
        enthusiasm: group.toneProfile.enthusiasm,
        directness: group.toneProfile.directness,
        humor: group.toneProfile.humor,
        emoji_frequency: group.toneProfile.emojiFrequency,
        slang_terms: group.toneProfile.slangTerms,
        common_phrases: group.toneProfile.commonPhrases,
      };
    }
  } else {
    const user = await prisma.user.findUnique({
      where: { id: targetId },
      include: { toneProfile: true },
    });
    if (user?.toneProfile) {
      result = {
        formality: user.toneProfile.formality,
        enthusiasm: user.toneProfile.enthusiasm,
        directness: user.toneProfile.directness,
        humor: user.toneProfile.humor,
        emoji_frequency: user.toneProfile.emojiFrequency,
        slang_terms: user.toneProfile.slangTerms,
        common_phrases: user.toneProfile.commonPhrases,
      };
    }
  }

  if (result) await setCache(ck, result, TONE_CACHE_TTL);
  return result;
}

export async function getGroupTone(groupId: string): Promise<ToneAttributes | null> {
  return cachedToneLookup("group", groupId);
}

export async function getUserTone(userId: string): Promise<ToneAttributes | null> {
  return cachedToneLookup("user", userId);
}

export async function updateToneFromMessage(
  targetType: "group" | "user",
  targetId: string,
  message: string
): Promise<void> {
  const wordCount = message.split(/\s+/).length;
  if (wordCount < 3) return;

  const emojiCount = (message.match(/[\p{Emoji}]/gu) || []).length;
  const exclamationCount = (message.match(/!/g) || []).length;
  const questionCount = (message.match(/\?/g) || []).length;

  const tone = await prisma.toneProfile.findUnique({
    where: { targetType_targetId: { targetType, targetId } },
  });

  if (!tone) {
    await prisma.toneProfile.create({
      data: {
        targetType,
        targetId,
        formality: 0.5,
        enthusiasm: Math.min(1, exclamationCount / 5),
        directness: 0.5,
        humor: 0.5,
        emojiFrequency: Math.min(1, emojiCount / 3),
        sampleCount: 1,
      },
    });
    await delCache(cacheKey("tone", `${targetType}:${targetId}`));
    return;
  }

  const alpha = 1 / (tone.sampleCount + 1);

  await prisma.toneProfile.update({
    where: { targetType_targetId: { targetType, targetId } },
    data: {
      formality: tone.formality * (1 - alpha) + 0.5 * alpha,
      enthusiasm: tone.enthusiasm * (1 - alpha) + Math.min(1, exclamationCount / 5) * alpha,
      emojiFrequency: tone.emojiFrequency * (1 - alpha) + Math.min(1, emojiCount / 3) * alpha,
      sampleCount: { increment: 1 },
    },
  });

  await delCache(cacheKey("tone", `${targetType}:${targetId}`));
}

export function buildToneContext(tone: ToneAttributes | null): string {
  if (!tone) return "";

  return [
    `Formality: ${tone.formality.toFixed(1)}/1.0`,
    `Enthusiasm: ${tone.enthusiasm.toFixed(1)}/1.0`,
    `Directness: ${tone.directness.toFixed(1)}/1.0`,
    `Humor: ${tone.humor.toFixed(1)}/1.0`,
    `Emoji frequency: ${tone.emoji_frequency.toFixed(1)}/1.0`,
    tone.slang_terms.length ? `Slang: ${tone.slang_terms.join(", ")}` : "",
    tone.common_phrases.length ? `Phrases: ${tone.common_phrases.join(", ")}` : "",
  ].filter(Boolean).join("\n");
}
