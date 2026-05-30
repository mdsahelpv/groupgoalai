import "express";

declare global {
  namespace Express {
    interface Request {
      user?: {
        sub: string;
        phone: string;
        plan: string;
      };
      requestId: string;
      idempotent: boolean;
    }
  }
}

export {};
