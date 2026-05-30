import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { sendSuccess } from "../utils/response";
import * as integrationService from "../services/integration.service";

const searchSchema = z.object({
  origin: z.string().optional(),
  destination: z.string().optional(),
  departure_date: z.string().optional(),
  return_date: z.string().optional(),
  passengers: z.number().optional(),
  location: z.string().optional(),
  cuisine: z.string().optional(),
  date: z.string().optional(),
  time: z.string().optional(),
  party_size: z.number().optional(),
});

const executeSchema = z.object({
  action: z.string(),
  selection_id: z.string(),
  booking_details: z.record(z.any()).optional(),
  approval_token: z.string().optional(),
});

export async function searchProvider(req: Request, res: Response, next: NextFunction) {
  try {
    const provider = req.params.provider as string;
    const query = searchSchema.parse(req.body);
    const result = await integrationService.searchProvider(provider, query);
    return sendSuccess(res, result);
  } catch (err) { next(err); }
}

export async function executeAction(req: Request, res: Response, next: NextFunction) {
  try {
    const provider = req.params.provider as string;
    const data = executeSchema.parse(req.body);
    const result = await integrationService.executeProviderAction(
      provider, data.action, data.selection_id, data.booking_details, data.approval_token, req.body.task_id
    );
    return sendSuccess(res, result, 201);
  } catch (err) { next(err); }
}

export async function listProviders(_req: Request, res: Response, _next: NextFunction) {
  const providers = integrationService.getAvailableProviders();
  return sendSuccess(res, providers);
}
