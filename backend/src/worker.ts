import "dotenv/config";
import { logger } from "./utils/logger";
import { prisma } from "./config/database";
import { redis, connectRedis } from "./config/redis";
import { startWorkers, stopWorkers } from "./queue";

async function main() {
  await connectRedis();

  try {
    await prisma.$connect();
    logger.info("Database connected");
  } catch (err) {
    logger.fatal({ err }, "Database connection failed");
    process.exit(1);
  }

  await startWorkers();
  logger.info("Worker process started");

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Shutting down worker");
    await stopWorkers();
    await prisma.$disconnect();
    await redis.quit();
    process.exit(0);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => logger.error({ reason }, "Unhandled rejection"));
  process.on("uncaughtException", (err) => { logger.fatal({ err }, "Uncaught exception"); process.exit(1); });
}

main();
