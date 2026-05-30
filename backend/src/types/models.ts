export type GoalType = "travel" | "project" | "fitness" | "finance" | "event" | "custom";
export type GoalStatus = "active" | "completed" | "archived" | "expired";
export type TaskStatus = "pending" | "in_progress" | "blocked" | "done" | "skipped";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type NudgeType = "check_in" | "deadline_warning" | "milestone" | "encouragement";
export type NudgeStatus = "scheduled" | "sent" | "delivered" | "read" | "clicked" | "cancelled";
export type Platform = "whatsapp" | "telegram" | "slack" | "discord";
export type UserPlan = "free" | "pro";

export interface ToneAttributes {
  formality: number;
  enthusiasm: number;
  directness: number;
  humor: number;
  emoji_frequency: number;
  slang_terms: string[];
  common_phrases: string[];
}

export interface UserPreferences {
  nudge_schedule: "default" | "aggressive" | "gentle";
  quiet_hours_start: string;
  quiet_hours_end: string;
  max_daily_nudges: number;
  notification_channels: Platform[];
}

export interface GroupSettings {
  nudge_rules: {
    frequency: string;
    channel: string;
  };
  quiet_hours: {
    start: string;
    end: string;
  };
}

export interface ConsentPreferences {
  marketing_opt_in: boolean;
  data_sharing: boolean;
  ai_training_opt_in: boolean;
}
