import { describe, it, expect } from "vitest";
import { analyzeSentiment } from "../../../src/engine/sentiment-analyzer";

describe("SentimentAnalyzer", () => {
  it("classifies positive messages", () => {
    const result = analyzeSentiment("This is great work team! Love it!");
    expect(result.label).toBe("excited");
    expect(result.score).toBeGreaterThan(0.5);
  });

  it("classifies negative messages", () => {
    const result = analyzeSentiment("This is terrible. I hate it. Worst thing ever.");
    expect(result.label).toBe("negative");
    expect(result.score).toBeLessThan(0.5);
  });

  it("classifies frustrated messages with exclamation marks", () => {
    const result = analyzeSentiment("Ugh!! This is so frustrating!! Still not working!!");
    expect(result.label).toBe("frustrated");
  });

  it("classifies neutral messages", () => {
    const result = analyzeSentiment("The meeting is at 3pm tomorrow.");
    expect(result.label).toBe("neutral");
    expect(result.score).toBeCloseTo(0.5, 0);
  });

  it("detects excitement via emoji", () => {
    const result = analyzeSentiment("We finally finished! 🎉🔥");
    expect(result.label).toBe("excited");
  });

  it("returns emotion scores", () => {
    const result = analyzeSentiment("I love this! This is amazing work everyone!");
    expect(result.emotion_scores.joy).toBeGreaterThan(0.5);
    expect(result.emotion_scores.anger).toBe(0);
    expect(result.emotion_scores.fear).toBe(0);
  });

  it("handles empty input", () => {
    const result = analyzeSentiment("");
    expect(result.label).toBe("neutral");
    expect(result.score).toBe(0.5);
  });
});
