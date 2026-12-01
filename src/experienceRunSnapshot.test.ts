import { describe, expect, it } from "vitest";
import { validateExperienceRunSnapshot } from "./experienceRunSnapshot";

const validInput = {
  sceneKey: "custom:scene-1",
  sceneSnapshot: {
    sceneKey: "custom:scene-1",
    title: "  The Golden Hour  ",
    description: "  A calm shared scene.  ",
    steps: ["  Arrive together  ", " Confirm boundaries "]
  },
  currentStep: 1,
  totalSteps: 2
};

describe("experience run snapshot validation", () => {
  it("preserves a valid custom scene and its exact saved progress", () => {
    expect(validateExperienceRunSnapshot(validInput)).toEqual({
      ok: true,
      value: {
        scene: {
          key: "custom:scene-1",
          title: "The Golden Hour",
          description: "A calm shared scene.",
          steps: ["Arrive together", "Confirm boundaries"],
          custom: true
        },
        currentStep: 1
      }
    });
  });

  it("supports older snapshots that rely on the persisted scene key", () => {
    const { sceneKey: _sceneKey, ...legacySnapshot } = validInput.sceneSnapshot;
    const result = validateExperienceRunSnapshot({ ...validInput, sceneSnapshot: legacySnapshot });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.scene.key).toBe(validInput.sceneKey);
  });

  it("recognizes built-in scenes without marking them custom", () => {
    const result = validateExperienceRunSnapshot({
      ...validInput,
      sceneKey: "builtin:trust-protocol",
      sceneSnapshot: { ...validInput.sceneSnapshot, sceneKey: "builtin:trust-protocol" }
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.scene.custom).toBe(false);
  });

  it.each([
    ["a snapshot with fewer steps", ["Only one step"], 2],
    ["a snapshot with extra steps", ["One", "Two", "Three"], 2],
    ["a non-array step collection", "not-an-array", 2],
    ["zero total steps", ["One"], 0],
    ["more than forty steps", Array.from({ length: 41 }, (_, index) => `Step ${index + 1}`), 41]
  ] as const)("rejects %s", (_reason, steps, totalSteps) => {
    const result = validateExperienceRunSnapshot({
      ...validInput,
      sceneSnapshot: { ...validInput.sceneSnapshot, steps },
      totalSteps
    });
    expect(result).toEqual({ ok: false, reason: "invalid-step-count" });
  });

  type InvalidSnapshotPatch = Partial<{
    title: string;
    description: string;
    steps: unknown[];
  }>;
  const invalidSnapshotPatches: Array<[string, InvalidSnapshotPatch]> = [
    ["an empty step", { steps: ["One", "   "] }],
    ["a non-string step", { steps: ["One", 2] }],
    ["an empty title", { title: "   " }],
    ["a title over 80 characters", { title: "x".repeat(81) }],
    ["a description over 500 characters", { description: "x".repeat(501) }]
  ];

  it.each(invalidSnapshotPatches)("rejects %s", (_reason, patch) => {
    const sceneSnapshot = { ...validInput.sceneSnapshot, ...patch };
    expect(validateExperienceRunSnapshot({ ...validInput, sceneSnapshot }))
      .toEqual({ ok: false, reason: "invalid-snapshot" });
  });

  it.each([-1, 2, 1.5, Number.NaN])("rejects an invalid saved progress cursor: %s", (currentStep) => {
    expect(validateExperienceRunSnapshot({ ...validInput, currentStep }))
      .toEqual({ ok: false, reason: "invalid-progress" });
  });

  it.each([null, 42, undefined])("rejects a malformed scene key without throwing: %s", (sceneKey) => {
    const malformedInput = { ...validInput, sceneKey } as unknown as Parameters<typeof validateExperienceRunSnapshot>[0];
    expect(validateExperienceRunSnapshot(malformedInput))
      .toEqual({ ok: false, reason: "invalid-snapshot" });
  });

  it("rejects a snapshot that belongs to a different scene", () => {
    expect(validateExperienceRunSnapshot({
      ...validInput,
      sceneSnapshot: { ...validInput.sceneSnapshot, sceneKey: "custom:other-scene" }
    })).toEqual({ ok: false, reason: "invalid-snapshot" });
  });
});
