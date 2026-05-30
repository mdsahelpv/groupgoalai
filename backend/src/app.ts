import express from "express";
import cors from "cors";
import helmet from "helmet";
import { requestId } from "./middleware/request-id";
import { errorHandler, errorHandlerFinal } from "./middleware/error-handler";
import { rateLimiter } from "./middleware/rate-limit";
import { idempotency } from "./middleware/idempotency";
import { authRoutes } from "./routes/auth.routes";
import { userRoutes } from "./routes/users.routes";
import { groupRoutes } from "./routes/groups.routes";
import { goalRoutes } from "./routes/goals.routes";
import { taskRoutes } from "./routes/tasks.routes";
import { nudgeRoutes } from "./routes/nudges.routes";
import { integrationRoutes } from "./routes/integrations.routes";
import { analyticsRoutes } from "./routes/analytics.routes";
import { whatsappWebhook } from "./routes/webhooks/whatsapp.routes";
import { telegramWebhook } from "./routes/webhooks/telegram.routes";
import { slackWebhook } from "./routes/webhooks/slack.routes";
import { discordWebhook } from "./routes/webhooks/discord.routes";
import { healthRoutes } from "./routes/health.routes";
import { voiceRoutes } from "./routes/voice.routes";
import { oauthRoutes } from "./routes/oauth.routes";
import { env } from "./config/env";

export function createApp() {
  const app = express();

  // ─── Security headers ─────────────────────────────
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:", "blob:"],
        connectSrc: ["'self'", "https://api.openai.com", "https://api.together.xyz"],
        frameSrc: ["'self'"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
      },
    },
    crossOriginEmbedderPolicy: { policy: "require-corp" },
    crossOriginOpenerPolicy: { policy: "same-origin" },
    crossOriginResourcePolicy: { policy: "same-origin" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  }));

  // ─── CORS ─────────────────────────────────────────
  app.use(cors({
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Idempotency-Key", "X-Request-ID", "X-Refresh-Token", "X-Api-Key"],
    exposedHeaders: ["X-Request-ID"],
    maxAge: 86400,
  }));

  // ─── Body parsing ─────────────────────────────────
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: true, limit: "100kb" }));

  // ─── Global middleware ────────────────────────────
  app.use(requestId);
  app.use(rateLimiter);

  // ─── Health (no auth, before idempotency) ─────────
  app.use("/health", healthRoutes);

  // ─── Webhooks (no auth, platform verification) ────
  app.use("/webhooks/whatsapp", whatsappWebhook);
  app.use("/webhooks/telegram", telegramWebhook);
  app.use("/webhooks/slack", slackWebhook);
  app.use("/webhooks/discord", discordWebhook);

  // ─── API routes (auth required, idempotency) ──────
  app.use("/api/v1/auth", authRoutes); // no auth
  app.use(idempotency);
  app.use("/api/v1/users", userRoutes);
  app.use("/api/v1/groups", groupRoutes);
  app.use("/api/v1/goals", goalRoutes);
  app.use("/api/v1/tasks", taskRoutes);
  app.use("/api/v1/nudges", nudgeRoutes);
  app.use("/api/v1/integrations", integrationRoutes);
  app.use("/api/v1/analytics", analyticsRoutes);
  app.use("/api/v1/voice", voiceRoutes);
  app.use("/api/v1/oauth", oauthRoutes);

  // ─── 404 handler ──────────────────────────────────
  app.use((_req, res) => {
    res.status(404).json({
      errors: [{ code: "NOT_FOUND", message: "The requested resource was not found", status: 404 }],
    });
  });

  // ─── Error handler (must be last) ─────────────────
  app.use(errorHandler);
  app.use(errorHandlerFinal);

  return app;
}
