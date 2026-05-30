import { z } from "zod";

export const phoneSchema = z.string().regex(/^\+[1-9]\d{1,14}$/, "Phone must be in E.164 format");

export const uuidSchema = z.string().uuid();

export const goalTypeSchema = z.enum(["travel", "project", "fitness", "finance", "event", "custom"]);

export const prioritySchema = z.enum(["low", "medium", "high", "critical"]);

export const taskStatusSchema = z.enum(["pending", "in_progress", "blocked", "done", "skipped"]);

export const platformSchema = z.enum(["whatsapp", "telegram", "slack", "discord"]);

export const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export const dateStringSchema = z.string().datetime().optional();

export const timezoneSchema = z.string().max(50).regex(/^[A-Za-z_\/]+$/);

export function sanitizeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + "...";
}
