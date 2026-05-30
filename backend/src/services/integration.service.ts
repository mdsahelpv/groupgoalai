import { integrationHub } from "../integrations/integration-registry";
import { prisma } from "../config/database";
import { AppError } from "../middleware/error-handler";
import { logger } from "../utils/logger";

export async function searchProvider(provider: string, query: Record<string, any>) {
  const client = integrationHub[provider];
  if (!client) {
    throw new AppError(404, "NOT_FOUND", `Integration provider '${provider}' not found`);
  }

  const results = await client.search(query);
  return { provider, results };
}

export async function executeProviderAction(
  provider: string,
  action: string,
  selectionId: string,
  bookingDetails?: Record<string, any>,
  approvalToken?: string,
  taskId?: string
) {
  const client = integrationHub[provider];
  if (!client) {
    throw new AppError(404, "NOT_FOUND", `Integration provider '${provider}' not found`);
  }

  if (!approvalToken) {
    throw new AppError(400, "APPROVAL_REQUIRED", "Human approval token required");
  }

  const start = Date.now();
  const logEntry = taskId ? await prisma.integrationLog.create({
    data: {
      taskId,
      provider,
      action,
      request: { action, selectionId, bookingDetails },
    },
  }) : null;

  try {
    const result = await client.execute(action, selectionId, bookingDetails);

    if (logEntry) {
      await prisma.integrationLog.update({
        where: { id: logEntry.id },
        data: {
          status: "completed",
          response: result,
          latencyMs: Date.now() - start,
        },
      });
    }

    return { provider, status: "confirmed", confirmation: result };
  } catch (err: any) {
    if (logEntry) {
      await prisma.integrationLog.update({
        where: { id: logEntry.id },
        data: {
          status: "failed",
          response: { error: err.message },
          latencyMs: Date.now() - start,
        },
      });
    }
    throw err;
  }
}

export async function getIntegrationLogs(taskId: string) {
  return prisma.integrationLog.findMany({
    where: { taskId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
}

export function getAvailableProviders() {
  return Object.keys(integrationHub).map((key) => ({
    id: key,
    name: integrationHub[key].name,
  }));
}
