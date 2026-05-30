import { Router, Request, Response } from "express";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { sendSuccess } from "../../utils/response";
import { orchestrateMessage } from "../../services/message-orchestrator.service";

export const telegramWebhook = Router();

telegramWebhook.post("/", async (req: Request, res: Response) => {
  try {
    const update = req.body;
    if (!update.message) return sendSuccess(res, { status: "ok" });

    const msg = update.message;
    const chatId = String(msg.chat.id);
    const fromId = String(msg.from?.id || chatId);
    const isGroup = msg.chat.type === "group" || msg.chat.type === "supergroup";
    const text = msg.text || "";

    logger.info({ chatId, fromId, text, isGroup }, "Telegram message received");

    if (text.startsWith("/")) {
      const commandMap: Record<string, string> = {
        "/start": "START", "/goal": "CREATE_GOAL", "/tasks": "LIST_TASKS",
        "/checkin": "CHECK_IN", "/progress": "CHECK_IN", "/help": "HELP",
      };
      const synthetic = commandMap[text.split(" ")[0]];
      if (synthetic) {
        const payload = synthetic === "CREATE_GOAL"
          ? `set a goal: ${text.replace("/goal", "").trim()}`
          : synthetic;
        orchestrateMessage({
          platform: "telegram",
          platformUserId: fromId,
          platformGroupId: isGroup ? chatId : undefined,
          text: payload,
          displayName: msg.from?.first_name,
        });
      }
      return sendSuccess(res, { status: "ok" });
    }

    orchestrateMessage({
      platform: "telegram",
      platformUserId: fromId,
      platformGroupId: isGroup ? chatId : undefined,
      text,
      displayName: msg.from?.first_name,
    });

    return sendSuccess(res, { status: "ok" });
  } catch (err) {
    logger.error({ err }, "Telegram webhook error");
    return sendSuccess(res, { status: "ok" });
  }
});
