import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const boundaryStart = source.indexOf("class AppErrorBoundary");
const boundaryEnd = source.indexOf("\n\nconst roundTasks", boundaryStart);
const boundary = source.slice(boundaryStart, boundaryEnd);
const handlerStart = boundary.indexOf("handleEmergencyStop=");
const handlerEnd = boundary.indexOf("\n render()", handlerStart);
const handler = boundary.slice(handlerStart, handlerEnd);

const authGateStart = source.indexOf("if(!authReady)return");
const authGateEnd = source.indexOf("if(showColdIntro)", authGateStart);
const authGate = source.slice(authGateStart, authGateEnd);

describe("crash-recovery emergency STOP", () => {
  it("keeps a direct STOP control in the error-boundary fallback", () => {
    expect(boundaryStart).toBeGreaterThanOrEqual(0);
    expect(boundaryEnd).toBeGreaterThan(boundaryStart);
    expect(boundary).toContain('className="safety-stop-action"');
    expect(boundary).toContain('aria-label={this.state.remoteStopStatus==="confirmed"?"Lokale STOP-opslag opnieuw proberen":"STOP: sessie onmiddellijk stoppen"}');
    expect(boundary).toContain("onClick={this.handleEmergencyStop}");
    expect(boundary).toContain("STOP NU");
  });

  it("keeps local STOP retry available when server revocation succeeds but local persistence fails", () => {
    expect(boundary).toContain('!alreadyStopped&&!this.state.stopApplied&&<button');
    expect(boundary).not.toContain('&&!this.state.remoteStopStatus!=="confirmed"');
    expect(boundary).toContain('this.state.remoteStopStatus==="confirmed"?"LOKAAL OPNIEUW PROBEREN":"STOP NU"');
    expect(boundary).toContain('aria-label={this.state.remoteStopStatus==="confirmed"?"Lokale STOP-opslag opnieuw proberen":"STOP: sessie onmiddellijk stoppen"}');
  });

  it("persists and verifies the local STOP before clearing the timer", () => {
    expect(handlerStart).toBeGreaterThanOrEqual(0);
    expect(handler).toContain("applyLocalEmergencyStop({loadState,saveState,clearTimer},now)");
    expect(handler).toContain("const saved=localStop.saved");
    expect(handler).toContain("const current=localStop.stoppedState");
    expect(handler).toContain("if(!current){");
    expect(handler).toContain("return;");
    expect(handler).toContain("let remoteContext:AfterHoursState|null=null;");
    expect(handler).toContain("remoteContext=loadState()");
    expect(handler).toContain("hasVerifiedRemoteSessionContext(remoteContext)");
    expect(handler).toContain("void revokeRemoteConsent(remoteContext.session.id,now)");
    expect(handler.indexOf("remoteContext=loadState()")).toBeLessThan(handler.indexOf("applyLocalEmergencyStop({loadState,saveState,clearTimer},now)"));
    expect(handler.indexOf("if(!current){")).toBeLessThan(handler.indexOf("void revokeRemoteConsent(remoteContext.session.id,now)"));
  });

  it("starts server revocation asynchronously without delaying the local STOP", () => {
    expect(handler).not.toContain("await ");
    expect(handler).toContain("void revokeRemoteConsent(remoteContext.session.id,now)");
    expect(handler.indexOf("applyLocalEmergencyStop({loadState,saveState,clearTimer},now)")).toBeLessThan(handler.indexOf("void revokeRemoteConsent(remoteContext.session.id,now)"));
    expect(handler).toContain(".then(error=>");
    expect(handler).toContain(".catch(error=>");
    expect(boundary).toContain("getEmergencyStopStatusMessage(this.state.remoteStopStatus,this.state.stopSaveFailed,this.state.remoteStopError)");
  });

  it("keeps the crash-screen STOP prominent and keyboard-visible", () => {
    expect(styles).toContain(".gate-card .safety-stop-action");
    expect(styles).toContain(".gate-card .safety-stop-action:focus-visible");
  });
  it("keeps local STOP and safety-plan access available while authentication is restoring", () => {
    expect(authGateStart).toBeGreaterThanOrEqual(0);
    expect(authGateEnd).toBeGreaterThan(authGateStart);
    expect(authGate).toContain('className="safety-stop-action"');
    expect(authGate).toContain('onClick={()=>handleCheckIn("stop")}');
    expect(authGate).toContain('shouldShowColdOpenEmergencyStop(state.session.status,state.consent.status==="active")');
    expect(authGate).toContain('onClick={()=>setScreen("safety")}');
    expect(authGate).toContain('aria-live="assertive"');
    expect(styles).toContain(".gate-card .gate-safety-link:focus-visible");
  });

  it("keeps the crash fallback renderable when browser storage cannot be read", () => {
    expect(boundary).toContain("let alreadyStopped=false;");
    expect(boundary).toContain("try {");
    expect(boundary).toContain("const localState=loadState();");
    expect(boundary).toContain("} catch {");
    expect(boundary).toContain("keep the local STOP control available");
  });

});
