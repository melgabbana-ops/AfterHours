import { describe, expect, it } from "vitest";
import { shouldShowColdOpenEmergencyStop } from "./coldOpenSafety";
import coldOpenSource from "./ColdOpenIntro.tsx?raw";
import mainSource from "./main.tsx?raw";
import cinematicWorldSource from "./CinematicWorld.tsx?raw";
import teaserSource from "./Teaser.tsx?raw";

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

  it("keeps STOP visible during authentication recovery when consent is active", () => {
    const authGate = mainSource.slice(mainSource.indexOf("if(!authReady)return"), mainSource.indexOf("if(showColdIntro)return"));
    expect(authGate).toContain("shouldShowColdOpenEmergencyStop(state.session.status,state.consent.status===\"active\")");
    expect(authGate).toContain("onClick={()=>handleCheckIn(\"stop\")}");
  });

  it("keeps STOP visible on the age-confirmation gate when consent is active", () => {
    const ageGate = mainSource.slice(mainSource.indexOf("if(!state.ageConfirmed)return"), mainSource.indexOf("return <div className={`app"));
    expect(ageGate).toContain("shouldShowColdOpenEmergencyStop(state.session.status,state.consent.status===\"active\")");
    expect(ageGate).toContain("onClick={()=>handleCheckIn(\"stop\")}");
  });

  it("passes consent state into the maintenance screen safety controls", () => {
    const maintenanceGate = mainSource.slice(mainSource.indexOf("if(maintenanceStatus.active)return"), mainSource.indexOf("if(screen===\"legal\")return"));
    expect(maintenanceGate).toContain("consentActive={state.consent.status===\"active\"}");
  });

  it("shows pending STOP recovery status on the direct safety screen", () => {
    const safetyRoute = mainSource.indexOf('if(screen==="safety")return');
    const safetyRouteContent = mainSource.slice(safetyRoute, mainSource.indexOf("if(maintenanceStatus.active)return", safetyRoute));

    expect(safetyRoute).toBeGreaterThanOrEqual(0);
    expect(safetyRouteContent).toContain('{safetySyncMessage&&<p className="safety-plan-message" role="status">{safetySyncMessage}</p>}');
  });

  it("replays account-scoped Experience Engine STOP while recovering a persisted session STOP", () => {
    const pendingStopReplay = mainSource.indexOf("const revocationError=await revokeRemoteConsent(localState.session.id,pendingStopAt);");
    const worldStopRecovery = mainSource.indexOf("stopRemoteWorldRunsForAccount(user.id)", pendingStopReplay);
    const remoteHydration = mainSource.indexOf("remote=await loadRemoteState(localState.session.id,user.id)", pendingStopReplay);

    expect(pendingStopReplay).toBeGreaterThanOrEqual(0);
    expect(worldStopRecovery).toBeGreaterThan(pendingStopReplay);
    expect(remoteHydration).toBeGreaterThan(worldStopRecovery);
    expect(mainSource).toContain("worldStopResult.unpersisted>0");
    expect(mainSource).toContain("worldStopResult.queued>0");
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

});

describe("public teaser emergency safety access", () => {
  it("applies local STOP before routing into the safety screen", () => {
    const stopAction = teaserSource.indexOf("applyLocalEmergencyStop(");
    const routeAfterStop = teaserSource.indexOf("openSafetyPlan();", stopAction);

    expect(teaserSource).toContain("{emergencyStopVisible &&");
    expect(teaserSource).toContain('className="maintenance-safety-stop"');
    expect(teaserSource).toContain('url.search = "?stop=1"');
    expect(stopAction).toBeGreaterThanOrEqual(0);
    expect(routeAfterStop).toBeGreaterThan(stopAction);
    expect(mainSource.indexOf('if(screen==="safety")return')).toBeLessThan(mainSource.indexOf("if(!authReady)return"));
  });

  it("routes to the safety controls when local STOP cannot be confirmed", () => {
    const failedStop = teaserSource.indexOf("if (!result.saved)");
    const retryRoute = teaserSource.indexOf("openSafetyPlan();", failedStop);
    const branchReturn = teaserSource.indexOf("return;", failedStop);

    expect(failedStop).toBeGreaterThanOrEqual(0);
    expect(retryRoute).toBeGreaterThan(failedStop);
    expect(branchReturn).toBeGreaterThan(retryRoute);
  });

  it("keeps a safety-plan route visible from the teaser even without an active session", () => {
    expect(teaserSource).toContain('className="maintenance-safety-open"');
    expect(teaserSource).toContain("onClick={openSafetyPlan}");
  });
});

