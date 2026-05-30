import rateLimit from "express-rate-limit";

export const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.sub || req.ip || "unknown",
  message: {
    errors: [{
      code: "RATE_LIMITED",
      message: "Too many requests, please try again later",
      status: 429,
    }],
  },
});

export const otpRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  keyGenerator: (req) => req.body?.phone || req.ip || "unknown",
  message: {
    errors: [{ code: "RATE_LIMITED", message: "Too many OTP requests", status: 429 }],
  },
});

export const decomposeRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.user?.sub || req.ip || "unknown",
});
