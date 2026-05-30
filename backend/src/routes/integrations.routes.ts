import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth";
import { sendSuccess, sendError } from "../utils/response";
import { AppError } from "../middleware/error-handler";
import { integrationHub } from "../integrations/integration-registry";

export const integrationRoutes = Router();
integrationRoutes.use(authenticate);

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

integrationRoutes.post("/:provider/search", async (req, res, next) => {
  try {
    const provider = req.params.provider;
    const query = searchSchema.parse(req.body);

    if (!integrationHub[provider]) {
      throw new AppError(404, "NOT_FOUND", `Integration provider '${provider}' not found`);
    }

    const results = await integrationHub[provider].search(query);
    return sendSuccess(res, { provider, results });
  } catch (err) {
    next(err);
  }
});

integrationRoutes.post("/:provider/execute", async (req, res, next) => {
  try {
    const provider = req.params.provider;
    const data = executeSchema.parse(req.body);

    if (!integrationHub[provider]) {
      throw new AppError(404, "NOT_FOUND", `Integration provider '${provider}' not found`);
    }

    if (!data.approval_token) {
      return sendError(res, 400, "APPROVAL_REQUIRED", "Human approval token required");
    }

    const result = await integrationHub[provider].execute(data.action, data.selection_id, data.booking_details);
    return sendSuccess(res, { provider, status: "confirmed", confirmation: result }, 201);
  } catch (err) {
    next(err);
  }
});
