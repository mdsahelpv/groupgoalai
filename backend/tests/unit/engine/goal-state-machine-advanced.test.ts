import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../src/config/database", () => ({
  prisma: {
    goal: { findUnique: vi.fn(), update: vi.fn() },
    task: { findMany: vi.fn(), update: vi.fn(), create: vi.fn() },
    nudge: { updateMany: vi.fn() },
    group: { update: vi.fn() },
    stateDefinition: { findUnique: vi.fn() },
    stateMachineInstance: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    toneProfile: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    conversationMemory: { create: vi.fn(), findMany: vi.fn() },
    user: { findUnique: vi.fn() },
  },
}));

describe("Goal State Machine", () => {
  let createStateMachine: any, transitionState: any, evaluateAutoTransitions: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await import("../../../src/engine/goal-state-machine");
    createStateMachine = mod.createStateMachine;
    transitionState = mod.transitionState;
    evaluateAutoTransitions = mod.evaluateAutoTransitions;
  });

  describe("createStateMachine", () => {
    it("throws error for invalid goal type", async () => {
      const { prisma } = await import("../../../src/config/database");
      (prisma.stateDefinition.findUnique as any).mockResolvedValue(null);

      await expect(createStateMachine("goal-1", "invalid_type" as any)).rejects.toThrow();
    });

    it("creates state machine for valid goal type", async () => {
      const { prisma } = await import("../../../src/config/database");
      (prisma.stateDefinition.findUnique as any).mockResolvedValue({
        id: "def-1",
        goalType: "custom",
        states: [{ name: "created", allowedTransitions: ["assigned"] }],
      });
      (prisma.stateMachineInstance.create as any).mockResolvedValue({
        id: "sm-1",
        goalId: "goal-1",
        currentState: "created",
      });

      const result = await createStateMachine("goal-1", "custom");
      expect(result.currentState).toBe("created");
    });
  });

  describe("transitionState", () => {
    it("fails for instance not found", async () => {
      const { prisma } = await import("../../../src/config/database");
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue(null);

      const result = await transitionState("bad-id", "in_progress", "manual", "user-1");
      expect(result.success).toBe(false);
    });

    it("fails for invalid transition", async () => {
      const { prisma } = await import("../../../src/config/database");
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue({
        id: "sm-1",
        goalId: "goal-1",
        currentState: "created",
        stateDefinition: {
          states: [{ name: "created", allowedTransitions: ["assigned"] }],
        },
      });

      const result = await transitionState("sm-1", "completed", "manual", "user-1");
      expect(result.success).toBe(false);
      expect(result.error).toContain("Invalid transition");
    });
  });

  describe("evaluateAutoTransitions", () => {
    it("completes goal when all tasks done", async () => {
      const { prisma } = await import("../../../src/config/database");
      (prisma.goal.findUnique as any).mockResolvedValue({
        id: "goal-1",
        deadline: null,
        stateMachine: {
          id: "sm-1",
          currentState: "in_progress",
          stateDefinition: {
            states: [{ name: "in_progress", allowedTransitions: ["completed", "blocked"] }],
          },
        },
        tasks: [
          { id: "t-1", status: "done" },
          { id: "t-2", status: "done" },
        ],
      });
      (prisma.stateMachineInstance.findUnique as any).mockResolvedValue({
        id: "sm-1",
        goalId: "goal-1",
        currentState: "in_progress",
        transitions: [],
        stateDefinition: {
          states: [{ name: "in_progress", allowedTransitions: ["completed", "blocked"] }],
        },
      });
      (prisma.task.findMany as any).mockResolvedValue([
        { id: "t-1", status: "done" },
        { id: "t-2", status: "done" },
      ]);
      (prisma.stateMachineInstance.update as any).mockResolvedValue({});

      const results = await evaluateAutoTransitions("goal-1");
      expect(results.length).toBeGreaterThan(0);
    });
  });
});
