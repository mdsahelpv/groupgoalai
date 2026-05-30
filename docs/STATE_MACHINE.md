# GroupGoalAI — Goal State Machine Specification

> Version: 1.0  
> Engine: Custom DAG-based state machine  
> Last Updated: May 2026

---

## 1. Overview

The goal state machine is a **deterministic DAG-based engine** that governs the lifecycle of every goal. Unlike a pure LLM pipeline (which is non-deterministic), the state machine ensures:

- **Determinism**: Given state + trigger, the next state is always the same
- **Auditability**: Every transition is logged with who/what triggered it
- **Safety**: Invalid transitions are rejected at the engine level
- **Automation**: Certain triggers automatically advance the goal (e.g., all tasks done → `pending_review`)

**Architecture**: LLM *suggests* transitions, the engine *enforces* them.

```
User: "mark flights as done"
  → Intent Classifier: TASK_COMPLETE
  → Task Service: mark task done
  → State Machine Engine: check if all tasks complete → auto-transition to "booking"
  → Log transition in StateMachineInstance.transitions[]
```

---

## 2. Core Concepts

### State
A named node in the goal lifecycle. Each goal type defines its own set of states.

### Transition
A directed edge from one state to another. Each transition has:
- `from_state`: current state
- `to_state`: target state
- `trigger`: the event that causes the transition
- `triggered_by`: user_id or "system" or "ai"
- `timestamp`: when it happened

### Trigger
An event that can cause a transition. Types:
- `manual` — user explicitly changes state
- `tasks_assigned` — all tasks have assignees
- `first_task_started` — first task moves to `in_progress`
- `all_done` — all tasks in goal are `done`
- `dependency_met` — a blocked task's dependencies are resolved
- `deadline_passed` — goal deadline exceeded (→ `expired`)
- `goal_met` — completion criteria satisfied
- `auto` — system-detected condition

### Guard
A condition that must be true for a transition to be valid. Examples:
- Can't transition to `completed` if any task is `pending`
- Can't transition to `in_progress` without at least one assignee
- Can't unblock a task if its `depends_on` tasks aren't `done`

---

## 3. State Definitions by Goal Type

### 3.1 Travel

```
                  ┌──────────┐
                  │ created  │
                  └────┬─────┘
                       │ manual
                       ▼
                  ┌──────────┐
           ┌──────│ planning │──────┐
           │      └────┬─────┘      │
           │           │ tasks_     │
           │           │ assigned   │
           │           ▼            │
           │      ┌──────────┐      │
           │      │ booking  │      │
           │      └────┬─────┘      │
           │           │ flights_   │
           │           │ booked     │
           │           ▼            │
           │      ┌──────────┐      │
           │      │confirmed │      │
           │      └────┬─────┘      │
           │           │ all_       │
           │           │ booked     │
           │           ▼            │
           │      ┌──────────┐      │
           │      │in_progress│     │
           │      └────┬─────┘      │
           │           │ trip_      │
           │           │ ended      │
           │           ▼            │
           │      ┌──────────┐      │
           └──────│completed │──────┘
                  └──────────┘

          ┌──────────┐
          │cancelled │  (reachable from any active state)
          └──────────┘
```

### 3.2 Project

```
                  ┌──────────┐
                  │ created  │
                  └────┬─────┘
                       │ manual
                       ▼
                  ┌──────────┐
           ┌──────│ scoping  │──────┐
           │      └────┬─────┘      │
           │           │ tasks_     │
           │           │ assigned   │
           │           ▼            │
           │      ┌──────────┐      │
           │  ┌───│in_progress│───┐ │
           │  │   └────┬─────┘   │ │
           │  │        │         │ │
           │  │  ┌─────▼─────┐   │ │
           │  │  │  blocked  │   │ │
           │  │  └─────┬─────┘   │ │
           │  │        │         │ │
           │  │  ┌─────▼─────┐   │ │
           │  └──│  review   │◄──┘ │
           │     └────┬─────┘      │
           │          │ approved   │
           │          ▼            │
           │     ┌──────────┐      │
           └─────│completed │──────┘
                 └──────────┘
```

### 3.3 Fitness

```
                  ┌──────────┐
                  │ created  │
                  └────┬─────┘
                       │ manual
                       ▼
                  ┌──────────┐
           ┌──────│  active  │──────┐
           │      └────┬─────┘      │
           │           │ streak_    │
           │           │ established│
           │           ▼            │
           │      ┌──────────┐      │
           │      │maintenanc│      │
           │      │  e       │      │
           │      └────┬─────┘      │
           │           │ goal_met   │
           │           ▼            │
           │      ┌──────────┐      │
           └──────│completed │──────┘
                  └──────────┘
```

### 3.4 Finance

