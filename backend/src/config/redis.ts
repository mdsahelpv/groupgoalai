import { Redis } from "ioredis";
import { env } from "./env";
import { logger } from "../utils/logger";

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    if (times > 5) return null;
    return Math.min(times * 200, 3000);
  },
  lazyConnect: true,
});

// Dedicated connection for BullMQ (requires maxRetriesPerRequest: null)
export const bullRedis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  retryStrategy(times) {
    if (times > 5) return null;
    return Math.min(times * 200, 3000);
  },
  lazyConnect: true,
});

redis.on("connect", () => logger.info("Redis connected"));
redis.on("error", (err) => logger.error({ err }, "Redis error"));

bullRedis.on("connect", () => logger.info("BullMQ Redis connected"));
bullRedis.on("error", (err) => logger.error({ err }, "BullMQ Redis error"));

export async function connectRedis() {
  try {
    await redis.connect();
  } catch (err) {
    logger.warn({ err }, "Redis connection failed — running without cache");
  }
  try {
    await bullRedis.connect();
  } catch (err) {
    logger.warn({ err }, "BullMQ Redis connection failed");
  }
}
