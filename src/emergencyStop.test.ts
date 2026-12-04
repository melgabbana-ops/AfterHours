import { describe, expect, it } from "vitest";
import { applyLocalEmergencyStop, createEmergencyStoppedState, getEmergencyStopStatusMessage, hasVerifiedRemoteSessionContext } from "./emergencyStop";
import { defaultState } from "./storage";
import type { AfterHoursState } from "./types";

function activeState() {
  const state = defaultState();
  const startedAt = "2026-11-27T02:30:00.000Z";
  const profileId = "550e8400-e29b-41d4-a716-446655440000";
  const sessionId = "550e8400-e29b-41d4-a716-446655440001";
  return {
    ...state,
    profile: { ...state.profile, id: profileId },
    consent: { status: "active" as const, confirmedAt: startedAt, revokedAt: null },
    session: { ...state.session, id: sessionId, profileId, status: "active" as const, startedAt, updatedAt: startedAt },
  };
}


describe("verified remote emergency STOP context", () => {
  it("allows a real owner-matched active UUID session before the local STOP transition", () => {
    expect(hasVerifiedRemoteSessionContext(activeState())).toBe(true);
  });

  it("rejects the synthetic default state returned when browser storage is unavailable", () => {
    expect(hasVerifiedRemoteSessionContext(defaultState())).toBe(false);
  });

  it("rejects a session whose profile owner does not match the active profile", () => {
    const state = activeState();
    expect(hasVerifiedRemoteSessionContext({
      ...state,
      session: { ...state.session, profileId: "550e8400-e29b-41d4-a716-446655440099" },
    })).toBe(false);
  });

  it("rejects a local or malformed session identifier even when local consent is active", () => {
    const state = activeState();
    expect(hasVerifiedRemoteSessionContext({
      ...state,
      session: { ...state.session, id: "local-session" },
    })).toBe(false);
  });

  it("does not mistake the already-stopped local state for pre-STOP remote context", () => {
    const state = activeState();
    const stopped = createEmergencyStoppedState(state, "2026-12-04T05:00:00.000Z");
    expect(hasVerifiedRemoteSessionContext(stopped)).toBe(false);
  });
});

describe("emergency STOP status messaging", () => {
  it("does not claim local STOP succeeded when persistence failed but server revocation is confirmed", () => {
    const message = getEmergencyStopStatusMessage("confirmed", true);
    expect(message).toContain("Serverintrekking is bevestigd");
    expect(message).toContain("lokale STOP-opslag is niet bevestigd");
    expect(message).not.toContain("De sessie is lokaal gestopt");
  });

  it("reports both failures when neither local persistence nor server revocation is confirmed", () => {
    const message = getEmergencyStopStatusMessage("failed", true, "Netwerkfout");
    expect(message).toContain("Lokale STOP-opslag en serverintrekking zijn niet bevestigd");
    expect(message).toContain("Netwerkfout");
  });

  it("retains the confirmed message when local STOP persistence succeeded", () => {
    expect(getEmergencyStopStatusMessage("confirmed", false)).toBe("De sessie is lokaal gestopt en de serverintrekking is bevestigd.");
  });

  it("includes shared-run STOP failures when session consent revocation is confirmed", () => {
    const message = getEmergencyStopStatusMessage(
      "confirmed",
      false,
      "Experience Engine STOP could not be fully confirmed or queued locally.",
    );

    expect(message).toContain("serverintrekking is bevestigd");
    expect(message).toContain("Experience Engine STOP could not be fully confirmed or queued locally.");
  });

  it("preserves remote failure details when local STOP persistence also failed", () => {
    const message = getEmergencyStopStatusMessage("confirmed", true, "Shared run STOP is still pending.");

    expect(message).toContain("lokale STOP-opslag is niet bevestigd");
    expect(message).toContain("Shared run STOP is still pending.");
  });

  it("does not duplicate a remote error detail in the failed state", () => {
    const message = getEmergencyStopStatusMessage("failed", false, "Netwerkfout");

    expect(message.match(/Netwerkfout/g)).toHaveLength(1);
  });

});

