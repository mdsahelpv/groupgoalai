export interface NudgeNewEvent {
  id: string;
  goal_id: string;
  type: string;
  content: string;
}

export interface GoalUpdatedEvent {
  goalId: string;
  status: string;
  title?: string;
  progress?: number;
}

export interface TaskCompletedEvent {
  id: string;
  goal_id: string;
  title: string;
  status: string;
}

export interface MilestoneReachedEvent {
  goalId: string;
  type: string;
  message: string;
  stats?: {
    total_tasks: number;
    completed_on_time: number;
    total_cost_saved: number;
    total_nudges_sent: number;
  };
}

export interface TypingEvent {
  userId: string;
  groupId: string;
  isTyping: boolean;
}

export interface NudgeReadEvent {
  nudgeId: string;
  userId: string;
}

export type ServerEvents = {
  "nudge:new": (data: NudgeNewEvent) => void;
  "goal:updated": (data: GoalUpdatedEvent) => void;
  "task:completed": (data: TaskCompletedEvent) => void;
  "milestone:reached": (data: MilestoneReachedEvent) => void;
  "typing": (data: TypingEvent) => void;
};

export type ClientEvents = {
  "nudge:read": (data: { nudgeId: string }) => void;
  "typing": (data: { groupId: string; isTyping: boolean }) => void;
  "join:group": (data: { groupId: string }) => void;
  "leave:group": (data: { groupId: string }) => void;
};
