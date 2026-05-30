import { Router, Request, Response } from "express";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { sendSuccess } from "../../utils/response";
import { orchestrateMessage } from "../../services/message-orchestrator.service";

export const whatsappWebhook = Router();

whatsappWebhook.get("/", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && token === env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    logger.info("WhatsApp webhook verified");
    return res.status(200).send(challenge);
  }
  return res.status(403).send("Verification failed");
});

whatsappWebhook.post("/", async (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (body.object === "whatsapp_business_account") {
      for (const entry of body.entry || []) {
        for (const change of entry.changes || []) {
          if (change.field !== "messages") continue;
          const contacts = change.value.contacts || [];
          for (const msg of change.value.messages || []) {
            if (msg.type === "text" && msg.text?.body) {
              orchestrateMessage({
                platform: "whatsapp",
                platformUserId: msg.from,
                text: msg.text.body,
                displayName: contacts[0]?.profile?.name,
              });
            }
          }
        }
      }
    }
    return sendSuccess(res, { status: "ok" });
  } catch (err) {
    logger.error({ err }, "WhatsApp webhook error");
    return sendSuccess(res, { status: "ok" });
  }
});
