import mainSource from "./main.tsx?raw";
import aftercareNoteSource from "./AftercareNote.tsx?raw";
import { describe, expect, it, vi } from "vitest";
import { bindAftercareNoteAutoCollapse } from "./aftercareNotePrivacy";

describe("aftercare note privacy scope", () => {
  it("remounts the note editor when the active profile or session changes", () => {
    expect(mainSource).toContain(
      '<AftercareNote key={JSON.stringify([state.profile.id, state.session.id])}',
    );
  });
});

describe("aftercare note deletion confirmation", () => {
  it("requires a separate confirmation before permanently deleting a saved note", () => {
    expect(aftercareNoteSource).toContain("const [confirmDelete, setConfirmDelete] = useState(false);");
    expect(aftercareNoteSource).toContain("if (!confirmDelete || !saved) return;");
    expect(aftercareNoteSource).toContain('onClick={requestRemove}');
    expect(aftercareNoteSource).toContain('t("Definitief verwijderen", "Delete permanently")');
  });

  it("provides an accessible cancellation path that keeps the saved note", () => {
    expect(aftercareNoteSource).toContain('t("Annuleren", "Cancel")');
    expect(aftercareNoteSource).toContain('t("Verwijderen geannuleerd. Je notitie is behouden.", "Deletion cancelled. Your note was kept.")');
    expect(aftercareNoteSource).toContain('role="status" aria-live="polite" aria-atomic="true"');
  });
});

function createEventHarness() {
  const listeners = new Map<string, Set<EventListener>>();
  return {
    addEventListener(type: string, listener: EventListener) {
      const current = listeners.get(type) ?? new Set<EventListener>();
      current.add(listener);
      listeners.set(type, current);
    },
    removeEventListener(type: string, listener: EventListener) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type: string) {
      for (const listener of listeners.get(type) ?? []) listener({ type } as Event);
    },
    listenerCount(type: string) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

function createLifecycleTargets(initialVisibility: DocumentVisibilityState = "visible") {
  const windowEvents = createEventHarness();
  const documentEvents = createEventHarness();
  let visibilityState = initialVisibility;
  return {
    windowTarget: windowEvents as unknown as Pick<Window, "addEventListener" | "removeEventListener">,
    documentTarget: {
      ...documentEvents,
      get visibilityState() { return visibilityState; },
    } as unknown as Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">,
    setVisibility(value: DocumentVisibilityState) { visibilityState = value; },
    dispatchWindow: windowEvents.dispatch,
    dispatchDocument: documentEvents.dispatch,
    windowListenerCount: windowEvents.listenerCount,
    documentListenerCount: documentEvents.listenerCount,
  };
}

describe("aftercare note editor privacy lock", () => {
  it("hides the editor synchronously when the document becomes hidden", () => {
    const targets = createLifecycleTargets();
    const collapse = vi.fn();
    const collapseSynchronously = vi.fn();
    bindAftercareNoteAutoCollapse(targets.windowTarget, targets.documentTarget, collapse, collapseSynchronously);

    targets.setVisibility("hidden");
    targets.dispatchDocument("visibilitychange");
    expect(collapse).not.toHaveBeenCalled();
    expect(collapseSynchronously).toHaveBeenCalledTimes(1);

    targets.setVisibility("visible");
    targets.dispatchDocument("visibilitychange");
    expect(collapseSynchronously).toHaveBeenCalledTimes(1);
  });

  it("hides the editor synchronously on pagehide", () => {
    const targets = createLifecycleTargets();
    const collapse = vi.fn();
    const collapseSynchronously = vi.fn();
    bindAftercareNoteAutoCollapse(targets.windowTarget, targets.documentTarget, collapse, collapseSynchronously);

    targets.dispatchWindow("pagehide");
    expect(collapseSynchronously).toHaveBeenCalledTimes(1);
    expect(collapse).not.toHaveBeenCalled();
  });

  it("uses a normal state update when mounted while already hidden", () => {
    const targets = createLifecycleTargets("hidden");
    const collapse = vi.fn();
    const collapseSynchronously = vi.fn();
    bindAftercareNoteAutoCollapse(targets.windowTarget, targets.documentTarget, collapse, collapseSynchronously);

    expect(collapse).toHaveBeenCalledTimes(1);
    expect(collapseSynchronously).not.toHaveBeenCalled();
  });

  it("removes both lifecycle listeners on cleanup", () => {
    const targets = createLifecycleTargets();
    const collapse = vi.fn();
    const cleanup = bindAftercareNoteAutoCollapse(targets.windowTarget, targets.documentTarget, collapse);

    expect(targets.documentListenerCount("visibilitychange")).toBe(1);
    expect(targets.windowListenerCount("pagehide")).toBe(1);
    cleanup();
    expect(targets.documentListenerCount("visibilitychange")).toBe(0);
    expect(targets.windowListenerCount("pagehide")).toBe(0);
  });

  it("keeps the editor draft in component state while removing it from the visible page", () => {
    const collapseStart = aftercareNoteSource.indexOf("const collapseEditor = useCallback(");
    const collapseEnd = aftercareNoteSource.indexOf("useLayoutEffect(", collapseStart);
    const collapse = aftercareNoteSource.slice(collapseStart, collapseEnd);

    expect(collapse).toContain("setEditorVisible(false);");
    expect(collapse).toContain("setConfirmDelete(false);");
    expect(collapse).not.toContain("setDraft");
    expect(aftercareNoteSource).toContain("hidden={!editorVisible}");
    expect(aftercareNoteSource).toContain("() => flushSync(collapseEditor)");
    expect(aftercareNoteSource).toContain('aria-controls={noteFieldsId}');
  });
});


describe("aftercare private journal disclosure accessibility", () => {
  it("connects the journal toggle to a stable disclosure target", () => {
    expect(aftercareNoteSource).toContain("const journalPanelId = useId();");
    expect(aftercareNoteSource).toContain("aria-controls={journalPanelId}");
    expect(aftercareNoteSource).toContain('<div id={journalPanelId} hidden={!journalOpen}>');
    expect(aftercareNoteSource).toContain('{journalOpen && <AftercareJournal key={ownerId}');
  });
});

describe("aftercare private journal focus management", () => {
  it("returns keyboard focus to the disclosure toggle when the journal closes", () => {
    expect(aftercareNoteSource).toContain("const journalToggleRef = useRef<HTMLButtonElement>(null);");
    expect(aftercareNoteSource).toContain("ref={journalToggleRef}");
    expect(aftercareNoteSource).toContain("journalToggleRef.current?.focus();");
  });
});
