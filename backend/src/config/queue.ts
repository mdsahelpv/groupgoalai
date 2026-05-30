import { Queue, Worker } from "bullmq";
import { bullRedis } from "./redis";
import { logger } from "../utils/logger";

export const nudgeQueue = new Queue("nudges", {
  connection: bullRedis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: { age: 3600 * 24 },
    removeOnFail: { age: 3600 * 24 * 7 },
  },
});

export const toneQueue = new Queue("tone-embed", {
  connection: bullRedis,
  defaultJobOptions: {
    attempts: 2,
    removeOnComplete: { age: 3600 * 24 },
  },
});

export const purgeQueue = new Queue("data-purge", {
  connection: bullRedis,
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: { age: 3600 },
  },
});

export async function scheduleRecurringJobs() {
  await nudgeQueue.upsertJobScheduler("nudge-every-hour", {
    pattern: "0 * * * *",
    tz: "UTC",
  }, {
    name: "process-nudges",
    data: { type: "hourly" },
  });

  await toneQueue.upsertJobScheduler("tone-embed-nightly", {
    pattern: "0 3 * * *",
    tz: "UTC",
  }, {
    name: "re-embed-tones",
    data: { type: "daily" },
  });

  await purgeQueue.upsertJobScheduler("data-purge-daily", {
    pattern: "0 3 * * *",
    tz: "UTC",
  }, {
    name: "purge-expired",
    data: { type: "daily" },
  });

  logger.info("Recurring jobs scheduled");
}
