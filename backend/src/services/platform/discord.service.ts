import { env } from "../../config/env";
import { logger } from "../../utils/logger";

export async function sendMessage(channelId: string, content: string) {
  if (!env.DISCORD_BOT_TOKEN) {
    return { success: false, error: "Discord bot not configured" };
  }

  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    });

    if (!res.ok) {
      const err = await res.text();
      return { success: false, error: `Discord API error: ${err}` };
    }

    const data = await res.json() as any;
    return { success: true, platformMsgId: data.id };
  } catch (err: any) {
    logger.error({ err }, "Discord send message failed");
    return { success: false, error: err.message };
  }
}

export async function sendEmbed(channelId: string, embed: any) {
  if (!env.DISCORD_BOT_TOKEN) {
    return { success: false, error: "Discord bot not configured" };
  }

  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ embeds: [embed] }),
    });

    if (!res.ok) {
      const err = await res.text();
      return { success: false, error: `Discord API error: ${err}` };
    }

    const data = await res.json() as any;
    return { success: true, platformMsgId: data.id };
  } catch (err: any) {
    logger.error({ err }, "Discord embed send failed");
    return { success: false, error: err.message };
  }
}

export async function createThread(channelId: string, name: string, messageId: string) {
  if (!env.DISCORD_BOT_TOKEN) {
    return { success: false, error: "Discord bot not configured" };
  }

  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages/${messageId}/threads`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, auto_archive_duration: 1440 }),
    });

    if (!res.ok) {
      const err = await res.text();
      return { success: false, error: `Discord API error: ${err}` };
    }

    const data = await res.json() as any;
    return { success: true, threadId: data.id };
  } catch (err: any) {
    logger.error({ err }, "Discord create thread failed");
    return { success: false, error: err.message };
  }
}