```
created → planning → saving → completed
            │          │
            └──► cancelled ◄──┘
```

### 3.5 Event

```
created → planning → booking → confirmed → in_progress → completed
            │          │                      │
            └──► cancelled ◄──────────────────┘
```

### 3.6 Custom (Generic)

```
created → assigned → in_progress → completed
            │          │
            │     ┌────▼────┐
            │     │ blocked │
            │     └────┬────┘
            │          │
            └──► cancelled ◄──┘
```

---

## 4. Engine API

### 4.1 Core Interface

```typescript
interface StateMachineEngine {
  /**
   * Create a new state machine instance for a goal
   */
  create(goalId: string, goalType: GoalType): Promise<StateMachineInstance>;

  /**
   * Attempt a transition. Returns the new state or throws an error.
   */
  transition(
    instanceId: string,
    trigger: TransitionTrigger,
    triggeredBy: string  // user_id | "system" | "ai"
  ): Promise<TransitionResult>;

  /**
   * Get valid transitions from the current state
   */
  getValidTransitions(instanceId: string): Promise<string[]>;

  /**
   * Check if a specific transition is valid
   */
  canTransition(instanceId: string, targetState: string): Promise<GuardResult>;

  /**
   * Auto-transition based on task/condition changes
   */
  evaluateAutoTransitions(goalId: string): Promise<TransitionResult[]>;
}

type TransitionResult = {
  success: boolean;
  fromState: string;
  toState: string;
  trigger: string;
  triggeredBy: string;
  timestamp: Date;
  error?: string;
};

type GuardResult = {
  allowed: boolean;
  reason?: string;
};
```

### 4.2 Transition Rules

| Condition | Guard Check | Action |
|-----------|-------------|--------|
| All tasks complete | `tasks.every(t => t.status === 'done')` | Auto-transition to `completed` |
| Any task blocked >24h | `tasks.some(t => t.status === 'blocked' && t.updatedAt < now - 24h)` | Alert group, set goal to `blocked` |
| Deadline passed | `goal.deadline < now && goal.status !== 'completed'` | Auto-transition to `expired` |
| No assignees on any task | `tasks.every(t => t.assigneeId === null)` | Block transition to `in_progress` |
| Dependencies incomplete | `task.dependsOn.some(depId => taskMap.get(depId).status !== 'done')` | Set task to `blocked`, not `in_progress` |

### 4.3 State Machine Validation Rules

```typescript
// Transition Validation
const VALIDATION_RULES = {
  "completed": {
    guards: [
      { check: (goal) => goal.tasks.every(t => t.status === "done"), error: "All tasks must be completed" },
      { check: (goal) => goal.tasks.length > 0, error: "Goal must have at least one task" },
    ],
    sideEffects: [
      { action: "calculate_progress_stats" },
      { action: "send_celebration" },
      { action: "archive_goal" },
    ],
  },
  "cancelled": {
    guards: [
      { check: (goal) => goal.status !== "completed", error: "Cannot cancel a completed goal" },
    ],
    sideEffects: [
      { action: "notify_members" },
      { action: "cancel_scheduled_nudges" },
      { action: "refund_any_pending_bookings" },
    ],
  },
  "blocked": {
    guards: [
      { check: (goal) => goal.tasks.some(t => t.status === "blocked"), error: "No tasks are blocked" },
    ],
    sideEffects: [
      { action: "notify_assignees_of_blockers" },
      { action: "escalate_to_admin_if_48h" },
    ],
  },
};
```

---

## 5. Trigger Conditions

### 5.1 Manual Triggers
Triggered by user action in chat or dashboard.

| Trigger | Source | Example |
|---------|--------|---------|
| `manual` | User command | "Start working on this goal" |
| `skip_task` | User command | "Skip this task, it's not needed" |
| `reassign` | User command | "Assign flights to Alex" |

### 5.2 Automated Triggers
Triggered by the system when conditions are met. Evaluated after every task state change.

| Trigger | Condition | Target State |
|---------|-----------|-------------|
| `tasks_assigned` | Every task has an assignee | `assigned` → `in_progress` |
| `first_task_started` | First task moves to `in_progress` | `assigned` → `in_progress` |
| `all_done` | All tasks are `done` | → `completed` (or `review` for projects) |
| `dependency_met` | Blocked task's dependencies resolved | `blocked` → `in_progress` |
| `deadline_passed` | `now > goal.deadline` | → `expired` |
| `blocker_detected` | Task blocked > 24 hours | → `blocked` |
| `trip_started` | Goal type=travel, deadline reached | `confirmed` → `in_progress` |
| `trip_ended` | Goal type=travel, deadline+end passed | `in_progress` → `completed` |

### 5.3 AI-Suggested Triggers
LLM may suggest transitions, but the engine validates and enforces.

