import { prisma } from "../config/database";
import { logger } from "../utils/logger";
import { AppError } from "../middleware/error-handler";

type GoalType = "travel" | "project" | "fitness" | "finance" | "event" | "custom";
type TransitionTrigger = "manual" | "tasks_assigned" | "first_task_started" | "all_done" | "dependency_met" | "deadline_passed" | "goal_met" | "auto";

interface TransitionRecord {
  fromState: string;
  toState: string;
  trigger: string;
  triggeredBy: string;
  timestamp: Date;
}

interface TransitionResult {
  success: boolean;
  fromState: string;
  toState: string;
  trigger: string;
  triggeredBy: string;
  timestamp: Date;
  error?: string;
  unblockedTasks?: string[];
}

export async function createStateMachine(goalId: string, goalType: GoalType) {
  const def = await prisma.stateDefinition.findUnique({ where: { goalType } });
  if (!def) {
    throw new AppError(400, "INVALID_GOAL_TYPE", `No state definition for '${goalType}'`);
  }

  const machine = await prisma.stateMachineInstance.create({
    data: {
      goalId,
      stateDefinitionId: def.id,
      currentState: "created",
      transitions: [],
    },
  });

  return machine;
}

function getAllowedTransitions(stateDef: any, currentState: string): string[] {
  const state = stateDef.states.find((s: any) => s.name === currentState);
  return state?.allowedTransitions || [];
}

export async function transitionState(
  instanceId: string,
  targetState: string,
  trigger: TransitionTrigger,
  triggeredBy: string
): Promise<TransitionResult> {
  const instance = await prisma.stateMachineInstance.findUnique({
    where: { id: instanceId },
    include: { stateDefinition: true },
  });

  if (!instance) {
    return {
      success: false,
      fromState: "unknown",
      toState: targetState,
      trigger,
      triggeredBy,
      timestamp: new Date(),
      error: "State machine instance not found",
    };
  }

  const allowed = getAllowedTransitions(instance.stateDefinition, instance.currentState);
  if (!allowed.includes(targetState)) {
    return {
      success: false,
      fromState: instance.currentState,
      toState: targetState,
      trigger,
      triggeredBy,
      timestamp: new Date(),
      error: `Invalid transition: ${instance.currentState} → ${targetState}`,
    };
  }

  const transition: TransitionRecord = {
    fromState: instance.currentState,
    toState: targetState,
    trigger,
    triggeredBy,
    timestamp: new Date(),
  };

  const transitions = [...(instance.transitions as any[]), transition];

  await prisma.stateMachineInstance.update({
    where: { id: instanceId },
    data: {
      currentState: targetState,
      transitions,
      updatedAt: new Date(),
    },
  });

  if (targetState === "completed") {
    await handleCompletionSideEffects(instance.goalId);
  }

  logger.info({
    goalId: instance.goalId,
    fromState: transition.fromState,
    toState: transition.toState,
    trigger,
  }, "State transition");

  return {
    success: true,
    fromState: transition.fromState,
    toState: transition.toState,
    trigger,
    triggeredBy,
    timestamp: transition.timestamp,
  };
}

export async function evaluateAutoTransitions(goalId: string): Promise<TransitionResult[]> {
  const results: TransitionResult[] = [];

  const goal = await prisma.goal.findUnique({
    where: { id: goalId },
    include: {
      stateMachine: { include: { stateDefinition: true } },
      tasks: true,
    },
  });

  if (!goal?.stateMachine) return results;

  const sm = goal.stateMachine;
  const tasks = goal.tasks;
  const allDone = tasks.length > 0 && tasks.every((t) => t.status === "done" || t.status === "skipped");
  const anyBlocked = tasks.some((t) => t.status === "blocked");

  if (allDone && sm.currentState !== "completed") {
    const r = await transitionState(sm.id, "completed", "all_done", "system");
    results.push(r);
  }

  if (anyBlocked && sm.currentState !== "blocked") {
    const allowed = getAllowedTransitions(sm.stateDefinition, sm.currentState);
    if (allowed.includes("blocked")) {
      const r = await transitionState(sm.id, "blocked", "auto", "system");
      results.push(r);
    }
  }

  const now = new Date();
  if (goal.deadline && goal.deadline < now && sm.currentState !== "completed" && sm.currentState !== "expired") {
    const allowed = getAllowedTransitions(sm.stateDefinition, sm.currentState);
    if (allowed.includes("expired")) {
      const r = await transitionState(sm.id, "expired", "deadline_passed", "system");
      results.push(r);
    }
  }

  return results;
}

async function handleCompletionSideEffects(goalId: string) {
  const { prisma } = await import("../config/database");

  const tasks = await prisma.task.findMany({ where: { goalId } });
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;

  await prisma.goal.update({
    where: { id: goalId },
    data: { progress: total > 0 ? done / total : 1.0, completedAt: new Date() },
  });

  await prisma.nudge.updateMany({
    where: { goalId, status: "scheduled" },
    data: { status: "cancelled" },
  });
}
