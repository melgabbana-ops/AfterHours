export interface PrivateJournalDraftEntry {
  id: string;
  title: string;
  body: string;
}

export interface PrivateJournalDraftState {
  activeId: string | null;
  title: string;
  body: string;
  entries: readonly PrivateJournalDraftEntry[];
}

/** Detect meaningful edits before a journal action replaces the current editor contents. */
export function hasUnsavedPrivateJournalDraft(state: PrivateJournalDraftState): boolean {
  const hasContent = state.title.trim().length > 0 || state.body.trim().length > 0;
  if (state.activeId === null) return hasContent;

  const savedEntry = state.entries.find((entry) => entry.id === state.activeId);
  if (!savedEntry) return hasContent;

  return state.title !== savedEntry.title || state.body !== savedEntry.body;
}
