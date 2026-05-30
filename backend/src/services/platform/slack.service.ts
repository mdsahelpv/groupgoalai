import { env } from "../../config/env";
import { logger } from "../../utils/logger";

export async function sendMessage(channel: string, text: string) {
  if (!env.SLACK_BOT_TOKEN) {
    return { success: false, error: "Slack bot not configured" };
  }

  try {
    const res = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.SLACK_BOT_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel, text, mrkdwn: true }),
    });

    if (!res.ok) {
      const err = await res.text();
      return { success: false, error: `Slack API error: ${err}` };
    }

    const data = await res.json() as any;
    return data.ok
      ? { success: true, platformMsgId: data.ts }
      : { success: false, error: data.error || "Slack API returned not ok" };
  } catch (err: any) {
    logger.error({ err }, "Slack send message failed");
    return { success: false, error: err.message };
  }
}

export async function sendBlockMessage(channel: string, blocks: any[]) {
  if (!env.SLACK_BOT_TOKEN) {
    return { success: false, error: "Slack bot not configured" };
  }

  try {
    const res = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.SLACK_BOT_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel, blocks, mrkdwn: true }),
    });

    const data = await res.json() as any;
    return data.ok
      ? { success: true, platformMsgId: data.ts }
      : { success: false, error: data.error };
  } catch (err: any) {
    logger.error({ err }, "Slack block message failed");
    return { success: false, error: err.message };
  }
}
