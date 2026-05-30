import { Router, Request, Response } from "express";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { sendSuccess } from "../../utils/response";
import crypto from "crypto";
import { orchestrateMessage } from "../../services/message-orchestrator.service";

export const discordWebhook = Router();

function verifyDiscordSignature(req: Request, rawBody: string): boolean {
  const signature = req.headers["x-signature-ed25519"] as string;
  const timestamp = req.headers["x-signature-timestamp"] as string;
  if (!signature || !timestamp || !env.DISCORD_PUBLIC_KEY) return false;
  const message = `${timestamp}${rawBody}`;
  try {
    const key = crypto.createPublicKey({
      key: Buffer.from(env.DISCORD_PUBLIC_KEY, "hex"), format: "der", type: "spki",
    });
    return crypto.verify("ed25519", Buffer.from(message, "utf-8"), key, Buffer.from(signature, "hex"));
  } catch { return false; }
}

discordWebhook.post("/", (req: Request, res: Response) => {
  const rawBody = JSON.stringify(req.body);
  if (!verifyDiscordSignature(req, rawBody)) return res.status(401).json({ error: "Invalid signature" });

  const { type, data, member, channel_id } = req.body;

  if (type === 1) return res.json({ type: 1 });

  if (type === 2 && data) {
    const userId = member?.user?.id || "unknown";
    const commandName = data.name;
    const options = (data.options || []).map((o: any) => o.value).join(" ");

    const commandMap: Record<string, string> = {
      goal: `set a goal: ${options}`,
      tasks: "list tasks",
      checkin: "check in",
      progress: "check in",
    };

    orchestrateMessage({
      platform: "discord",
      platformUserId: userId,
      platformGroupId: channel_id,
      text: commandMap[commandName] || `help`,
      displayName: member?.user?.global_name || member?.user?.username,
    });

    const responses: Record<string, string> = {
      goal: "⏳ Creating your goal and breaking it into tasks...",
      tasks: "📋 Fetching your tasks...",
      checkin: "📊 Generating your check-in report...",
    };

    return res.json({
      type: 4,
      data: { content: responses[commandName] || "Processing...", flags: 64 },
    });
  }

  return sendSuccess(res, { status: "ok" });
});
