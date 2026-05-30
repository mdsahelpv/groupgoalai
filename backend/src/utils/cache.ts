import { redis } from "../config/redis";
import { logger } from "../utils/logger";

const DEFAULT_TTL = 300;

export async function getCached<T>(key: string): Promise<T | null> {
  try {
    const raw = await redis.get(key);
    if (raw) return JSON.parse(raw) as T;
  } catch (err) {
    logger.error({ err, key }, "Cache get error");
  }
  return null;
}

export async function setCache<T>(key: string, value: T, ttl = DEFAULT_TTL): Promise<void> {
  try {
    await redis.setex(key, ttl, JSON.stringify(value));
  } catch (err) {
    logger.error({ err, key }, "Cache set error");
  }
}

export function cacheKey(prefix: string, id: string): string {
  return `${prefix}:${id}`;
}

export async function delCache(key: string): Promise<void> {
  try {
    await redis.del(key);
  } catch (err) {
    logger.error({ err, key }, "Cache del error");
  }
}
