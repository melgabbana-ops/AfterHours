export type ExperienceRunSnapshotInput = {
  sceneKey: string;
  sceneSnapshot: unknown;
  currentStep: number;
  totalSteps: number;
};

export type ResumableExperienceScene = {
  key: string;
  title: string;
  description: string;
  steps: string[];
  custom: boolean;
};

export type ExperienceRunSnapshotValidation =
  | { ok: true; value: { scene: ResumableExperienceScene; currentStep: number } }
  | { ok: false; reason: "invalid-snapshot" | "invalid-step-count" | "invalid-progress" };

/**
 * A persisted run may only resume when its immutable scene snapshot and saved
 * progress cursor still agree. Never silently drop steps or clamp progress:
 * doing so could resume a different scene phase than the one the participant
 * last consented to.
 */
export function validateExperienceRunSnapshot(
  input: ExperienceRunSnapshotInput,
): ExperienceRunSnapshotValidation {
  if (!Number.isInteger(input.totalSteps) || input.totalSteps < 1 || input.totalSteps > 40) {
    return { ok: false, reason: "invalid-step-count" };
  }

  if (!Number.isInteger(input.currentStep) || input.currentStep < 0 || input.currentStep >= input.totalSteps) {
    return { ok: false, reason: "invalid-progress" };
  }

  if (typeof input.sceneKey !== "string") {
    return { ok: false, reason: "invalid-snapshot" };
  }
  const sceneKey = input.sceneKey.trim();
  if (!sceneKey) return { ok: false, reason: "invalid-snapshot" };
  const rawSnapshot = input.sceneSnapshot;
  if (!rawSnapshot || typeof rawSnapshot !== "object" || Array.isArray(rawSnapshot)) {
    return { ok: false, reason: "invalid-snapshot" };
  }

  const snapshot = rawSnapshot as Record<string, unknown>;
  const title = snapshot.title;
  if (typeof title !== "string" || !title.trim() || title.length > 80) {
    return { ok: false, reason: "invalid-snapshot" };
  }

  const description = typeof snapshot.description === "string" ? snapshot.description : "";
  if (description.length > 500) return { ok: false, reason: "invalid-snapshot" };

  const snapshotSceneKey = typeof snapshot.sceneKey === "string" && snapshot.sceneKey.trim()
    ? snapshot.sceneKey.trim()
    : sceneKey;
  if (snapshotSceneKey !== sceneKey) return { ok: false, reason: "invalid-snapshot" };

  if (!Array.isArray(snapshot.steps) || snapshot.steps.length !== input.totalSteps) {
    return { ok: false, reason: "invalid-step-count" };
  }

  const steps: string[] = [];
  for (const step of snapshot.steps) {
    if (typeof step !== "string" || !step.trim()) {
      return { ok: false, reason: "invalid-snapshot" };
    }
    steps.push(step.trim());
  }

  const key = sceneKey;
  return {
    ok: true,
    value: {
      scene: {
        key,
        title: title.trim(),
        description: description.trim(),
        steps,
        custom: !key.startsWith("builtin:")
      },
      currentStep: input.currentStep
    }
  };
}
