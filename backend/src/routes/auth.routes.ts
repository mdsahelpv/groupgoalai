import { Router } from "express";
import { z } from "zod";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../config/database";
import { sendSuccess, sendError } from "../utils/response";
import { otpRateLimiter } from "../middleware/rate-limit";
import { AppError } from "../middleware/error-handler";
import * as authService from "../services/auth.service";

export const authRoutes = Router();

const phoneSchema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{1,14}$/, "Phone must be in E.164 format (+15551234567)"),
  channel: z.enum(["sms", "whatsapp"]).default("sms"),
});

const verifySchema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{1,14}$/),
  code: z.string().length(6),
});

authRoutes.post("/otp/send", otpRateLimiter, async (req, res, next) => {
  try {
    const { phone, channel } = phoneSchema.parse(req.body);
    const verifySid = await authService.sendOtp(phone, channel);
    return sendSuccess(res, { ok: true, verify_sid: verifySid });
  } catch (err) {
    next(err);
  }
});

authRoutes.post("/otp/verify", async (req, res, next) => {
  try {
    const { phone, code } = verifySchema.parse(req.body);
    const isValid = await authService.verifyOtp(phone, code);
    if (!isValid) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid verification code");
    }

    let user = await prisma.user.findUnique({ where: { phone } });
    const isNewUser = !user;

    if (!user) {
      user = await prisma.user.create({
        data: {
          phone,
          displayName: null,
          consentOptIn: true,
        },
      });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    const tokenPayload: Record<string, any> = { sub: user.id, phone: user.phone, plan: user.plan };
    const token = jwt.sign(tokenPayload, env.JWT_SECRET, { expiresIn: env.JWT_ACCESS_EXPIRY as any });
    const refreshToken = jwt.sign(tokenPayload, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRY as any });

    return sendSuccess(res, {
      token,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        phone: user.phone,
        display_name: user.displayName,
        is_new_user: isNewUser,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRoutes.post("/refresh", async (req, res, next) => {
  try {
    const { refresh_token } = z.object({
      refresh_token: z.string().min(10),
    }).parse(req.body);

    const payload = jwt.verify(refresh_token, env.JWT_REFRESH_SECRET) as any;
    const tokenPayload: Record<string, any> = { sub: payload.sub, phone: payload.phone, plan: payload.plan };
    const token = jwt.sign(tokenPayload, env.JWT_SECRET, { expiresIn: env.JWT_ACCESS_EXPIRY as any });
    const newRefresh = jwt.sign(tokenPayload, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRY as any });

    return sendSuccess(res, { token, refresh_token: newRefresh });
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) {
      return sendError(res, 401, "UNAUTHORIZED", "Invalid refresh token");
    }
    next(err);
  }
});
