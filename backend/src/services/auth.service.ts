import { env } from "../config/env";
import { logger } from "../utils/logger";
import { AppError } from "../middleware/error-handler";

type OtpChannel = "sms" | "whatsapp";

export async function sendOtp(phone: string, channel: OtpChannel = "sms"): Promise<string> {
  if (!env.TWILIO_ACCOUNT_SID) {
    logger.warn({ phone }, "Twilio not configured — using dev OTP bypass");
    return "dev_bypass";
  }

  try {
    const twilio = await import("twilio");
    const client = twilio.default(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
    const verification = await client.verify.v2
      .services(env.TWILIO_VERIFY_SERVICE_SID!)
      .verifications.create({ to: phone, channel });

    return verification.sid;
  } catch (err: any) {
    logger.error({ err, phone }, "Failed to send OTP");
    throw new AppError(500, "OTP_SEND_FAILED", "Failed to send verification code");
  }
}

export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  if (!env.TWILIO_ACCOUNT_SID) {
    logger.warn("Twilio not configured — dev OTP bypass accepts code '123456'");
    return code === "123456";
  }

  try {
    const twilio = await import("twilio");
    const client = twilio.default(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
    const verificationCheck = await client.verify.v2
      .services(env.TWILIO_VERIFY_SERVICE_SID!)
      .verificationChecks.create({ to: phone, code });

    return verificationCheck.status === "approved";
  } catch (err: any) {
    logger.error({ err, phone }, "Failed to verify OTP");
    return false;
  }
}
