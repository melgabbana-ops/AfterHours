import { describe, expect, it } from "vitest";
import mainSource from "../main.tsx?raw";
import { canStartSessionWithVerifiedState, getPendingStopTimestamp, getSessionSafetyAnnouncement, getTaskChoiceFeedback, isTaskPassed, PASS_TASK_SELECTION, shouldResumeSession, shouldResumeSessionBeforeHydration } from "./sessionSafety";

describe("session resume safety", () => {
  it("resumes only when both persisted session and consent are active", () => {
    expect(shouldResumeSession("active", "active")).toBe(true);
  });

  it("does not resume an active local session when server state could not be verified", () => {
    expect(shouldResumeSession("active", "active", false)).toBe(false);
    expect(shouldResumeSession("paused", "active", false)).toBe(false);
  });

  it.each([
    ["ready", "pending"],
    ["ready", "active"],
    ["ready", "revoked"],
    ["active", "pending"],
    ["active", "revoked"],
    ["paused", "pending"],
    ["paused", "active"],
    ["paused", "revoked"],
    ["stopped", "pending"],
    ["stopped", "active"],
    ["stopped", "revoked"],
    ["completed", "pending"],
    ["completed", "active"],
    ["completed", "revoked"],
  ] as const)("never resumes session=%s with consent=%s", (sessionStatus, consentStatus) => {
    expect(shouldResumeSession(sessionStatus, consentStatus)).toBe(false);
  });
});


describe("verified session start", () => {
  it("keeps local-only sessions available without remote authentication", () => {
    expect(canStartSessionWithVerifiedState(false, false, false)).toBe(true);
  });

  it("requires authentication for account-backed sessions", () => {
    expect(canStartSessionWithVerifiedState(true, false, true)).toBe(false);
  });

  it("blocks manual resume while remote state is unverified", () => {
    expect(canStartSessionWithVerifiedState(true, true, false)).toBe(false);
  });

  it("allows account-backed sessions only after remote state is verified", () => {
    expect(canStartSessionWithVerifiedState(true, true, true)).toBe(true);
  });

  it("honors a server-reported consent revocation over any stale local active state", () => {
    expect(shouldResumeSession("active", "revoked", true)).toBe(false);
  });
});

describe("session safety announcements", () => {
  it.each([
    ["started", "nl", "Sessie gestart.", "polite"],
    ["task-passed", "nl", "PASS geregistreerd. Deze vraag is overgeslagen. Je hoeft niets uit te leggen.", "polite"],
    ["task-passed", "en", "PASS recorded. This question was skipped. No explanation is needed.", "polite"],
    ["started", "en", "Session started.", "polite"],
    ["paused", "nl", "Sessie gepauzeerd. Je kunt hervatten wanneer je er klaar voor bent.", "polite"],
    ["paused", "en", "Session paused. You can resume when you are ready.", "polite"],
    ["timer-paused", "nl", "De ronde is afgelopen. De sessie staat op pauze.", "polite"],
    ["timer-paused", "en", "The round has ended. The session is paused.", "polite"],
    ["resumed", "nl", "Sessie hervat.", "polite"],
    ["resumed", "en", "Session resumed.", "polite"],
    ["consent-confirmed", "nl", "Toestemming bevestigd. Je kunt de experience starten wanneer je er klaar voor bent.", "polite"],
    ["consent-confirmed", "en", "Consent confirmed. You can start the experience when you are ready.", "polite"],
    ["stopped", "nl", "Sessie onmiddellijk gestopt. Toestemming is ingetrokken. Bevestig opnieuw voordat je start.", "assertive"],
    ["stopped", "en", "Session stopped immediately. Consent has been revoked. Confirm again before starting.", "assertive"],
    ["consent-revoked", "nl", "Toestemming ingetrokken. De sessie is gestopt. Bevestig opnieuw voordat je start.", "assertive"],
    ["consent-revoked", "en", "Consent revoked. The session is stopped. Confirm again before starting.", "assertive"],
  ] as const)(
    "announces %s in %s with %s priority",
    (event, language, message, priority) => {
      expect(getSessionSafetyAnnouncement(event, language)).toEqual({ message, priority });
    },
  );
});


describe("session task PASS", () => {
  it("uses a dedicated marker without treating a normal answer as PASS", () => {
    expect(isTaskPassed(PASS_TASK_SELECTION)).toBe(true);
    expect(isTaskPassed("Tempo")).toBe(false);
    expect(isTaskPassed(null)).toBe(false);
  });

  it.each([
    [PASS_TASK_SELECTION, "nl", "Vraag overgeslagen. Geen straf of uitleg nodig."],
    [PASS_TASK_SELECTION, "en", "Question skipped. No penalty or explanation is needed."],
    ["Tempo", "nl", "Je keuze is bewaard voor deze ronde. Je kunt altijd van richting veranderen."],
    ["Pace", "en", "Your choice is saved for this round. You can always change direction."],
    [null, "nl", "Kies alleen als dit voor jou goed voelt en stem samen af."],
    [null, "en", "Choose only if it feels right for you, and check in with each other."],
  ] as const)("provides safe feedback for selection=%s in %s", (selection, language, expected) => {
    expect(getTaskChoiceFeedback(selection, language)).toBe(expected);
  });
});


