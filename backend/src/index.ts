import "dotenv/config";
import http from "http";
import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { prisma } from "./config/database";
import { redis, connectRedis } from "./config/redis";
import { initWebSocket } from "./websocket";
import { startWorkers, stopWorkers } from "./queue";

async function main() {

  // ─── Create Express app ───────────────────────────
  const app = createApp();
  const server = http.createServer(app);

  // ─── Connect to Redis (non-blocking) ──────────────
  await connectRedis();

  // ─── Initialize WebSocket ─────────────────────────
  initWebSocket(server);

  // ─── Start background workers ─────────────────────
  if (env.ENABLE_NUDGE_SCHEDULER) {
    await startWorkers();
  }

  // ─── Test database connection ─────────────────────
  try {
    await prisma.$connect();
    logger.info("Database connected");
  } catch (err) {
    logger.fatal({ err }, "Database connection failed");
    process.exit(1);
  }

  // ─── Start HTTP server ────────────────────────────
  server.listen(env.PORT, () => {
    logger.info({
      port: env.PORT,
      env: env.NODE_ENV,
      nodeVersion: process.version,
      platform: process.platform,
    }, "API server started");
  });

  // ─── Graceful shutdown ────────────────────────────
  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Shutting down gracefully");

    server.close(async () => {
      await stopWorkers();
      await prisma.$disconnect();
      await redis.quit();
      logger.info("Shutdown complete");
      process.exit(0);
    });

    // Force exit after 10s
    setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, 10000);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  process.on("unhandledRejection", (reason, promise) => {
    logger.error({ reason, promise }, "Unhandled rejection");
  });

  process.on("uncaughtException", (err) => {
    logger.fatal({ err, message: err.message, stack: err.stack }, "Uncaught exception");
    process.exit(1);
  });
}

main();
