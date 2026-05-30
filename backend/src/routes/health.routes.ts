import { Router, Request, Response } from "express";
import { prisma } from "../config/database";
import { redis } from "../config/redis";
import { sendSuccess, sendError } from "../utils/response";

export const healthRoutes = Router();

healthRoutes.get("/", async (_req: Request, res: Response) => {
  const deps: Record<string, string> = {};

  try {
    await prisma.$queryRaw`SELECT 1`;
    deps.postgres = "connected";
  } catch {
    deps.postgres = "disconnected";
  }

  try {
    await redis.ping();
    deps.redis = "connected";
  } catch {
    deps.redis = "disconnected";
  }

  const healthy = Object.values(deps).every((s) => s === "connected");
  const status = healthy ? "ok" : "degraded";

  if (healthy) {
    return sendSuccess(res, {
      status,
      version: "1.0.0",
      uptime_seconds: Math.floor(process.uptime()),
      dependencies: deps,
    });
  }

  return sendError(res, 503, "SERVICE_UNAVAILABLE", `Unhealthy dependencies: ${
    Object.entries(deps).filter(([, v]) => v !== "connected").map(([k]) => k).join(", ")
  }`);
});

healthRoutes.get("/ready", async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return sendSuccess(res, { status: "ready" });
  } catch {
    return sendError(res, 503, "NOT_READY", "Database connection failed");
  }
});
