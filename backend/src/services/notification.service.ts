// Outbound platform dispatch for nudges, check-ins, milestone alerts
// Dispatches via configured platform API (Twilio/Telegram/Slack/Discord)

import { env } from "../config/env";
import { logger } from "../utils/logger";
import { withCircuitBreaker } from "../utils/circuit-breaker";

type Platform = "whatsapp" | "telegram" | "slack" | "discord";

interface DispatchInput {
  platform: Platform;
  recipientId: string;
  content: string;
  goalTitle?: string;
}

interface DispatchResult {
  success: boolean;
  platformMsgId?: string;
  error?: string;
}

async function dispatchWhatsApp(to: string, body: string): Promise<DispatchResult> {
  if (!env.TWILIO_ACCOUNT_SID || !env.WHATSAPP_PHONE_NUMBER) {
    return { success: false, error: "Twilio not configured" };
  }
  const twilio = await import("twilio");
  const client = twilio.default(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
  const msg = await client.messages.create({
    from: `whatsapp:${env.WHATSAPP_PHONE_NUMBER}`,
    to: `whatsapp:${to}`,
    body,
  });
  return { success: true, platformMsgId: msg.sid };
}

async function dispatchTelegram(chatId: string, body: string): Promise<DispatchResult> {
  if (!env.TELEGRAM_BOT_TOKEN) return { success: false, error: "Telegram bot not configured" };
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: body, parse_mode: "Markdown" }),
  });
  if (!res.ok) {
    const err = await res.text();
    return { success: false, error: `Telegram API error: ${err}` };
  }
  const data = await res.json() as any;
  return { success: true, platformMsgId: String(data.result?.message_id || "") };
}

async function dispatchSlack(userId: string, body: string): Promise<DispatchResult> {
  if (!env.SLACK_BOT_TOKEN) return { success: false, error: "Slack bot not configured" };
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.SLACK_BOT_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ channel: userId, text: body, mrkdwn: true }),
  });
  if (!res.ok) {
    const err = await res.text();
    return { success: false, error: `Slack API error: ${err}` };
  }
  const data = await res.json() as any;
  return data.ok
    ? { success: true, platformMsgId: data.ts }
    : { success: false, error: data.error || "Slack API returned not ok" };
}

async function dispatchDiscord(channelId: string, body: string): Promise<DispatchResult> {
  if (!env.DISCORD_BOT_TOKEN) return { success: false, error: "Discord bot not configured" };
  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ content: body }),
  });
  if (!res.ok) {
    const err = await res.text();
    return { success: false, error: `Discord API error: ${err}` };
  }
  const data = await res.json() as any;
  return { success: true, platformMsgId: data.id };
}

const dispatchers: Record<Platform, (to: string, body: string) => Promise<DispatchResult>> = {
  whatsapp: dispatchWhatsApp,
  telegram: dispatchTelegram,
  slack: dispatchSlack,
  discord: dispatchDiscord,
};

export async function dispatchNudge(input: DispatchInput): Promise<DispatchResult> {
  const sender = dispatchers[input.platform];
  if (!sender) return { success: false, error: `Unknown platform: ${input.platform}` };

  return withCircuitBreaker(
    `notification:${input.platform}`,
    () => sender(input.recipientId, input.content),
    async () => ({ success: false, error: `Circuit open: ${input.platform}` })
  );
}

export async function dispatchGroupNotification(
  platform: Platform,
  channelId: string,
  content: string,
  goalTitle?: string
): Promise<DispatchResult> {
  const prefix = goalTitle ? `🎯 *${goalTitle}*\n\n` : "";
  return dispatchNudge({ platform, recipientId: channelId, content: prefix + content, goalTitle });
}
