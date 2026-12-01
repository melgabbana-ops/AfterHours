import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const world = readFileSync(new URL("../src/CinematicWorld.tsx", import.meta.url), "utf8");

describe("Director's Room draft navigation safety", () => {
  it("asks before leaving the private world with unsaved scene changes", () => {
    const start = world.indexOf("async function handleBack()");
    const end = world.indexOf("async function saveDirectorScene()", start);
    const handler = world.slice(start, end);
    const guard = handler.indexOf('if (!confirmDiscardSceneDraft("leave")) return;');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(handler.indexOf("startAttemptRef.current += 1;"));
    expect(guard).toBeLessThan(handler.indexOf("onBack();"));
  });

  it("bases the discard prompt on the normalized unsaved-draft state", () => {
    const start = world.indexOf("function confirmDiscardSceneDraft(");
    const end = world.indexOf("function startNewScene()", start);
    const guard = world.slice(start, end);
    expect(guard).toContain('if (!sceneDraftDirty && sceneDraftStorageState !== "invalid") return true;');
    expect(guard).toContain('action === "leave" && (sceneDraftStorageState === "saved" || sceneDraftStorageState === "restored")');
    expect(guard).toContain("window.confirm(");
  });

  it("allows leaving without a discard prompt after a session draft is verified", () => {
    const start = world.indexOf("function confirmDiscardSceneDraft(");
    const end = world.indexOf("function clearStoredDirectorSceneDraft()", start);
    const guard = world.slice(start, end);
    expect(guard).toContain('action === "leave" && (sceneDraftStorageState === "saved" || sceneDraftStorageState === "restored")');
  });
});
