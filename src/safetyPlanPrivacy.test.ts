import safetyPlanSource from "./SafetyPlan.tsx?raw";
import { describe, expect, it, vi } from "vitest";
import { bindSafetyPlanAutoHide } from "./safetyPlanPrivacy";

describe("safety signal privacy controls", () => {
  it("masks both personal signals by default", () => {
    expect(safetyPlanSource).toContain("const [showSafeword, setShowSafeword] = useState(false);");
    expect(safetyPlanSource).toContain("const [showAmberSignal, setShowAmberSignal] = useState(false);");
    expect(safetyPlanSource).toContain('type={showSafeword ? "text" : "password"}');
    expect(safetyPlanSource).toContain('type={showAmberSignal ? "text" : "password"}');
  });

  it("provides separate, localized reveal controls for STOP and PAUSE", () => {
    expect(safetyPlanSource).toContain('t("Toon stopwoord", "Show safeword")');
    expect(safetyPlanSource).toContain('t("Verberg stopwoord", "Hide safeword")');
    expect(safetyPlanSource).toContain('t("Toon pauzesignaal", "Show pause signal")');
    expect(safetyPlanSource).toContain('t("Verberg pauzesignaal", "Hide pause signal")');
    expect(safetyPlanSource).toContain("aria-pressed={showSafeword}");
    expect(safetyPlanSource).toContain("aria-pressed={showAmberSignal}");
  });

  it("keeps browser autofill and spell-checking away from the signal fields", () => {
    expect(safetyPlanSource.match(/autoComplete="off"/g)).toHaveLength(2);
    expect(safetyPlanSource.match(/spellCheck=\{false\}/g)).toHaveLength(2);
    expect(safetyPlanSource.match(/aria-describedby="safety-signals-help"/g)).toHaveLength(2);
  });

  it("re-hides both signals after a successful save or clear", () => {
    const saveStart = safetyPlanSource.indexOf("const save = () => {");
    const clearStart = safetyPlanSource.indexOf("const clear = () => {");
    const clearEnd = safetyPlanSource.indexOf("\n  return <section", clearStart);
    const saveHandler = safetyPlanSource.slice(saveStart, clearStart);
    const clearHandler = safetyPlanSource.slice(clearStart, clearEnd);

    expect(saveHandler).toContain("setShowSafeword(false);");
    expect(saveHandler).toContain("setShowAmberSignal(false);");
    expect(clearHandler).toContain("setShowSafeword(false);");
    expect(clearHandler).toContain("setShowAmberSignal(false);");
  });

  it("explains that signals are hidden on screen but remain local to the device", () => {
    expect(safetyPlanSource).toContain("De signalen zijn standaard verborgen op het scherm.");
    expect(safetyPlanSource).toContain("Signals are hidden on screen by default.");
    expect(safetyPlanSource).toContain("Ze worden niet naar de server gestuurd.");
    expect(safetyPlanSource).toContain("They are not sent to the server.");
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

describe("safety plan page lifecycle privacy", () => {
  it("hides private fields synchronously when the document becomes hidden", () => {
    const targets = createLifecycleTargets();
    const hide = vi.fn();
    const hideSynchronously = vi.fn();
    bindSafetyPlanAutoHide(targets.windowTarget, targets.documentTarget, hide, hideSynchronously);

    targets.setVisibility("hidden");
    targets.dispatchDocument("visibilitychange");
    expect(hide).not.toHaveBeenCalled();
    expect(hideSynchronously).toHaveBeenCalledTimes(1);

    targets.setVisibility("visible");
    targets.dispatchDocument("visibilitychange");
    expect(hideSynchronously).toHaveBeenCalledTimes(1);
  });

  it("hides private fields synchronously on pagehide", () => {
    const targets = createLifecycleTargets();
    const hide = vi.fn();
    const hideSynchronously = vi.fn();
    bindSafetyPlanAutoHide(targets.windowTarget, targets.documentTarget, hide, hideSynchronously);

    targets.dispatchWindow("pagehide");
    expect(hideSynchronously).toHaveBeenCalledTimes(1);
    expect(hide).not.toHaveBeenCalled();
  });

  it("hides private fields on mount when the page is already hidden", () => {
    const targets = createLifecycleTargets("hidden");
    const hide = vi.fn();
    const hideSynchronously = vi.fn();
    bindSafetyPlanAutoHide(targets.windowTarget, targets.documentTarget, hide, hideSynchronously);

    expect(hide).toHaveBeenCalledTimes(1);
    expect(hideSynchronously).not.toHaveBeenCalled();
  });

  it("removes visibility and page lifecycle listeners on cleanup", () => {
    const targets = createLifecycleTargets();
    const hide = vi.fn();
    const cleanup = bindSafetyPlanAutoHide(targets.windowTarget, targets.documentTarget, hide);

    expect(targets.documentListenerCount("visibilitychange")).toBe(1);
    expect(targets.windowListenerCount("pagehide")).toBe(1);
    cleanup();
    expect(targets.documentListenerCount("visibilitychange")).toBe(0);
    expect(targets.windowListenerCount("pagehide")).toBe(0);
  });
});

describe("safety plan private field presentation", () => {
  it("keeps immediate STOP controls outside the collapsible private fields", () => {
    const emergencyControls = safetyPlanSource.indexOf('className="safety-emergency-controls"');
    const privateFields = safetyPlanSource.indexOf("(!isCurrentProfile || privateFieldsHidden) ? (");
    expect(emergencyControls).toBeGreaterThanOrEqual(0);
    expect(privateFields).toBeGreaterThan(emergencyControls);
  });

  it("uses a synchronous background collapse without discarding the safety plan draft", () => {
    expect(safetyPlanSource).toContain("() => flushSync(hidePrivateFields)");
    const hideStart = safetyPlanSource.indexOf("const hidePrivateFields = useCallback(");
    const hideEnd = safetyPlanSource.indexOf("useLayoutEffect(", hideStart);
    const hideCallback = safetyPlanSource.slice(hideStart, hideEnd);
    expect(hideCallback).toContain("setPrivateFieldsHidden(true);");
    expect(hideCallback).toContain("setShowSafeword(false);");
    expect(hideCallback).toContain("setShowAmberSignal(false);");
    expect(hideCallback).not.toContain("setPlan(");
    expect(safetyPlanSource).toContain('onClick={() => setPrivateFieldsHidden(false)}');
    expect(safetyPlanSource).toContain("value={currentPlan.boundaries}");
  });
});


describe("safety plan deletion confirmation", () => {
  it("requires confirmation before clearing profile-local safety signals", () => {
    const clearStart = safetyPlanSource.indexOf("const clear = () => {");
    const clearEnd = safetyPlanSource.indexOf("\n  return <section", clearStart);
    const clearHandler = safetyPlanSource.slice(clearStart, clearEnd);
    const confirmationIndex = clearHandler.indexOf("window.confirm(");
    const deletionIndex = clearHandler.indexOf("clearSafetyPlan(profileId)");

    expect(confirmationIndex).toBeGreaterThanOrEqual(0);
    expect(deletionIndex).toBeGreaterThan(confirmationIndex);
    expect(clearHandler).toContain("getSafetyPlanClearConfirmation(language)");
  });
});


describe("safety plan profile switching", () => {
  it("loads the selected profile before exposing any previous profile values", () => {
    expect(safetyPlanSource).toContain("const [loadedProfileId, setLoadedProfileId] = useState(profileId);");
    expect(safetyPlanSource).toContain("const isCurrentProfile = loadedProfileId === profileId;");
    expect(safetyPlanSource).toContain("const currentPlan = isCurrentProfile ? plan : createEmptySafetyPlan();");
    expect(safetyPlanSource).toContain("setPrivateFieldsHidden(true);");
    expect(safetyPlanSource).toContain("setPlan(readSafetyPlan(profileId));");
    expect(safetyPlanSource).toContain("setLoadedProfileId(profileId);");
    expect(safetyPlanSource).toContain("}, [loadedProfileId, profileId]);");
    expect(safetyPlanSource).toContain("(!isCurrentProfile || privateFieldsHidden) ? (");
    expect(safetyPlanSource).toContain("value={currentPlan.safeword}");
    expect(safetyPlanSource).toContain("value={currentPlan.amberSignal}");
    expect(safetyPlanSource).toContain("value={currentPlan.boundaries}");
    expect(safetyPlanSource).toContain("checked={currentPlan.readiness.consentDiscussed}");
    expect(safetyPlanSource).toContain("checked={currentPlan.readiness.signalsDiscussed}");
    expect(safetyPlanSource).toContain("checked={currentPlan.readiness.aftercareDiscussed}");
    const renderSource = safetyPlanSource.slice(safetyPlanSource.indexOf("  return <section"));
    expect(renderSource).not.toContain("plan.readiness.");
  });

  it("keeps direct STOP controls available outside the profile privacy guard", () => {
    const emergencyControls = safetyPlanSource.indexOf('className="safety-emergency-controls"');
    const profilePrivacyGuard = safetyPlanSource.indexOf("(!isCurrentProfile || privateFieldsHidden) ? (");
    expect(emergencyControls).toBeGreaterThanOrEqual(0);
    expect(profilePrivacyGuard).toBeGreaterThan(emergencyControls);
    expect(safetyPlanSource).toContain("onClick={onStopNow}");
    expect(safetyPlanSource).not.toContain("if (!isCurrentProfile) return null;");
  });
});