describe("emergency STOP state transition", () => {
  it("revokes consent and stops the session at the supplied timestamp", () => {
    const state = activeState();
    const now = "2026-11-27T03:00:00.000Z";

    const stopped = createEmergencyStoppedState(state, now);

    expect(stopped.consent).toEqual({ status: "revoked", confirmedAt: null, revokedAt: now });
    expect(stopped.session).toMatchObject({ status: "stopped", startedAt: null, updatedAt: now });
  });

  it("preserves profile, history and existing notifications when no notice is supplied", () => {
    const state = activeState();
    const stopped = createEmergencyStoppedState(state, "2026-11-27T03:00:00.000Z");

    expect(stopped.profile).toBe(state.profile);
    expect(stopped.history).toBe(state.history);
    expect(stopped.notifications).toBe(state.notifications);
    expect(stopped.ageConfirmed).toBe(state.ageConfirmed);
    expect(stopped.safety).toBe(state.safety);
  });

  it("adds a safety notice without allowing the notification list to grow beyond twenty", () => {
    const state = {
      ...activeState(),
      notifications: Array.from({ length: 20 }, (_, index) => ({
        id: `notification-${index}`,
        kind: "message" as const,
        title: "Message",
        body: "Existing notification",
        createdAt: "2026-11-27T02:00:00.000Z",
        read: false,
      })),
    };

    const stopped = createEmergencyStoppedState(state, "2026-11-27T03:00:00.000Z", "Session stopped.");

    expect(stopped.notifications).toHaveLength(20);
    expect(stopped.notifications[0]).toMatchObject({ kind: "safety", body: "Session stopped." });
    expect(stopped.notifications[stopped.notifications.length - 1]?.id).toBe("notification-18");
  });
});

describe("verified local emergency STOP helper", () => {
  const now = "2026-12-01T18:00:00.000Z";

  it("persists and verifies STOP before returning success", () => {
    let persisted: AfterHoursState = activeState();
    const clearedProfiles: string[] = [];
    const result = applyLocalEmergencyStop({
      loadState: () => persisted,
      saveState: (next) => { persisted = next; },
      clearTimer: (profileId) => { clearedProfiles.push(profileId); return true; },
    }, now);

    expect(result.saved).toBe(true);
    expect(result.timerCleared).toBe(true);
    expect(result.stoppedState?.session.status).toBe("stopped");
    expect(persisted.consent).toEqual({ status: "revoked", confirmedAt: null, revokedAt: now });
    expect(persisted.session).toMatchObject({ status: "stopped", startedAt: null, updatedAt: now });
    expect(clearedProfiles).toEqual([persisted.profile.id]);
  });

  it("still attempts timer cleanup when local persistence throws and never claims success", () => {
    const original = activeState();
    let timerCleared = false;
    const result = applyLocalEmergencyStop({
      loadState: () => original,
      saveState: () => { throw new Error("storage unavailable"); },
      clearTimer: () => { timerCleared = true; return true; },
    }, now);

    expect(result.saved).toBe(false);
    expect(result.timerCleared).toBe(true);
    expect(timerCleared).toBe(true);
    expect(original.session.status).toBe("active");
  });

  it("does not claim persistence when the read-back state does not match the revocation", () => {
    const original = activeState();
    let reads = 0;
    const result = applyLocalEmergencyStop({
      loadState: () => {
        reads += 1;
        return reads === 1 ? original : defaultState();
      },
      saveState: () => undefined,
      clearTimer: () => true,
    }, now);

    expect(result.saved).toBe(false);
    expect(result.stoppedState?.session.status).toBe("stopped");
  });

  it("fails closed when the current local state cannot be read", () => {
    const result = applyLocalEmergencyStop({
      loadState: () => { throw new Error("storage unavailable"); },
      saveState: () => { throw new Error("must not be called"); },
      clearTimer: () => { throw new Error("must not be called"); },
    }, now);

    expect(result).toEqual({ saved: false, timerCleared: false, stoppedState: null });
  });
});

