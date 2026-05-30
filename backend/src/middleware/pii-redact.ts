import { Request, Response, NextFunction } from "express";

const PII_PATTERNS = [
  /\b\d{3}-\d{2}-\d{4}\b/g,
  /\b\d{16}\b/g,
  /\b\d{3}\s?\d{3}\s?\d{4}\b/g,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
];

export function piiRedact(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body.content === "string") {
    let content = req.body.content;
    for (const pattern of PII_PATTERNS) {
      content = content.replace(pattern, "[REDACTED]");
    }
    req.body.content = content;
  }
  next();
}
