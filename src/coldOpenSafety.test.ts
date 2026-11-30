import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shouldShowColdOpenEmergencyStop } from "./coldOpenSafety";
import coldOpenSource from "./ColdOpenIntro.tsx?raw";
import mainSource from "./main.tsx?raw";
import cinematicWorldSource from "./CinematicWorld.tsx?raw";
const coldOpenStyles = readFileSync(new URL("./cold-open-intro.css", import.meta.url), "utf8");

describe("cold-open emergency STOP visibility", () => {
  it.each(["active", "paused"] as const)("shows STOP for an %s guided session", (status) => {
    expect(shouldShowColdOpenEmergencyStop(status, false)).toBe(true);
  });

  it("shows STOP when Experience Engine consent is active even without a guided timer session", () => {
    expect(shouldShowColdOpenEmergencyStop("ready", true)).toBe(true);
  });

  it("does not show STOP when no session or Experience Engine consent is active", () => {
    expect(shouldShowColdOpenEmergencyStop("ready", false)).toBe(false);
    expect(shouldShowColdOpenEmergencyStop("completed", false)).toBe(false);
    expect(shouldShowColdOpenEmergencyStop("stopped", false)).toBe(false);
  });

  it("wires consent state into the visible cold-open STOP control", () => {
    expect(coldOpenSource).toContain("shouldShowColdOpenEmergencyStop(sessionStatus, consentActive)");
    expect(coldOpenSource).toContain("{showEmergencyStop &&");
    expect(mainSource).toContain('consentActive={state.consent.status==="active"}');
  });

  it("connects the global STOP flow to account-scoped Experience Engine revocation", () => {
    expect(mainSource).toContain("stopRemoteWorldRunsForAccount(ownerId)");
    expect(mainSource).toContain("stopWorldRuns=true");
  });

  it("auto-stops a recoverable run when its consent is no longer active", () => {
    expect(cinematicWorldSource).toContain("shouldAutoStopRecoverableExperienceRun");
    expect(cinematicWorldSource).toContain("void stopRecoverableRun(recoverableRun)");
  });
});


describe("cold-open keyboard accessibility", () => {
  it("groups entry and safety actions under an accessible name", () => {
    expect(coldOpenSource).toContain('role="group" aria-label={t("Start en veiligheid", "Entry and safety")}');
  });

  it("provides a visible high-contrast focus ring for keyboard users", () => {
    expect(coldOpenStyles).toContain(".cold-open-actions button:focus-visible");
    expect(coldOpenStyles).toContain("outline:2px solid #f3e9d8");
    expect(coldOpenStyles).toContain("outline-offset:4px");
  });
});
