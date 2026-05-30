import { describe, it, expect, vi, beforeEach } from "vitest";
import { mockGoalId, mockGroupId, mockUserId } from "../../fixtures/mock-data";

vi.mock("../../../src/config/database", () => ({
  prisma: {
    group: { findUnique: vi.fn(), update: vi.fn() },
    goal: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
    task: { createMany: vi.fn(), findMany: vi.fn() },
  },
}));

vi.mock("../../../src/llm/router", () => ({
  llmRouter: vi.fn().mockResolvedValue({
    tasks: [
      { title: "Task 1", description: "Desc 1", priority: "high", estimated_days: 2, depends_on: [], assignee_role: "organizer", can_automate: false, integration_type: null },
      { title: "Task 2", description: "Desc 2", priority: "medium", estimated_days: 1, depends_on: [0], assignee_role: null, can_automate: true, integration_type: "google_flights" },
    ],
    estimated_total_days: 3,
    parallel_possible: false,
  }),
}));

vi.mock("../../../src/llm/prompts", () => ({
  buildDecomposePrompt: vi.fn().mockReturnValue("mock prompt"),
}));

import { prisma } from "../../../src/config/database";
import { createGoal, decomposeGoal, completeGoal } from "../../../src/services/goal.service";

describe("Goal Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createGoal", () => {
    it("creates a goal and decomposes it into tasks", async () => {
      (prisma.group.findUnique as any).mockResolvedValue({ id: mockGroupId, displayName: "Test Group" });
      (prisma.goal.create as any).mockResolvedValue({ id: mockGoalId, title: "Test Goal", status: "active", progress: 0 });
      (prisma.task.findMany as any).mockResolvedValue([]);

      const result = await createGoal({
        group_id: mockGroupId,
        title: "Test Goal",
        description: "A test",
        priority: "high",
        goal_type: "custom",
        creatorId: mockUserId,
        decompose: true,
      });

      expect(result.title).toBe("Test Goal");
      expect(prisma.goal.create).toHaveBeenCalled();
      expect(prisma.group.update).toHaveBeenCalled();
    });

    it("creates a goal without decomposition", async () => {
      (prisma.group.findUnique as any).mockResolvedValue({ id: mockGroupId });
      (prisma.goal.create as any).mockResolvedValue({ id: mockGoalId, title: "Test Goal", status: "active", progress: 0 });
      (prisma.task.findMany as any).mockResolvedValue([]);

      const result = await createGoal({
        group_id: mockGroupId,
        title: "Test Goal",
        description: "",
        priority: "medium",
        goal_type: "custom",
        creatorId: mockUserId,
        decompose: false,
      });

      expect(result.title).toBe("Test Goal");
    });

    it("throws on missing group", async () => {
      (prisma.group.findUnique as any).mockResolvedValue(null);
      await expect(createGoal({
        group_id: "nonexistent",
        title: "Test",
        priority: "medium",
        goal_type: "custom",
        creatorId: mockUserId,
        decompose: true,
      })).rejects.toThrow("Group not found");
    });
  });

  describe("decomposeGoal", () => {
    it("returns tasks from LLM", async () => {
      const tasks = await decomposeGoal("Plan a trip", "Details", "travel");
      expect(tasks.length).toBeGreaterThanOrEqual(2);
      expect(tasks[0].title).toBeTruthy();
    });

    it("throws when LLM fails", async () => {
      const { llmRouter } = await import("../../../src/llm/router");
      (llmRouter as any).mockRejectedValue(new Error("LLM failed"));

      await expect(decomposeGoal("Plan", "", "custom")).rejects.toThrow("LLM failed");
    });
  });

  describe("completeGoal", () => {
    it("completes a goal with all tasks done", async () => {
      (prisma.goal.findUnique as any).mockResolvedValue({
        id: mockGoalId,
        title: "Test",
        deadline: new Date("2026-07-01"),
        tasks: [
          { id: "t1", status: "done", completedAt: new Date() },
          { id: "t2", status: "done", completedAt: new Date() },
        ],
      });
      (prisma.goal.update as any).mockResolvedValue({ status: "completed", completedAt: new Date() });

      const result = await completeGoal(mockGoalId, mockUserId);
      expect(result.status).toBe("completed");
      expect(result.celebration).toBeDefined();
      expect(result.celebration.stats.total_tasks).toBe(2);
    });

    it("rejects completion with pending tasks", async () => {
      (prisma.goal.findUnique as any).mockResolvedValue({
        id: mockGoalId,
        tasks: [
          { id: "t1", status: "pending" },
          { id: "t2", status: "done" },
        ],
      });

      await expect(completeGoal(mockGoalId, mockUserId)).rejects.toThrow("Cannot complete");
    });

    it("throws on missing goal", async () => {
      (prisma.goal.findUnique as any).mockResolvedValue(null);
      await expect(completeGoal("nonexistent", mockUserId)).rejects.toThrow("Goal not found");
    });
  });
});
