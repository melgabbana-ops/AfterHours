import type { DirectorSceneDraftSession } from "./directorSceneDraftStorage";

export type DirectorSceneDraftMemorySnapshot = {
  ownerId: string;
  language: "nl" | "en";
  draft: DirectorSceneDraftSession;
};

export function createDirectorSceneDraftMemorySnapshot(
  ownerId: string,
  language: "nl" | "en",
  draft: DirectorSceneDraftSession,
): DirectorSceneDraftMemorySnapshot | null {
  const normalizedOwner = ownerId.trim();
  if (!normalizedOwner) return null;
  return {
    ownerId: normalizedOwner,
    language,
    draft: { ...draft },
  };
}

export function restoreDirectorSceneDraftAfterLanguageChange(
  snapshot: DirectorSceneDraftMemorySnapshot | null,
  ownerId: string,
  previousLanguage: "nl" | "en",
  nextLanguage: "nl" | "en",
): DirectorSceneDraftSession | null {
  const normalizedOwner = ownerId.trim();
  if (
    !normalizedOwner
    || previousLanguage === nextLanguage
    || !snapshot
    || snapshot.ownerId !== normalizedOwner
    || snapshot.language !== previousLanguage
  ) return null;

  return { ...snapshot.draft };
}