| Trigger | LLM Input | Engine Validation |
|---------|-----------|-------------------|
| `ai_suggest_complete` | "I think this goal is done" | Check all tasks complete |
| `ai_suggest_block` | "Jordan is stuck on the visa paperwork" | Check task is actually blocked >4h |
| `ai_suggest_cancel` | "Group decided to cancel the trip" | Require admin confirmation |

---

## 6. Side Effects

Each transition can trigger side effects — actions beyond the state change.

| Side Effect | Description | Triggered By |
|-------------|-------------|-------------|
| `calculate_progress_stats` | Compute completion %, avg task lag, nudge effectiveness | `completed` |
| `send_celebration` | Generate celebration message + confetti in dashboard | `completed` |
| `archive_goal` | Move goal to read-only archive (purgable after 1yr) | `completed`, `cancelled`, `expired` |
| `notify_members` | Send group DM about state change | All transitions |
| `cancel_scheduled_nudges` | Remove pending nudges for this goal | `cancelled`, `completed` |
| `refund_any_pending_bookings` | Cancel any integration bookings made | `cancelled` |
| `escalate_to_admin_if_48h` | Alert enterprise admin of stuck goal | `blocked` |
| `update_parent_goal_progress` | If goal is sub-goal, update parent progress | All task changes |

---

## 7. Implementation (Pseudocode)

```typescript
class GoalStateMachine {
  constructor(
    private stateDefs: Map<string, StateDefinition>,
    private goalRepo: GoalRepository,
    private taskRepo: TaskRepository,
    private nudgeService: NudgeService
  ) {}

  async transition(
    instanceId: string,
    trigger: TransitionTrigger,
    triggeredBy: string
  ): Promise<TransitionResult> {
    const instance = await this.getOrThrow(instanceId);
    const stateDef = this.stateDefs.get(instance.stateDefinitionId);
    const currentState = instance.currentState;
    const allowedTransitions = this.getTransitionsForState(stateDef, currentState);

    // Find the matching transition
    const transition = allowedTransitions.find(t =>
      t.targetState === trigger.targetState && t.trigger === trigger.type
    );

    if (!transition) {
      return {
        success: false,
        fromState: currentState,
        toState: currentState,
        error: `Invalid transition: ${currentState} → ${trigger.targetState} via ${trigger.type}`,
      };
    }

    // Evaluate guards
    const guardResult = await this.evaluateGuards(transition.guards, instance.goalId);
    if (!guardResult.allowed) {
      return {
        success: false,
        fromState: currentState,
        toState: trigger.targetState,
        error: guardResult.reason,
      };
    }

    // Execute transition
    const transitionRecord = {
      fromState: currentState,
      toState: trigger.targetState,
      trigger: trigger.type,
      triggeredBy,
      timestamp: new Date(),
    };

    const updatedInstance = await this.goalRepo.updateStateMachine(instanceId, {
      currentState: trigger.targetState,
      transitions: { push: transitionRecord },
    });

    // Execute side effects
    await this.executeSideEffects(transition.sideEffects, instance.goalId);

    return {
      success: true,
      fromState: currentState,
      toState: trigger.targetState,
      trigger: trigger.type,
      triggeredBy,
      timestamp: transitionRecord.timestamp,
    };
  }

  private async evaluateGuards(
    guards: Guard[],
    goalId: string
  ): Promise<GuardResult> {
    const goal = await this.goalRepo.findById(goalId);
    const tasks = await this.taskRepo.findByGoal(goalId);

    for (const guard of guards) {
      const passed = await guard.check({ goal, tasks });
      if (!passed) {
        return { allowed: false, reason: guard.error };
      }
    }
    return { allowed: true };
  }

  private async executeSideEffects(
    effects: SideEffect[],
    goalId: string
  ): Promise<void> {
    for (const effect of effects) {
      switch (effect.action) {
        case "send_celebration":
          await this.sendCelebration(goalId);
          break;
        case "cancel_scheduled_nudges":
          await this.nudgeService.cancelPending(goalId);
          break;
        // ... other side effects
      }
    }
  }
}
```

---

## 8. Error Codes

| Code | Message | Scenario |
|------|---------|----------|
| `INVALID_TRANSITION` | "Cannot transition from {state} to {target} via {trigger}" | Transition not in allowed list |
| `GUARD_FAILED` | "{guard.error}" | Guard condition not met |
| `GOAL_ALREADY_COMPLETED` | "Goal is already completed" | Tried to transition completed goal |
| `DEADLINE_PASSED` | "Goal deadline has passed" | Tried to modify expired goal |
| `INSTANCE_NOT_FOUND` | "State machine instance not found" | Invalid instanceId |
| `CIRCULAR_DEPENDENCY` | "Task dependency would create a cycle" | DAG validation failed on task create |
