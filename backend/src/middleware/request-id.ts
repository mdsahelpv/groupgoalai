import { Request, Response, NextFunction } from "express";
import { v4 as uuid } from "uuid";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = (req.headers["x-request-id"] as string) || uuid();
  req.requestId = id;
  res.setHeader("x-request-id", id);
  next();
}
