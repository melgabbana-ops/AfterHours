import { describe, expect, it } from "vitest";
import {
  clearDirectorSceneDraft,
  loadDirectorSceneDraft,
  saveDirectorSceneDraft,
  type DirectorSceneDraftSession,
} from "./directorSceneDraftStorage";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

const draft: DirectorSceneDraftSession = {
  title: "The Golden Hour",
  description: "A calm shared scene.",
  stepsText: "Arrive together\nConfirm boundaries",
  editingSceneKey: "scene:golden-hour",
};

describe("Director's Room session draft recovery", () => {
  it("restores the exact draft for the matching account only", () => {
    const storage = memoryStorage();

    expect(saveDirectorSceneDraft("player-a", draft, storage)).toBe(true);
    expect(loadDirectorSceneDraft("player-a", storage)).toEqual({ status: "restored", draft });
    expect(loadDirectorSceneDraft("player-b", storage)).toEqual({ status: "empty" });
  });

  it("preserves malformed existing data instead of overwriting it", () => {
    const key = "afterhours.director-scene-draft.v1:player-a";
    const storage = memoryStorage({ [key]: "{" });

    expect(loadDirectorSceneDraft("player-a", storage)).toEqual({ status: "invalid" });
    expect(saveDirectorSceneDraft("player-a", draft, storage)).toBe(false);
    expect(storage.getItem(key)).toBe("{");
  });

  it("rejects drafts outside the editor's existing field limits", () => {
    const storage = memoryStorage();

    expect(saveDirectorSceneDraft("player-a", { ...draft, title: "x".repeat(81) }, storage)).toBe(false);
    expect(saveDirectorSceneDraft("player-a", { ...draft, description: "x".repeat(501) }, storage)).toBe(false);
    expect(saveDirectorSceneDraft("player-a", { ...draft, stepsText: "x".repeat(5001) }, storage)).toBe(false);
    expect(saveDirectorSceneDraft("player-a", { ...draft, editingSceneKey: "" }, storage)).toBe(false);
    expect(loadDirectorSceneDraft("player-a", storage)).toEqual({ status: "empty" });
  });

  it("does not report success when session storage silently ignores a write", () => {
    const silentStorage = {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => undefined,
    };

    expect(saveDirectorSceneDraft("player-a", draft, silentStorage)).toBe(false);
  });

  it("clears only the selected account's draft", () => {
    const storage = memoryStorage();

    expect(saveDirectorSceneDraft("player-a", draft, storage)).toBe(true);
    expect(saveDirectorSceneDraft("player-b", { ...draft, title: "Another scene" }, storage)).toBe(true);
    expect(clearDirectorSceneDraft("player-a", storage)).toBe(true);
    expect(loadDirectorSceneDraft("player-a", storage)).toEqual({ status: "empty" });
    expect(loadDirectorSceneDraft("player-b", storage)).toEqual({
      status: "restored",
      draft: { ...draft, title: "Another scene" },
    });
  });

  it("fails closed when the browser session store cannot be read or written", async () => {
    let removeCalls = 0;
    const blockedStorage = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
      removeItem: () => { removeCalls += 1; },
    };

    expect(loadDirectorSceneDraft("player-a", blockedStorage)).toEqual({ status: "unavailable" });
    expect(saveDirectorSceneDraft("player-a", draft, blockedStorage)).toBe(false);
    expect(clearDirectorSceneDraft("player-a", blockedStorage)).toBe(false);
    expect(removeCalls).toBe(0);
  });

  it("clears an explicitly selected unreadable draft only after storage access is confirmed", () => {
    const key = "afterhours.director-scene-draft.v1:player-a";
    const storage = memoryStorage({ [key]: "{" });

    expect(clearDirectorSceneDraft("player-a", storage)).toBe(true);
    expect(storage.getItem(key)).toBeNull();
  });

  it("rejects empty account identifiers", () => {
    const storage = memoryStorage();

    expect(loadDirectorSceneDraft(" ", storage)).toEqual({ status: "unavailable" });
    expect(saveDirectorSceneDraft(" ", draft, storage)).toBe(false);
    expect(clearDirectorSceneDraft(" ", storage)).toBe(false);
  });


  it("keeps the previous draft intact when a storage quota error rejects the next save", () => {
    const key = "afterhours.director-scene-draft.v1:player-a";
    const original = JSON.stringify(draft);
    const storage = {
      getItem: (requestedKey: string) => requestedKey === key ? original : null,
      setItem: () => { throw new Error("quota exceeded"); },
      removeItem: () => undefined,
    };

    expect(saveDirectorSceneDraft("player-a", { ...draft, title: "Replacement" }, storage)).toBe(false);
    expect(storage.getItem(key)).toBe(original);
    expect(loadDirectorSceneDraft("player-a", storage)).toEqual({ status: "restored", draft });
  });

  it("does not report a successful save when read-back differs from the submitted value", () => {
    const key = "afterhours.director-scene-draft.v1:player-a";
    let stored: string | null = null;
    const storage = {
      getItem: (requestedKey: string) => requestedKey === key ? stored : null,
      setItem: (_requestedKey: string, value: string) => { stored = value + " "; },
      removeItem: () => undefined,
    };

    expect(saveDirectorSceneDraft("player-a", draft, storage)).toBe(false);
  });

  it("does not report a successful clear when storage ignores removeItem", () => {
    const key = "afterhours.director-scene-draft.v1:player-a";
    const original = JSON.stringify(draft);
    const storage = {
      getItem: (requestedKey: string) => requestedKey === key ? original : null,
      setItem: () => undefined,
      removeItem: () => undefined,
    };

    expect(clearDirectorSceneDraft("player-a", storage)).toBe(false);
    expect(storage.getItem(key)).toBe(original);
  });
});
