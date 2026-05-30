import { logger } from "../utils/logger";
import { createNudgeWorker } from "./workers/nudge.worker";
import { createToneEmbedWorker } from "./workers/tone-embed.worker";
import { createDataPurgeWorker } from "./workers/data-purge.worker";
import { createDigestWorker } from "./workers/digest.worker";
import { scheduleRecurringJobs } from "../config/queue";
import { registerCronJobs } from "./scheduler";

let nudgeWorker: ReturnType<typeof createNudgeWorker> | null = null;
let toneWorker: ReturnType<typeof createToneEmbedWorker> | null = null;
let purgeWorker: ReturnType<typeof createDataPurgeWorker> | null = null;
let digestWorker: ReturnType<typeof createDigestWorker> | null = null;

export async function startWorkers() {
  logger.info("Starting background workers");

  try {
    nudgeWorker = createNudgeWorker();
    toneWorker = createToneEmbedWorker();
    purgeWorker = createDataPurgeWorker();
    digestWorker = createDigestWorker();

    await scheduleRecurringJobs();
    await registerCronJobs();
    logger.info("All workers started successfully");
  } catch (err) {
    logger.error({ err }, "Failed to start workers");
  }
}

export async function stopWorkers() {
  logger.info("Stopping workers");

  const workers = [nudgeWorker, toneWorker, purgeWorker, digestWorker].filter(Boolean);
  await Promise.all(workers.map((w) => w!.close()));

  logger.info("All workers stopped");
}
