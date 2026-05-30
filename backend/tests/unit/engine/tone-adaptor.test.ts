import { describe, it, expect, vi, beforeEach } from "vitest";

const mockLlmRouter = vi.fn();
vi.mock("../../../src/llm/router", () => ({ llmRouter: mockLlmRouter }));

vi.mock("../../../src/config/database", () => ({
  prisma: {
    toneProfile: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    group: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
    conversationMemory: { create: vi.fn() },
  },
}));

describe("Tone Adaptor", () => {
  let getGroupTone: any, getUserTone: any, updateToneFromMessage: any, buildToneContext: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await import("../../../src/engine/tone-adaptor");
    getGroupTone = mod.getGroupTone;
    getUserTone = mod.getUserTone;
    updateToneFromMessage = mod.updateToneFromMessage;
    buildToneContext = mod.buildToneContext;
  });

  it("getGroupTone returns null when no profile", async () => {
      const { prisma } = await import("../../../src/config/database");
    (prisma.group.findUnique as any).mockResolvedValue({ id: "grp-1", toneProfile: null });
    const result = await getGroupTone("grp-1");
    expect(result).toBeNull();
  });

  it("getGroupTone returns tone attributes", async () => {
      const { prisma } = await import("../../../src/config/database");
    (prisma.group.findUnique as any).mockResolvedValue({
      id: "grp-1",
      toneProfile: {
        formality: 0.5, enthusiasm: 0.8, directness: 0.6, humor: 0.7,
        emojiFrequency: 0.4, slangTerms: ["vibe"], commonPhrases: ["let's go"],
      },
    });
    const result = await getGroupTone("grp-1");
    expect(result?.formality).toBe(0.5);
    expect(result?.slang_terms).toEqual(["vibe"]);
  });

  it("updateToneFromMessage creates new profile if none exists", async () => {
      const { prisma } = await import("../../../src/config/database");
    (prisma.toneProfile.findUnique as any).mockResolvedValue(null);
    (prisma.toneProfile.create as any).mockResolvedValue({});

    await updateToneFromMessage("group", "grp-1", "Hello everyone! Let's go!! 🎉🎉");
    expect(prisma.toneProfile.create).toHaveBeenCalled();
  });

  it("updateToneFromMessage updates existing profile", async () => {
      const { prisma } = await import("../../../src/config/database");
    (prisma.toneProfile.findUnique as any).mockResolvedValue({
      id: "tp-1", formality: 0.5, enthusiasm: 0.5, emojiFrequency: 0.5, sampleCount: 5,
    });
    (prisma.toneProfile.update as any).mockResolvedValue({});

    await updateToneFromMessage("group", "grp-1", "Great job!! 🎉");
    expect(prisma.toneProfile.update).toHaveBeenCalled();
  });

  it("buildToneContext returns empty string for null", () => {
    expect(buildToneContext(null)).toBe("");
  });

  it("buildToneContext builds formatted context", () => {
    const result = buildToneContext({
      formality: 0.3, enthusiasm: 0.9, directness: 0.7, humor: 0.8,
      emoji_frequency: 0.6, slang_terms: ["slay"], common_phrases: ["no cap"],
    });
    expect(result).toContain("Formality: 0.3");
    expect(result).toContain("slay");
  });
});
