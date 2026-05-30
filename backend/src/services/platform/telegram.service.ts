import { env } from "../../config/env";
import { logger } from "../../utils/logger";

export async function sendMessage(chatId: string, text: string, parseMode: "Markdown" | "HTML" = "Markdown") {
  if (!env.TELEGRAM_BOT_TOKEN) {
    return { success: false, error: "Telegram bot not configured" };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: parseMode }),
    });

    if (!res.ok) {
      const err = await res.text();
      return { success: false, error: `Telegram API error: ${err}` };
    }

    const data = await res.json() as any;
    return { success: true, platformMsgId: String(data.result?.message_id || "") };
  } catch (err: any) {
    logger.error({ err }, "Telegram send message failed");
    return { success: false, error: err.message };
  }
}

export async function setWebhook(url: string) {
  if (!env.TELEGRAM_BOT_TOKEN) return { success: false, error: "Telegram bot not configured" };

  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, allowed_updates: ["message", "callback_query"] }),
  });

  const data = await res.json() as any;
  return { success: data.ok, error: data.description };
}

export async function getUpdates() {
  if (!env.TELEGRAM_BOT_TOKEN) return [];

  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getUpdates`);
  const data = await res.json() as any;
  return data.result || [];
}
