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
    expect(safetyPlanSource.match(/setShowSafeword\(false\)/g)).toHaveLength(3);
    expect(safetyPlanSource.match(/setShowAmberSignal\(false\)/g)).toHaveLength(3);
  });

  it("explains that signals are hidden on screen but remain local to the device", () => {
    expect(safetyPlanSource).toContain("De signalen zijn standaard verborgen op het scherm.");
    expect(safetyPlanSource).toContain("Signals are hidden on screen by default.");
    expect(safetyPlanSource).toContain("Ze worden niet naar de server gestuurd.");
    expect(safetyPlanSource).toContain("They are not sent to the server.");
  });
});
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
    const privateFields = safetyPlanSource.indexOf("privateFieldsHidden ? (");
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
    expect(safetyPlanSource).toContain("value={plan.boundaries}");
  });
});

