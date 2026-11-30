import { describe, expect, it, vi } from "vitest";
import { stopActiveExperienceRunsForAccount, type EmergencyExperienceRun } from "./experienceEmergencyStop";

const ownedActive: EmergencyExperienceRun = { id: "run-1", user_id: "user-a", status: "active", current_step: 2 };
const ownedPaused: EmergencyExperienceRun = { id: "run-2", user_id: "user-a", status: "paused", current_step: 4 };
const joinedActive: EmergencyExperienceRun = { id: "run-3", user_id: "user-b", status: "active", current_step: 1 };

function dependencies(runs: EmergencyExperienceRun[]) {
  return {
    ownerId: "user-a",
    loadRuns: vi.fn(async () => runs),
    withdrawConsent: vi.fn(async () => {}),
    updateRun: vi.fn(async () => {}),
    queuePendingStop: vi.fn(() => true),
    clearPendingStop: vi.fn(),
  };
}

describe("immediate Experience Engine STOP from the cold-open", () => {
  it("stops owned and joined active runs visible to the current account", async () => {
    const deps = dependencies([
      ownedActive,
      ownedPaused,
      joinedActive,
      { id: "run-4", user_id: "user-a", status: "completed", current_step: 5 },
    ]);
    const result = await stopActiveExperienceRunsForAccount(deps);

    expect(deps.loadRuns).toHaveBeenCalledWith("user-a");
    expect(deps.withdrawConsent).toHaveBeenCalledTimes(3);
    expect(deps.withdrawConsent).toHaveBeenCalledWith("run-1", "user-a");
    expect(deps.withdrawConsent).toHaveBeenCalledWith("run-2", "user-a");
    expect(deps.withdrawConsent).toHaveBeenCalledWith("run-3", "user-a");
    expect(deps.updateRun).not.toHaveBeenCalled();
    expect(result).toEqual({ checked: 3, stopped: 3, queued: 0, unpersisted: 0 });
  });

  it("uses the terminal-state update fallback for an owned run when withdrawal fails", async () => {
    const deps = dependencies([ownedPaused]);
    deps.withdrawConsent.mockRejectedValueOnce(new Error("RPC unavailable"));
    const result = await stopActiveExperienceRunsForAccount(deps);

    expect(deps.updateRun).toHaveBeenCalledWith({
      runId: "run-2",
      expectedUserId: "user-a",
      status: "stopped",
      currentStep: 4,
    });
    expect(result.stopped).toBe(1);
  });

  it("does not use the owner-row fallback for a joined participant run", async () => {
    const deps = dependencies([joinedActive]);
    deps.withdrawConsent.mockRejectedValueOnce(new Error("RPC unavailable"));
    const result = await stopActiveExperienceRunsForAccount(deps);

    expect(deps.updateRun).not.toHaveBeenCalled();
    expect(deps.queuePendingStop).toHaveBeenCalledWith("run-3", "user-a");
    expect(result).toEqual({ checked: 1, stopped: 0, queued: 1, unpersisted: 0 });
  });

  it("queues a retry for the original account when both owner stop paths fail", async () => {
    const deps = dependencies([ownedActive]);
    deps.withdrawConsent.mockRejectedValueOnce(new Error("RPC unavailable"));
    deps.updateRun.mockRejectedValueOnce(new Error("Update unavailable"));
    const result = await stopActiveExperienceRunsForAccount(deps);

    expect(deps.queuePendingStop).toHaveBeenCalledWith("run-1", "user-a");
    expect(result).toEqual({ checked: 1, stopped: 0, queued: 1, unpersisted: 0 });
  });

  it("reports when a retry cannot be persisted", async () => {
    const deps = dependencies([ownedActive]);
    deps.withdrawConsent.mockRejectedValueOnce(new Error("RPC unavailable"));
    deps.updateRun.mockRejectedValueOnce(new Error("Update unavailable"));
    deps.queuePendingStop.mockReturnValueOnce(false);
    const result = await stopActiveExperienceRunsForAccount(deps);

    expect(result).toEqual({ checked: 1, stopped: 0, queued: 0, unpersisted: 1 });
  });

  it("continues stopping other runs after one run cannot be confirmed", async () => {
    const deps = dependencies([ownedActive, ownedPaused]);
    deps.withdrawConsent.mockRejectedValueOnce(new Error("RPC unavailable"));
    deps.updateRun.mockRejectedValueOnce(new Error("Update unavailable"));
    deps.withdrawConsent.mockResolvedValueOnce();
    const result = await stopActiveExperienceRunsForAccount(deps);

    expect(result).toEqual({ checked: 2, stopped: 1, queued: 1, unpersisted: 0 });
  });

  it("deduplicates repeated run IDs before sending stop requests", async () => {
    const deps = dependencies([ownedActive, ownedActive]);
    const result = await stopActiveExperienceRunsForAccount(deps);

    expect(deps.withdrawConsent).toHaveBeenCalledTimes(1);
    expect(result.checked).toBe(1);
  });

  it("does not access the server when the original account ID is blank", async () => {
    const deps = dependencies([ownedActive]);
    deps.ownerId = "   ";
    const result = await stopActiveExperienceRunsForAccount(deps);

    expect(deps.loadRuns).not.toHaveBeenCalled();
    expect(result).toEqual({ checked: 0, stopped: 0, queued: 0, unpersisted: 0 });
  });
});
