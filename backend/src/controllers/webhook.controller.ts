import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { prisma } from "../config/database";
import { sendSuccess } from "../utils/response";

export async function handleWhatsApp(req: Request, res: Response, _next: NextFunction) {
  if (req.method === "GET") {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send("Verification failed");
  }

  logger.info({ body: req.body }, "WhatsApp webhook received");

  const entry = req.body?.entry?.[0];
  const change = entry?.changes?.[0];
  const message = change?.value?.messages?.[0];

  if (message) {
    const from = message.from;
    const text = message.text?.body || "";
    const msgId = message.id;

    logger.info({ from, text, msgId }, "WhatsApp message processed");
  }

  return sendSuccess(res, { status: "ok" });
}

export async function handleTelegram(req: Request, res: Response, _next: NextFunction) {
  logger.info({ body: req.body }, "Telegram webhook received");

  const message = req.body?.message;
  if (message) {
    const chatId = message.chat?.id;
    const text = message.text || "";
    const from = message.from?.id;

    logger.info({ chatId, from, text }, "Telegram message processed");
  }

  return sendSuccess(res, { status: "ok" });
}

export async function handleSlack(req: Request, res: Response, _next: NextFunction) {
  if (req.body?.type === "url_verification") {
    return res.json({ challenge: req.body.challenge });
  }

  logger.info({ body: req.body }, "Slack webhook received");

  if (req.body?.event) {
    const event = req.body.event;
    const { channel, text, user, type } = event;
    logger.info({ channel, user, type, text: text?.slice(0, 100) }, "Slack event processed");
  }

  return sendSuccess(res, { status: "ok" });
}

export async function handleDiscord(req: Request, res: Response, _next: NextFunction) {
  const signature = req.headers["x-signature-ed25519"] as string;
  const timestamp = req.headers["x-signature-timestamp"] as string;

  if (signature && timestamp && env.DISCORD_PUBLIC_KEY) {
    const rawBody = JSON.stringify(req.body);
    const isValid = verifyDiscordRequest(rawBody, signature, timestamp, env.DISCORD_PUBLIC_KEY);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid signature" });
    }
  }

  if (req.body?.type === 1) {
    return res.json({ type: 1 });
  }

  logger.info({ body: req.body }, "Discord interaction received");

  return sendSuccess(res, { status: "ok" });
}

function verifyDiscordRequest(body: string, signature: string, timestamp: string, publicKey: string): boolean {
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(publicKey, "hex"), format: "der", type: "spki" });
    const verify = crypto.createVerify("ed25519");
    verify.update(timestamp + body);
    return verify.verify(key, Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}
