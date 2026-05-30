export interface ApiSuccessResponse<T> {
  data: T;
  meta?: {
    cursor: string | null;
    has_more: boolean;
  };
  errors?: null;
}

export interface ApiErrorResponse {
  data?: null;
  errors: Array<{
    code: string;
    message: string;
    field?: string;
    status: number;
  }>;
}

export interface PaginationParams {
  cursor?: string;
  limit: number;
}

export interface PaginationResult<T> {
  items: T[];
  cursor: string | null;
  hasMore: boolean;
}

// Auth
export interface OtpSendRequest {
  phone: string;
  channel: "sms" | "whatsapp";
}

export interface OtpVerifyRequest {
  phone: string;
  code: string;
}

export interface AuthRefreshRequest {
  refresh_token: string;
}

export interface AuthTokens {
  token: string;
  refresh_token: string;
  user: {
    id: string;
    phone: string;
    display_name: string | null;
    is_new_user: boolean;
  };
}

// Users
export interface UserProfileResponse {
  id: string;
  phone: string;
  display_name: string | null;
  avatar_url: string | null;
  timezone: string;
  email: string | null;
  tone_profile_id: string | null;
  preferences: Record<string, any>;
  plan: string;
  created_at: Date;
  group_count: number;
  active_goal_count: number;
  completion_rate: number;
}

// Goals
export interface GoalResponse {
  id: string;
  group_id: string;
  group_name: string;
  title: string;
  description: string | null;
  deadline: Date | null;
  priority: string;
  status: string;
  progress: number;
  task_count: number;
  completed_task_count: number;
  my_task_count: number;
  goal_type: string;
  created_at: Date;
}

export interface GoalDetailResponse extends GoalResponse {
  state_machine: {
    id: string;
    current_state: string;
    transitions: any[];
  } | null;
  tasks: TaskItemResponse[];
  blocked_by: string[];
  nudges: NudgeSummary[];
  completed_at: Date | null;
}

export interface TaskItemResponse {
  id: string;
  title: string;
  assignee: { id: string; name: string } | null;
  status: string;
  depends_on: string[];
  priority: string;
  integration: any;
  completed_at: Date | null;
}

export interface NudgeSummary {
  id: string;
  type: string;
  status: string;
  effectiveness: number | null;
  sent_at: Date | null;
}

// Groups
export interface GroupResponse {
  id: string;
  display_name: string;
  platform: string;
  platform_group_id: string;
  language: string;
  goal_count: number;
  member_count: number;
  my_role: string;
  last_active_at: Date;
}

export interface GroupDetailResponse {
  id: string;
  display_name: string;
  platform: string;
  language: string;
  tone_profile: any;
  goals: any[];
  members: any[];
  settings: any;
}

// Tasks
export interface TaskResponse {
  id: string;
  title: string;
  assignee: { id: string; name: string } | null;
  status: string;
  priority: string;
  depends_on: string[];
  integration: any;
  completed_at: Date | null;
}

// Nudges
export interface NudgeResponse {
  id: string;
  goal_id: string;
  goal_title: string;
  nudge_type: string;
  channel: string;
  content: string;
  status: string;
  effectiveness: number | null;
  sent_at: Date | null;
  read_at: Date | null;
  clicked_at: Date | null;
}
