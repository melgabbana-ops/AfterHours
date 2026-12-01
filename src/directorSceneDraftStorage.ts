import { DIRECTOR_SCENE_LIMITS, type DirectorSceneDraftInput } from "./directorSceneDraft";

const DIRECTOR_SCENE_DRAFT_KEY = "afterhours.director-scene-draft.v1";

export type DirectorSceneDraftSession = DirectorSceneDraftInput & {
  editingSceneKey: string | null;
};

export type DirectorSceneDraftStorageStatus =
  | "empty"
  | "restored"
  | "saved"
  | "invalid"
  | "unavailable";

export type DirectorSceneDraftLoadResult =
  | { status: "empty" | "invalid" | "unavailable" }
  | { status: "restored"; draft: DirectorSceneDraftSession };

type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function getStorage(storage?: DraftStorage): DraftStorage | undefined {
  if (storage) return storage;
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

function getStorageKey(ownerId: string): string {
  return `${DIRECTOR_SCENE_DRAFT_KEY}:${encodeURIComponent(ownerId.trim())}`;
}

function normalizeDraft(value: unknown): DirectorSceneDraftSession | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.title !== "string"
    || typeof candidate.description !== "string"
    || typeof candidate.stepsText !== "string"
    || (candidate.editingSceneKey !== null && typeof candidate.editingSceneKey !== "string")
  ) return null;

  if (
    candidate.title.length > DIRECTOR_SCENE_LIMITS.title
    || candidate.description.length > DIRECTOR_SCENE_LIMITS.description
    || candidate.stepsText.length > DIRECTOR_SCENE_LIMITS.stepsText
  ) return null;

  if (
    typeof candidate.editingSceneKey === "string"
    && (!candidate.editingSceneKey.trim() || candidate.editingSceneKey.length > 200)
  ) return null;

  return {
    title: candidate.title,
    description: candidate.description,
    stepsText: candidate.stepsText,
    editingSceneKey: candidate.editingSceneKey as string | null,
  };
}

function sameDraft(left: DirectorSceneDraftSession, right: DirectorSceneDraftSession): boolean {
  return left.title === right.title
    && left.description === right.description
    && left.stepsText === right.stepsText
    && left.editingSceneKey === right.editingSceneKey;
}

/** Restore only this account's unfinished scene draft from the current browser tab. */
export function loadDirectorSceneDraft(
  ownerId: string,
  storage?: DraftStorage,
): DirectorSceneDraftLoadResult {
  const owner = ownerId.trim();
  const target = getStorage(storage);
  if (!owner || !target) return { status: "unavailable" };

  let raw: string | null;
  try {
    raw = target.getItem(getStorageKey(owner));
  } catch {
    return { status: "unavailable" };
  }

  if (raw === null) return { status: "empty" };

  try {
    const draft = normalizeDraft(JSON.parse(raw));
    return draft ? { status: "restored", draft } : { status: "invalid" };
  } catch {
    return { status: "invalid" };
  }
}

/**
 * Persist an unfinished draft in sessionStorage only. Existing unreadable data
 * is never overwritten, and a write is accepted only after exact read-back.
 */
export function saveDirectorSceneDraft(
  ownerId: string,
  draft: DirectorSceneDraftSession,
  storage?: DraftStorage,
): boolean {
  const owner = ownerId.trim();
  const target = getStorage(storage);
  const normalized = normalizeDraft(draft);
  if (!owner || !target || !normalized) return false;

  const key = getStorageKey(owner);
  let existingRaw: string | null;
  try {
    existingRaw = target.getItem(key);
  } catch {
    return false;
  }

  if (existingRaw !== null) {
    try {
      if (!normalizeDraft(JSON.parse(existingRaw))) return false;
    } catch {
      return false;
    }
  }

  const serialized = JSON.stringify(normalized);
  try {
    target.setItem(key, serialized);
    const readBack = target.getItem(key);
    if (readBack !== serialized) return false;
    const verified = normalizeDraft(JSON.parse(readBack));
    return Boolean(verified && sameDraft(verified, normalized));
  } catch {
    return false;
  }
}

/** Clear only the selected account's temporary scene draft after a successful read preflight. */
export function clearDirectorSceneDraft(
  ownerId: string,
  storage?: DraftStorage,
): boolean {
  const owner = ownerId.trim();
  const target = getStorage(storage);
  if (!owner || !target) return false;

  const key = getStorageKey(owner);
  let existingRaw: string | null;
  try {
    // Never mutate browser storage when its current value cannot be inspected.
    existingRaw = target.getItem(key);
  } catch {
    return false;
  }

  if (existingRaw === null) return true;

  try {
    target.removeItem(key);
    return target.getItem(key) === null;
  } catch {
    return false;
  }
}
