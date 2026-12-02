import { describe, expect, it } from "vitest";
import {
  createDirectorSceneDraftMemorySnapshot,
  restoreDirectorSceneDraftAfterLanguageChange,
} from "./directorSceneDraftMemory";
import type { DirectorSceneDraftSession } from "./directorSceneDraftStorage";

const draft: DirectorSceneDraftSession = {
  title: "The Golden Hour",
  description: "A calm shared scene.",
  stepsText: "Arrive together\nConfirm boundaries",
  editingSceneKey: "scene:golden-hour",
};

describe("Director's Room in-memory draft continuity", () => {
  it("preserves the current account's draft when only the language changes", () => {
    const snapshot = createDirectorSceneDraftMemorySnapshot("player-a", "nl", draft);

    expect(restoreDirectorSceneDraftAfterLanguageChange(snapshot, "player-a", "nl", "en")).toEqual(draft);
  });

  it("returns a separate draft object so later edits cannot mutate the snapshot", () => {
    const snapshot = createDirectorSceneDraftMemorySnapshot("player-a", "nl", draft);
    const restored = restoreDirectorSceneDraftAfterLanguageChange(snapshot, "player-a", "nl", "en");

    expect(restored).not.toBe(snapshot?.draft);
    if (restored) restored.title = "Changed";
    expect(snapshot?.draft.title).toBe("The Golden Hour");
  });

  it("never restores one account's draft into another account", () => {
    const snapshot = createDirectorSceneDraftMemorySnapshot("player-a", "nl", draft);

    expect(restoreDirectorSceneDraftAfterLanguageChange(snapshot, "player-b", "nl", "en")).toBeNull();
  });

  it("does not reuse a snapshot when the language did not change", () => {
    const snapshot = createDirectorSceneDraftMemorySnapshot("player-a", "nl", draft);

    expect(restoreDirectorSceneDraftAfterLanguageChange(snapshot, "player-a", "nl", "nl")).toBeNull();
  });

  it("requires the snapshot to match the previous language", () => {
    const snapshot = createDirectorSceneDraftMemorySnapshot("player-a", "en", draft);

    expect(restoreDirectorSceneDraftAfterLanguageChange(snapshot, "player-a", "nl", "en")).toBeNull();
  });

  it("rejects empty account identifiers", () => {
    expect(createDirectorSceneDraftMemorySnapshot(" ", "nl", draft)).toBeNull();
    expect(restoreDirectorSceneDraftAfterLanguageChange(null, " ", "nl", "en")).toBeNull();
  });
});
