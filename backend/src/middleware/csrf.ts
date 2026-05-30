import { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { sendError } from "../utils/response";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.headers["origin"];
  const referer = req.headers["referer"];

  if (!origin && !referer) {
    if (req.method === "POST" && req.path.startsWith("/webhooks/")) {
      return next();
    }
    if (req.headers["authorization"]?.startsWith("Bearer ")) {
      return next();
    }
    return sendError(res, 403, "CSRF_REQUIRED", "Origin or Referer header required for state-changing requests");
  }

  const allowedOrigins = env.CORS_ORIGIN.split(",").map((s) => s.trim());
  const source = origin || referer || "";

  const isAllowed = allowedOrigins.some((allowed) => {
    if (allowed === "*") return true;
    return source.startsWith(allowed);
  });

  if (!isAllowed) {
    return sendError(res, 403, "CSRF_DENIED", "Request origin not allowed");
  }

  next();
}
