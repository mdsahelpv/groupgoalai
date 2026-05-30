import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { logger } from "../utils/logger";
import { sendError } from "../utils/response";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public field?: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.field);
  }

  if (err instanceof ZodError) {
    const first = err.errors[0];
    return sendError(res, 400, "VALIDATION_ERROR", first.message, first.path.join("."));
  }

  if (err.name === "PayloadTooLargeError") {
    return sendError(res, 413, "PAYLOAD_TOO_LARGE", "Request body exceeds size limit");
  }

  if (err.name === "AbortError" || (err as any).code === "ECONNABORTED") {
    return sendError(res, 408, "REQUEST_TIMEOUT", "Request timed out");
  }

  if ((err as any).code === "ERR_ASSERTION") {
    return sendError(res, 400, "ASSERTION_ERROR", err.message);
  }

  logger.error({ err, requestId: req.requestId, path: req.path, method: req.method }, "Unhandled error");

  return sendError(res, 500, "INTERNAL_ERROR", "An unexpected error occurred");
}

export function errorHandlerFinal(err: Error, _req: Request, res: Response, _next: NextFunction) {
  logger.fatal({ err }, "Unhandled error in final handler — sending generic response");
  if (!res.headersSent) {
    return sendError(res, 500, "INTERNAL_ERROR", "An unexpected error occurred");
  }
}
