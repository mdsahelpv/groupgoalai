export type GoalType = "travel" | "project" | "fitness" | "finance" | "event" | "custom";
export type GoalStatus = "active" | "completed" | "archived" | "expired";
export type TaskStatus = "pending" | "in_progress" | "blocked" | "done" | "skipped";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type Platform = "whatsapp" | "telegram" | "slack" | "discord";

export interface ToneAttributes {
  formality: number; enthusiasm: number; directness: number;
  humor: number; emoji_frequency: number;
  slang_terms: string[]; common_phrases: string[];
}

export interface UserPreferences {
  nudge_schedule: "default" | "aggressive" | "gentle";
  quiet_hours_start: string; quiet_hours_end: string;
  max_daily_nudges: number; notification_channels: Platform[];
}
