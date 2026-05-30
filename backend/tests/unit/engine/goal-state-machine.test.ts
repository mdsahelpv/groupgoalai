import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockStateMachine, createMockGoal, createMockTask, mockStateMachineId, mockGoalId, mockUserId, seedTestData } from "../../fixtures/mock-data";

// Mock Prisma
vi.mock("../../../src/config/database", () => ({
  prisma: {
    stateDefinition: {
      findUnique: vi.fn(),
    },
    stateMachineInstance: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    goal: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    task: {
      findMany: vi.fn(),
    },
    nudge: {
      updateMany: vi.fn(),
    },
  },
}));

import { prisma } from "../../../src/config/database";
import { transitionState, createStateMachine, evaluateAutoTransitions } from "../../../src/engine/goal-state-machine";

describe("Goal State Machine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createStateMachine", () => {
    it("creates a state machine instance for a valid goal type", async () => {
      const mockDef = createMockStateMachine().stateDefinition;
      (prisma.stateDefinition.findUnique as any).mockResolvedValue(mockDef);
      (prisma.stateMachineInstance.create as any).mockResolvedValue({ id: "new-id", currentState: "created" });

      const result = await createStateMachine(mockGoalId, "custom");
      expect(result.currentState).toBe("created");
      expect(prisma.stateDefinition.findUnique).toHaveBeenCalledWith({ where: { goalType: "custom" } });
    });

    it("throws for invalid goal type", async () => {
      (prisma.stateDefinition.findUnique as any).mockResolvedValue(null);
      await expect(createStateMachine(mockGoalId, "invalid" as any))
        .rejects.toThrow("No state definition for 'invalid'");
    });
  });

  describe("transitionState", () => {
    it("transitions from created to assigned successfully", async () => {
      const sm = createMockStateMachine();
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue(sm);
      (prisma.stateMachineInstance.update as any).mockResolvedValue({ ...sm, currentState: "assigned" });

      const result = await transitionState(mockStateMachineId, "assigned", "manual", mockUserId);
      expect(result.success).toBe(true);
      expect(result.fromState).toBe("created");
      expect(result.toState).toBe("assigned");
    });

    it("rejects invalid transitions", async () => {
      const sm = createMockStateMachine();
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue(sm);

      const result = await transitionState(mockStateMachineId, "completed", "manual", mockUserId);
      expect(result.success).toBe(false);
      expect(result.error).toContain("Invalid transition");
    });

    it("allows cancellation from any state", async () => {
      const sm = createMockStateMachine();
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue(sm);
      (prisma.stateMachineInstance.update as any).mockResolvedValue({ ...sm, currentState: "cancelled" });

      const result = await transitionState(mockStateMachineId, "cancelled", "manual", mockUserId);
      expect(result.success).toBe(true);
      expect(result.toState).toBe("cancelled");
    });

    it("handles missing instance", async () => {
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue(null);
      const result = await transitionState("nonexistent", "completed", "auto", "system");
      expect(result.success).toBe(false);
    });
  });

  describe("evaluateAutoTransitions", () => {
    it("auto-completes when all tasks are done", async () => {
      const sm = createMockStateMachine({ currentState: "assigned" });
      const tasks = [
        createMockTask({ status: "done" }),
        createMockTask({ id: "task-2", status: "done" }),
      ];
      const goal = createMockGoal({ stateMachine: sm, tasks });

      (prisma.goal.findUnique as any).mockResolvedValue(goal);
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue(sm);
      (prisma.stateMachineInstance.update as any).mockResolvedValue({ ...sm, currentState: "completed" });

      const results = await evaluateAutoTransitions(mockGoalId);
      expect(results.length).toBeGreaterThanOrEqual(1);
      expect(results[0].toState).toBe("completed");
    });

    it("transitions to blocked when a task is blocked", async () => {
      const sm = createMockStateMachine({ currentState: "in_progress", stateDefinition: { ...createMockStateMachine().stateDefinition, states: [{ name: "in_progress", allowedTransitions: ["blocked", "completed", "cancelled"], triggers: ["auto"] }] } });
      const tasks = [
        createMockTask({ status: "blocked" }),
        createMockTask({ status: "pending" }),
      ];
      const goal = createMockGoal({ stateMachine: sm, tasks });

      (prisma.goal.findUnique as any).mockResolvedValue(goal);
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue(sm);
      (prisma.stateMachineInstance.update as any).mockResolvedValue({ ...sm, currentState: "blocked" });

      const results = await evaluateAutoTransitions(mockGoalId);
      expect(results.some((r) => r.toState === "blocked")).toBe(true);
    });

    it("handles no state machine gracefully", async () => {
      (prisma.goal.findUnique as any).mockResolvedValue(createMockGoal({ stateMachine: null }));
      const results = await evaluateAutoTransitions(mockGoalId);
      expect(results).toEqual([]);
    });
  });
});
