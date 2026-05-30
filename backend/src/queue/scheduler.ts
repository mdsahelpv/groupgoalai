import { nudgeQueue, toneQueue, purgeQueue } from "../config/queue";
import { logger } from "../utils/logger";

export async function registerCronJobs() {
  logger.info("Registering cron job schedules");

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

  await nudgeQueue.upsertJobScheduler("digest-weekly", {
    pattern: "0 9 * * 1",
    tz: "UTC",
  }, {
    name: "weekly-digest",
    data: { type: "weekly" },
  });

  logger.info("All cron jobs registered");
}

export async function unregisterAllCrons() {
  await Promise.all([
    nudgeQueue.removeJobScheduler("nudge-every-hour"),
    toneQueue.removeJobScheduler("tone-embed-nightly"),
    purgeQueue.removeJobScheduler("data-purge-daily"),
    nudgeQueue.removeJobScheduler("digest-weekly"),
  ]);
  logger.info("All cron jobs unregistered");
}
