import { describe, expect, it } from "vitest";
import couplesPlaySource from "./CouplesPlay.tsx?raw";
import { buildCouplesPlayPresence, canStartRemotePlay, canResumeRemotePlay, shouldPauseRemotePlay, normalizeRoomCode, ROOM_CODE_LENGTH, REMOTE_DUO_SERVER_AUTHORIZATION_READY, canConnectRemoteRoom, stopCouplesPlayImmediately, type CouplesPlayStopChannel } from "./couplesPlayState";

describe("remote couple play safety", () => {
  const ready = { connected: true, serverAuthorized: true, participantCount: 2, partnerPresent: true, ownConsent: true, partnerConsent: true };

  it("starts only when exactly two connected participants both consent", () => {
    expect(canStartRemotePlay(ready)).toBe(true);
    expect(canStartRemotePlay({ ...ready, participantCount: 3 })).toBe(false);
    expect(canStartRemotePlay({ ...ready, partnerConsent: false })).toBe(false);
    expect(canStartRemotePlay({ ...ready, connected: false })).toBe(false);
    expect(canStartRemotePlay({ ...ready, serverAuthorized: false })).toBe(false);
  });

  it("pauses an active remote experience when the partner disconnects", () => {
    expect(shouldPauseRemotePlay({ connected: true, active: true, partnerPresent: false })).toBe(true);
    expect(shouldPauseRemotePlay({ connected: true, active: true, partnerPresent: true })).toBe(false);
    expect(shouldPauseRemotePlay({ connected: true, active: false, partnerPresent: false })).toBe(false);
    expect(shouldPauseRemotePlay({ connected: false, active: true, partnerPresent: true })).toBe(true);
  });

  it("requires the partner to be present and consenting before resuming", () => {
    expect(canResumeRemotePlay({ connected: true, serverAuthorized: true, participantCount: 2, partnerPresent: true, ownConsent: true, partnerConsent: true })).toBe(true);
    expect(canResumeRemotePlay({ connected: true, serverAuthorized: true, participantCount: 2, partnerPresent: false, ownConsent: true, partnerConsent: true })).toBe(false);
    expect(canResumeRemotePlay({ connected: true, serverAuthorized: true, participantCount: 2, partnerPresent: true, ownConsent: false, partnerConsent: true })).toBe(false);
    expect(canResumeRemotePlay({ connected: true, serverAuthorized: true, participantCount: 2, partnerPresent: true, ownConsent: true, partnerConsent: false })).toBe(false);
    expect(canResumeRemotePlay({ connected: false, serverAuthorized: true, participantCount: 2, partnerPresent: true, ownConsent: true, partnerConsent: true })).toBe(false);
    expect(canResumeRemotePlay({ connected: true, serverAuthorized: false, participantCount: 2, partnerPresent: true, ownConsent: true, partnerConsent: true })).toBe(false);
  });
});


describe("remote room authorization gate", () => {
  it("keeps public realtime rooms disabled until server-side authorization is implemented and verified", () => {
    expect(REMOTE_DUO_SERVER_AUTHORIZATION_READY).toBe(false);
    expect(canConnectRemoteRoom(REMOTE_DUO_SERVER_AUTHORIZATION_READY)).toBe(false);
    expect(canConnectRemoteRoom(true)).toBe(true);
  });

  it("blocks auth lookup and public presence before creating a remote channel", () => {
    expect(couplesPlaySource).toContain("if (!REMOTE_DUO_SERVER_AUTHORIZATION_READY) {");
    const remoteGate = couplesPlaySource.indexOf("if (mode === \"remote\" && !canConnectRemoteRoom(REMOTE_DUO_SERVER_AUTHORIZATION_READY))");
    const channelCreation = couplesPlaySource.indexOf('client.channel("couples-" + roomCode');
    expect(remoteGate).toBeGreaterThan(-1);
    expect(channelCreation).toBeGreaterThan(remoteGate);
    expect(couplesPlaySource).toContain("REMOTE · ACCESS LOCKED");
    expect(couplesPlaySource).toContain("No realtime room is opened and no presence is shared");
  });
});

describe("remote room code validation", () => {
  it("accepts only complete 16-character codes and normalizes case and separators", () => {
    expect(ROOM_CODE_LENGTH).toBe(16);
    expect(normalizeRoomCode("ab-cd efgh ijkl mn23")).toBe("ABCDEFGHIJKLMN23");
    expect(normalizeRoomCode("123456789012345" )).toBe("");
    expect(normalizeRoomCode(null)).toBe("");
  });
});

describe("immediate couple-play STOP", () => {
  it("updates local safety state before waiting on remote broadcasts", () => {
    const events: string[] = [];
    const channel: CouplesPlayStopChannel = {
      send: (message) => {
        events.push("broadcast:" + message.event);
        return new Promise<unknown>(() => {});
      },
    };

    stopCouplesPlayImmediately({
      setOwnConsent: (value) => events.push("own-consent:" + value),
      setPartnerConsent: (value) => events.push("partner-consent:" + value),
      setStatus: (value) => events.push("status:" + value),
      setMessage: (value) => events.push("message:" + value),
      channel,
      round: 2,
      message: "Stopped locally",
    });

    expect(events).toEqual([
      "own-consent:false",
      "partner-consent:false",
      "status:stopped",
      "message:Stopped locally",
      "broadcast:reset-consent",
      "broadcast:play-state",
    ]);
  });

  it("keeps STOP effective when the realtime client throws synchronously", () => {
    const events: string[] = [];
    const channel: CouplesPlayStopChannel = {
      send: () => { throw new Error("offline"); },
    };

    expect(() => stopCouplesPlayImmediately({
      setOwnConsent: (value) => events.push("own-consent:" + value),
      setPartnerConsent: (value) => events.push("partner-consent:" + value),
      setStatus: (value) => events.push("status:" + value),
      setMessage: (value) => events.push("message:" + value),
      channel,
      round: 0,
      message: "Stopped locally",
    })).not.toThrow();

    expect(events.slice(0, 4)).toEqual([
      "own-consent:false",
      "partner-consent:false",
      "status:stopped",
      "message:Stopped locally",
    ]);
  });
});


describe("privacy-minimized remote room presence", () => {
  it("shares only an ephemeral room identifier", () => {
    const presence = buildCouplesPlayPresence("ephemeral-room-id");
    expect(presence).toEqual({ participantId: "ephemeral-room-id" });
    expect(Object.keys(presence)).toEqual(["participantId"]);
  });

  it("rejects a missing ephemeral participant identifier", () => {
    expect(() => buildCouplesPlayPresence("  ")).toThrow("A temporary participant ID is required.");
  });
});
