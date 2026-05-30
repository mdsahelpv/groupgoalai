import { Router, Request, Response } from "express";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { sendSuccess } from "../../utils/response";
import crypto from "crypto";
import { orchestrateMessage } from "../../services/message-orchestrator.service";

export const slackWebhook = Router();

function verifySlackSignature(req: Request): boolean {
  const signature = req.headers["x-slack-signature"] as string;
  const timestamp = req.headers["x-slack-request-timestamp"] as string;
  if (!signature || !timestamp || !env.SLACK_SIGNING_SECRET) return false;
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(timestamp, 10)) > 300) return false;
  const sigBase = `v0:${timestamp}:${JSON.stringify(req.body)}`;
  const mySig = `v0=${crypto.createHmac("sha256", env.SLACK_SIGNING_SECRET).update(sigBase).digest("hex")}`;
  return crypto.timingSafeEqual(Buffer.from(mySig), Buffer.from(signature));
}

slackWebhook.post("/", (req: Request, res: Response) => {
  if (!verifySlackSignature(req)) return res.status(401).send("Invalid signature");

  const { type, challenge, event } = req.body;
  if (type === "url_verification") return res.json({ challenge });

  if (event && event.type === "message" && !event.subtype && event.text) {
    const userId = event.user;
    const channelId = event.channel;
    const text = event.text;
    const isDM = event.channel_type === "im";

    orchestrateMessage({
      platform: "slack",
      platformUserId: userId,
      platformGroupId: isDM ? undefined : channelId,
      text,
      displayName: event.user_profile?.display_name || event.user,
    });
  }

  return sendSuccess(res, { status: "ok" });
});

slackWebhook.post("/commands", (req: Request, res: Response) => {
  const { command, text, user_id, channel_id } = req.body;
  logger.info({ command, text, user_id, channel_id }, "Slash command received");

  const synthetic = command === "/goal" ? `set a goal: ${text || ""}` : "help";
  orchestrateMessage({
    platform: "slack",
    platformUserId: user_id,
    platformGroupId: channel_id,
    text: synthetic,
    displayName: user_id,
  });

  return res.json({ response_type: "ephemeral", text: "⏳ Processing your request..." });
});
