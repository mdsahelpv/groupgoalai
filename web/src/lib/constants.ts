export const ROUTES = {
  home: "/",
  login: "/login",
  verify: "/verify",
  callback: "/callback",
  dashboard: "/dashboard",
  goals: "/dashboard/goals",
  goalNew: "/dashboard/goals/new",
  tasks: "/dashboard/tasks",
  groups: "/dashboard/groups",
  groupNew: "/dashboard/groups/new",
  nudges: "/dashboard/nudges",
  analytics: "/dashboard/analytics",
  settings: "/dashboard/settings",
  settingsNotifications: "/dashboard/settings/notifications",
  settingsPrivacy: "/dashboard/settings/privacy",
} as const;

export const API_ENDPOINTS = {
  auth: { sendOtp: "/auth/otp/send", verifyOtp: "/auth/otp/verify", refresh: "/auth/refresh" },
  users: { me: "/users/me" },
  goals: { list: "/goals", detail: (id: string) => `/goals/${id}`, create: "/goals", decompose: "/goals/decompose", complete: (id: string) => `/goals/${id}/complete` },
  tasks: { list: (goalId: string) => `/goals/${goalId}/tasks`, create: (goalId: string) => `/goals/${goalId}/tasks`, update: (id: string) => `/tasks/${id}`, complete: (id: string) => `/tasks/${id}/complete` },
  groups: { list: "/groups", detail: (id: string) => `/groups/${id}`, create: "/groups", update: (id: string) => `/groups/${id}` },
  nudges: { list: "/nudges", effect: (id: string) => `/nudges/${id}/effect` },
  integrations: { search: (p: string) => `/integrations/${p}/search`, execute: (p: string) => `/integrations/${p}/execute` },
  analytics: { goals: "/analytics/goals", team: "/analytics/team" },
} as const;

export const FEATURE_FLAGS = {
  enableVoiceNotes: process.env.NEXT_PUBLIC_ENABLE_VOICE_NOTES === "true",
  enableAnalytics: process.env.NEXT_PUBLIC_ENABLE_ANALYTICS !== "false",
} as const;

export const GOAL_TYPES = ["travel", "project", "fitness", "finance", "event", "custom"] as const;
export const PRIORITIES = ["low", "medium", "high", "critical"] as const;
export const PLATFORMS = ["whatsapp", "telegram", "slack", "discord"] as const;
