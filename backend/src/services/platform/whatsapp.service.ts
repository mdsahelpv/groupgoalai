import { env } from "../../config/env";
import { logger } from "../../utils/logger";

export async function sendMessage(to: string, body: string): Promise<{ success: boolean; platformMsgId?: string; error?: string }> {
  if (!env.TWILIO_ACCOUNT_SID || !env.WHATSAPP_PHONE_NUMBER) {
    return { success: false, error: "Twilio not configured" };
  }

  try {
    const twilio = await import("twilio");
    const client = twilio.default(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
    const msg = await client.messages.create({
      from: `whatsapp:${env.WHATSAPP_PHONE_NUMBER}`,
      to: `whatsapp:${to}`,
      body,
    });
    return { success: true, platformMsgId: msg.sid };
  } catch (err: any) {
    logger.error({ err }, "WhatsApp message send failed");
    return { success: false, error: err.message };
  }
}

export async function sendTemplate(to: string, templateName: string, variables: Record<string, string>) {
  if (!env.TWILIO_ACCOUNT_SID || !env.WHATSAPP_PHONE_NUMBER) {
    return { success: false, error: "Twilio not configured" };
  }

  try {
    if (env.WHATSAPP_BSP === "twilio") {
      const twilio = await import("twilio");
      const client = twilio.default(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
      const msg = await client.messages.create({
        from: `whatsapp:${env.WHATSAPP_PHONE_NUMBER}`,
        to: `whatsapp:${to}`,
        contentSid: templateName,
        contentVariables: JSON.stringify(variables),
      });
      return { success: true, platformMsgId: msg.sid };
    }

    return { success: false, error: `Unsupported BSP: ${env.WHATSAPP_BSP}` };
  } catch (err: any) {
    logger.error({ err }, "WhatsApp template send failed");
    return { success: false, error: err.message };
  }
}
