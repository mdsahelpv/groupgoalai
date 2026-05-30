import { describe, it, expect, vi } from "vitest";
import { recordNudgeEffect } from "../../../src/services/nudge.service";

vi.mock("../../../src/config/database", () => ({
  prisma: {
    nudge: {
      update: vi.fn().mockResolvedValue({ id: "nudge-1", effectiveness: 1.0 }),
    },
  },
}));

describe("NudgeService", () => {
  it("records full effectiveness for task_completed", async () => {
    const result = await recordNudgeEffect("nudge-1", "task_completed");
    expect(result.effectiveness).toBe(1.0);
  });

  it("records partial effectiveness for task_started", async () => {
    const result = await recordNudgeEffect("nudge-1", "task_started");
    expect(result.effectiveness).toBe(0.7);
  });

  it("records snoozed effectiveness", async () => {
    const result = await recordNudgeEffect("nudge-1", "snoozed");
    expect(result.effectiveness).toBe(0.3);
  });

  it("records zero for dismissed", async () => {
    const result = await recordNudgeEffect("nudge-1", "dismissed");
    expect(result.effectiveness).toBe(0);
  });
});
