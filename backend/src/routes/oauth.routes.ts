import { Router } from "express";
import { env } from "../config/env";
import { prisma } from "../config/database";
import { authenticate } from "../middleware/auth";
import { sendSuccess, sendError } from "../utils/response";
import { logger } from "../utils/logger";

export const oauthRoutes = Router();
oauthRoutes.use(authenticate);

// ─── Slack OAuth ───────────────────────────────────

oauthRoutes.get("/slack/url", (_req, res) => {
  if (!env.SLACK_CLIENT_ID) {
    return sendError(res, 503, "OAUTH_NOT_CONFIGURED", "Slack OAuth not configured");
  }
  const url = `https://slack.com/oauth/v2/authorize?client_id=${env.SLACK_CLIENT_ID}&scope=users:read,channels:read,chat:write,commands&user_scope=chat:write`;
  return sendSuccess(res, { url });
});

oauthRoutes.post("/slack/callback", async (req, res, next) => {
  try {
    const { code } = req.body;
    if (!code) return sendError(res, 400, "VALIDATION_ERROR", "Authorization code required");

    const tokenRes = await fetch("https://slack.com/api/oauth.v2.access", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.SLACK_CLIENT_ID || "",
        client_secret: env.SLACK_CLIENT_SECRET || "",
        code,
      }),
    });
    const tokenData = await tokenRes.json() as any;
    if (!tokenData.ok) return sendError(res, 400, "OAUTH_FAILED", tokenData.error || "Slack auth failed");

    await prisma.user.update({
      where: { id: req.user!.sub },
      data: {
        platformIds: {
          ...((await prisma.user.findUnique({ where: { id: req.user!.sub } }).then(u => (u?.platformIds || {}) as any))),
          slack: tokenData.authed_user?.id || tokenData.bot_user_id,
        },
      },
    });

    logger.info({ userId: req.user!.sub, slackId: tokenData.authed_user?.id }, "Slack connected");
    return sendSuccess(res, { platform: "slack", connected: true });
  } catch (err) {
    next(err);
  }
});

// ─── Discord OAuth ─────────────────────────────────

oauthRoutes.get("/discord/url", (_req, res) => {
  if (!env.DISCORD_CLIENT_ID) {
    return sendError(res, 503, "OAUTH_NOT_CONFIGURED", "Discord OAuth not configured");
  }
  const url = `https://discord.com/api/v10/oauth2/authorize?client_id=${env.DISCORD_CLIENT_ID}&response_type=code&scope=identify+bot&permissions=2048`;
  return sendSuccess(res, { url });
});

oauthRoutes.post("/discord/callback", async (req, res, next) => {
  try {
    const { code } = req.body;
    if (!code) return sendError(res, 400, "VALIDATION_ERROR", "Authorization code required");

    const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.DISCORD_CLIENT_ID || "",
        client_secret: env.DISCORD_CLIENT_SECRET || "",
        grant_type: "authorization_code",
        code,
      }),
    });
    const tokenData = await tokenRes.json() as any;

    const userRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const discordUser = await userRes.json() as any;

    await prisma.user.update({
      where: { id: req.user!.sub },
      data: {
        platformIds: {
          ...((await prisma.user.findUnique({ where: { id: req.user!.sub } }).then(u => (u?.platformIds || {}) as any))),
          discord: discordUser.id,
        },
      },
    });

    logger.info({ userId: req.user!.sub, discordId: discordUser.id }, "Discord connected");
    return sendSuccess(res, { platform: "discord", connected: true });
  } catch (err) {
    next(err);
  }
});

// ─── Platform status ───────────────────────────────

oauthRoutes.get("/status", async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      select: { platformIds: true },
    });
    return sendSuccess(res, { platforms: (user?.platformIds || {}) as Record<string, string> });
  } catch (err) {
    next(err);
  }
});
