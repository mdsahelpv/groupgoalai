import { describe, it, expect } from "vitest";
import { classifyIntentKeyword } from "../../../src/engine/intent-classifier";

describe("IntentClassifier", () => {
  it("detects GOAL_CREATION intent", () => {
    const result = classifyIntentKeyword("Let's create a new goal to plan our trip");
    expect(result).toBe("GOAL_CREATION");
  });

  it("detects TASK_STATUS intent", () => {
    const result = classifyIntentKeyword("How is the project going?");
    expect(result).toBe("TASK_STATUS");
  });

  it("detects TASK_COMPLETE intent", () => {
    const result = classifyIntentKeyword("I just finished the design");
    expect(result).toBe("TASK_COMPLETE");
  });

  it("detects CHECK_IN intent", () => {
    const result = classifyIntentKeyword("Just checking in, how are we doing?");
    expect(result).toBe("CHECK_IN");
  });

  it("detects DELEGATION intent", () => {
    const result = classifyIntentKeyword("Can you take the lead on this?");
    expect(result).toBe("DELEGATION");
  });

  it("returns null for unrecognized intent", () => {
    const result = classifyIntentKeyword("The weather is nice today");
    expect(result).toBeNull();
  });

  it("is case insensitive", () => {
    const result = classifyIntentKeyword("CREATE GOAL for our roadmap");
    expect(result).toBe("GOAL_CREATION");
  });

  it("returns null for empty input", () => {
    const result = classifyIntentKeyword("");
    expect(result).toBeNull();
  });
});
