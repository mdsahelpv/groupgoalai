import { Request, Response, NextFunction } from "express";
import { redis } from "../config/redis";
import { logger } from "../utils/logger";
import { sendError } from "../utils/response";

const IDEMPOTENCY_TTL = 60 * 60 * 24;

export async function idempotency(req: Request, res: Response, next: NextFunction) {
  if (!["POST", "PATCH", "PUT", "DELETE"].includes(req.method)) {
    return next();
  }

  const key = req.headers["x-idempotency-key"] as string;
  if (!key) {
    if (req.method === "POST") {
      return sendError(res, 400, "MISSING_IDEMPOTENCY_KEY", "X-Idempotency-Key header is required for POST requests");
    }
    return next();
  }

  if (!/^[\w-]{8,128}$/.test(key)) {
    return sendError(res, 400, "INVALID_IDEMPOTENCY_KEY", "Idempotency key must be 8-128 alphanumeric characters");
  }

  const redisKey = `idempotency:${key}`;

  try {
    const existing = await redis.get(redisKey);
    if (existing) {
      try {
        const cached = JSON.parse(existing);
        logger.info({ idempotencyKey: key }, "Idempotency cache hit — returning cached response");
        res.status(cached.status).json(cached.body);
        return;
      } catch {
        // Stale cache, proceed
      }
    }

    const originalJson = res.json.bind(res);
    res.json = function (body: any) {
      const payload = JSON.stringify({ status: res.statusCode, body });
      redis.setex(redisKey, IDEMPOTENCY_TTL, payload).catch((err) => {
        logger.error({ err, idempotencyKey: key }, "Failed to cache idempotency key");
      });
      return originalJson(body);
    };

    next();
  } catch (err) {
    logger.error({ err }, "Redis error in idempotency middleware");
    next();
  }
}
