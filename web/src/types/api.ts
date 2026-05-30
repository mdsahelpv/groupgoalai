export interface ApiResponse<T> {
  data: T;
  meta?: { cursor: string | null; has_more: boolean };
}

export interface Goal {
  id: string; group_id: string; group_name: string; title: string;
  description: string | null; deadline: string | null; priority: string;
  status: string; progress: number; task_count: number; completed_task_count: number;
  my_task_count: number; goal_type: string; created_at: string;
}

export interface GoalDetail extends Goal {
  state_machine: { id: string; current_state: string; transitions: any[] } | null;
  tasks: Task[]; blocked_by: string[];
  nudges: { id: string; type: string; status: string; effectiveness: number | null; sent_at: string | null }[];
  completed_at: string | null;
}

export interface Task {
  id: string; title: string; description?: string;
  assignee: { id: string; name: string } | null;
  status: string; priority: string; depends_on: string[];
  integration: any | null; completed_at: string | null; goal_id?: string;
}

export interface Group {
  id: string; display_name: string; platform: string;
  platform_group_id: string; language: string; goal_count: number;
  member_count: number; my_role: string; last_active_at: string;
}

export interface GroupDetail {
  id: string; display_name: string; platform: string; language: string;
  tone_profile: any; goals: any[]; members: any[]; settings: any;
}

export interface Nudge {
  id: string; goal_id: string; goal_title: string; nudge_type: string;
  channel: string; content: string; status: string; effectiveness: number | null;
  sent_at: string | null; read_at: string | null; clicked_at: string | null;
}

export interface UserProfile {
  id: string; phone: string; display_name: string | null;
  avatar_url: string | null; timezone: string; email: string | null;
  role: string; tone_profile_id: string | null; preferences: Record<string, any>;
  plan: string; created_at: string; group_count: number;
  active_goal_count: number; completion_rate: number;
}
