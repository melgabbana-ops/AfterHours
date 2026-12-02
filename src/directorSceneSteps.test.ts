import { describe, expect, it } from "vitest";
import { DIRECTOR_SCENE_LIMITS } from "./directorSceneDraft";
import {
  addDirectorSceneStepLine,
  getDirectorSceneStepLines,
  moveDirectorSceneStepLine,
  removeDirectorSceneStepLine,
  updateDirectorSceneStepLine,
} from "./directorSceneSteps";

describe("Director's Room structured scene steps", () => {
  it("preserves individual lines and Windows line endings when reading a draft", () => {
    expect(getDirectorSceneStepLines("Arrival\r\nConfirm boundaries\r\nAftercare"))
      .toEqual(["Arrival", "Confirm boundaries", "Aftercare"]);
  });

  it("updates one step without changing the others", () => {
    expect(updateDirectorSceneStepLine("Arrival\nCheck in\nAftercare", 1, "Discuss boundaries"))
      .toBe("Arrival\nDiscuss boundaries\nAftercare");
  });

  it("does not update an invalid index or exceed the total character limit", () => {
    const fullDraft = "x".repeat(DIRECTOR_SCENE_LIMITS.stepsText);
    expect(updateDirectorSceneStepLine("One\nTwo", 8, "Changed")).toBe("One\nTwo");
    expect(updateDirectorSceneStepLine(fullDraft, 0, "x".repeat(DIRECTOR_SCENE_LIMITS.stepsText + 1)))
      .toBe(fullDraft);
  });

  it("moves a step up or down without changing its text", () => {
    expect(moveDirectorSceneStepLine("Arrival\nCheck in\nAftercare", 1, -1))
      .toBe("Check in\nArrival\nAftercare");
    expect(moveDirectorSceneStepLine("Arrival\nCheck in\nAftercare", 1, 1))
      .toBe("Arrival\nAftercare\nCheck in");
  });

  it("keeps the original draft when a move would leave the list", () => {
    expect(moveDirectorSceneStepLine("Arrival\nAftercare", 0, -1)).toBe("Arrival\nAftercare");
    expect(moveDirectorSceneStepLine("Arrival\nAftercare", 1, 1)).toBe("Arrival\nAftercare");
  });

  it("removes only the selected step and leaves an editable empty row when the last step is removed", () => {
    expect(removeDirectorSceneStepLine("Arrival\nCheck in\nAftercare", 1))
      .toBe("Arrival\nAftercare");
    expect(removeDirectorSceneStepLine("Only step", 0)).toBe("");
  });

  it("adds a blank editable step while respecting actual non-empty phase and character limits", () => {
    expect(addDirectorSceneStepLine("Arrival")).toBe("Arrival\n");
    expect(addDirectorSceneStepLine("")).toBe("");
    expect(addDirectorSceneStepLine("Arrival\n")).toBe("Arrival\n");

    const thirtyNineStepsWithBlankLines = Array.from(
      { length: DIRECTOR_SCENE_LIMITS.steps - 1 },
      (_, index) => "Step " + (index + 1),
    ).join("\n\n");
    expect(addDirectorSceneStepLine(thirtyNineStepsWithBlankLines))
      .toBe(thirtyNineStepsWithBlankLines + "\n");

    const fortyStepsWithBlankLines = Array.from(
      { length: DIRECTOR_SCENE_LIMITS.steps },
      (_, index) => "Step " + (index + 1),
    ).join("\n\n");
    expect(addDirectorSceneStepLine(fortyStepsWithBlankLines)).toBe(fortyStepsWithBlankLines);

    const fullDraft = "x".repeat(DIRECTOR_SCENE_LIMITS.stepsText);
    expect(addDirectorSceneStepLine(fullDraft)).toBe(fullDraft);
  });
});
