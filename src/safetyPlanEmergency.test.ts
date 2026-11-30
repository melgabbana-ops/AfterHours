import { describe, expect, it } from "vitest";
import { shouldShowSafetyPlanEmergencyStop } from "./safetyPlanEmergency";
import mainSource from "./main.tsx?raw";
import safetyPlanSource from "./SafetyPlan.tsx?raw";

describe("safety plan emergency STOP visibility", () => {
  it.each([
    ["an active guided session", "active", false, true],
    ["a paused guided session", "paused", false, true],
    ["active consent before a guided session starts", "ready", true, true],
    ["a ready session without consent", "ready", false, false],
    ["a completed session without consent", "completed", false, false],
    ["a stopped session without consent", "stopped", false, false],
  ] as const)("shows STOP for %s", (_description, status, consentActive, expected) => {
    expect(shouldShowSafetyPlanEmergencyStop(status, consentActive)).toBe(expected);
  });

  it("passes active consent into both the safety plan and its loading fallback", () => {
    expect(mainSource).toContain('consentActive={state.consent.status==="active"}');
    expect(mainSource).toContain('shouldShowSafetyPlanEmergencyStop(state.session.status,state.consent.status==="active")');
    expect(safetyPlanSource).toContain("shouldShowSafetyPlanEmergencyStop(sessionStatus, consentActive)");
  });

  it("renders the direct safety route before maintenance and authentication gates", () => {
    const safetyRoute = mainSource.indexOf('if(screen==="safety")return');
    const maintenanceGate = mainSource.indexOf("if(maintenanceStatus.active)return");
    const authenticationGate = mainSource.indexOf("if(!authReady)return");
    expect(safetyRoute).toBeGreaterThanOrEqual(0);
    expect(safetyRoute).toBeLessThan(maintenanceGate);
    expect(safetyRoute).toBeLessThan(authenticationGate);
  });

  it("does not show pause or resume actions for consent-only STOP access", () => {
    expect(safetyPlanSource).toContain("{showEmergencyStop ? <div");
    expect(safetyPlanSource).toContain("{isSessionActive && (");
    expect(safetyPlanSource).toContain('className="safety-stop-action"');
  });
});
