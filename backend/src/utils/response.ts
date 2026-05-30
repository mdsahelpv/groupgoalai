import { Response } from "express";

interface PaginationMeta {
  cursor: string | null;
  has_more: boolean;
}

interface ApiResponse<T> {
  data: T;
  meta?: PaginationMeta;
  errors?: null;
}

interface ApiError {
  code: string;
  message: string;
  field?: string;
  status: number;
}

interface ErrorResponse {
  data?: null;
  errors: ApiError[];
}

export function sendSuccess<T>(res: Response, data: T, status = 200, meta?: PaginationMeta) {
  const body: ApiResponse<T> = { data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

export function sendError(res: Response, status: number, code: string, message: string, field?: string) {
  const body: ErrorResponse = {
    errors: [{ code, message, field, status }],
  };
  return res.status(status).json(body);
}

export function sendValidationError(res: Response, errors: { field: string; message: string }[]) {
  const body: ErrorResponse = {
    errors: errors.map((e) => ({
      code: "VALIDATION_ERROR",
      message: e.message,
      field: e.field,
      status: 400,
    })),
  };
  return res.status(400).json(body);
}