describe("initial session hydration safety", () => {
  it("allows an active local-only session to restore without a remote account", () => {
    expect(shouldResumeSessionBeforeHydration(false, "active", "active")).toBe(true);
  });

  it("keeps a Supabase-backed local session paused until remote state is verified", () => {
    expect(shouldResumeSessionBeforeHydration(true, "active", "active")).toBe(false);
  });

  it("does not resume local-only sessions unless both session and consent are active", () => {
    expect(shouldResumeSessionBeforeHydration(false, "paused", "active")).toBe(false);
    expect(shouldResumeSessionBeforeHydration(false, "active", "revoked")).toBe(false);
  });
});


describe("offline STOP recovery", () => {
  it("marks only a stopped session with revoked consent for remote replay", () => {
    expect(getPendingStopTimestamp("stopped", "revoked", "2026-11-19T20:00:00.000Z", "2026-11-19T20:00:01.000Z")).toBe("2026-11-19T20:00:00.000Z");
    expect(getPendingStopTimestamp("active", "revoked", "2026-11-19T20:00:00.000Z", "2026-11-19T20:00:01.000Z")).toBeNull();
    expect(getPendingStopTimestamp("stopped", "active", "2026-11-19T20:00:00.000Z", "2026-11-19T20:00:01.000Z")).toBeNull();
  });

  it("uses the persisted session update time for older stopped records without a revocation timestamp", () => {
    expect(getPendingStopTimestamp("stopped", "revoked", null, "2026-11-19T20:00:01.000Z")).toBe("2026-11-19T20:00:01.000Z");
  });

  it("falls back to the valid session update time when the revocation timestamp is malformed", () => {
    expect(getPendingStopTimestamp("stopped", "revoked", "not-a-date", "2026-11-19T20:00:01.000Z")).toBe("2026-11-19T20:00:01.000Z");
  });

  it("ignores STOP records when both persisted timestamps are malformed", () => {
    expect(getPendingStopTimestamp("stopped", "revoked", "not-a-date", "also-not-a-date")).toBeNull();
    expect(getPendingStopTimestamp("stopped", "revoked", null, "   ")).toBeNull();
  });

  it("persists the local STOP snapshot before starting remote revocation", () => {
    const start = mainSource.indexOf("const persistStoppedState=");
    const end = mainSource.indexOf("const stop=()=>", start);
    const handler = mainSource.slice(start, end);
    expect(handler).toContain("saveState(stoppedState)");
    expect(handler.indexOf("saveState(stoppedState)")).toBeLessThan(handler.indexOf("revokeConsentRemotely(stoppedState.session.id,now)"));
  });

  it("replays a pending STOP before loading remote state and retries hydration on reconnect", () => {
    const start = mainSource.indexOf("const hydrate=async()=>");
    const end = mainSource.indexOf("const handleOnline=", start);
    const hydrate = mainSource.slice(start, end);
    expect(hydrate).toContain("getPendingStopTimestamp");
    expect(hydrate.indexOf("revokeRemoteConsent(localState.session.id,pendingStopAt)")).toBeLessThan(hydrate.indexOf("loadRemoteState(localState.session.id,user.id)"));
    expect(mainSource).toContain('window.addEventListener("online",handleOnline)');
  });

  it("preserves a pending local STOP when the account is signed out or unavailable", () => {
    expect(mainSource).toContain("if(pendingStopAt){\n     setState(localState);\n     setCheckIn(\"stop\")");
    const signedOut = mainSource.slice(mainSource.indexOf('if(event==="SIGNED_OUT")'), mainSource.indexOf('if(session?.user)', mainSource.indexOf('if(event==="SIGNED_OUT")')));
    expect(signedOut).toContain("const localState=loadState()");
    expect(signedOut).toContain("if(pendingStopAt)");
    expect(signedOut).toContain("setState(localState)");
  });
});

describe("error-boundary emergency STOP", () => {
  const start = mainSource.indexOf("handleEmergencyStop=");
  const end = mainSource.indexOf("\n render(){", start);
  const handler = mainSource.slice(start, end);

  it("attempts server revocation only after capturing a verified pre-STOP account session", () => {
    expect(handler).toContain("let remoteContext:AfterHoursState|null=null;");
    expect(handler).toContain("remoteContext=loadState()");
    expect(handler).toContain("hasVerifiedRemoteSessionContext(remoteContext)");
    expect(handler).toContain("applyLocalEmergencyStop({loadState,saveState,clearTimer},now)");
    expect(handler).toContain("const saved=localStop.saved");
    expect(handler).toContain("revokeRemoteConsent(remoteContext.session.id,now)");
    expect(handler.indexOf("remoteContext=loadState()")).toBeLessThan(handler.indexOf("applyLocalEmergencyStop({loadState,saveState,clearTimer},now)"));
    expect(handler.indexOf("applyLocalEmergencyStop({loadState,saveState,clearTimer},now)")).toBeLessThan(handler.indexOf("revokeRemoteConsent(remoteContext.session.id,now)"));
    expect(handler).toContain("if(!remoteAvailable||!remoteContext)return;");
    expect(handler).toContain(".catch(error=>");
  });

  it("reports remote failure and offers a retry without replacing the local STOP", () => {
    expect(mainSource).toContain('this.state.remoteStopStatus==="failed"');
    expect(mainSource).toContain("Serverintrekking opnieuw proberen");
    expect(handler).toContain("stopApplied:saved");
    expect(handler).toContain("stopSaveFailed:!saved");
  });
});
