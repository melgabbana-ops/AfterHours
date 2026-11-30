export type EmergencyExperienceRunStatus = "ready" | "active" | "paused" | "completed" | "stopped";

export interface EmergencyExperienceRun {
  id: string;
  user_id: string;
  status: EmergencyExperienceRunStatus;
  current_step: number;
}

export interface StopActiveExperienceRunsResult {
  checked: number;
  stopped: number;
  queued: number;
  unpersisted: number;
}

export interface StopActiveExperienceRunsDependencies {
  ownerId: string;
  loadRuns: (ownerId: string) => Promise<readonly EmergencyExperienceRun[]>;
  withdrawConsent: (runId: string, ownerId: string) => Promise<void>;
  updateRun: (args: {
    runId: string;
    expectedUserId: string;
    status: "stopped";
    currentStep: number;
  }) => Promise<void>;
  queuePendingStop: (runId: string, ownerId: string) => boolean;
  clearPendingStop?: (runId: string, ownerId: string) => void;
}

/**
 * Stop every active or paused run visible to the current account, including
 * runs joined as a participant. Only an owned run may use the row-update
 * fallback; participant runs require the atomic consent-withdrawal RPC.
 */
export async function stopActiveExperienceRunsForAccount(
  dependencies: StopActiveExperienceRunsDependencies,
): Promise<StopActiveExperienceRunsResult> {
  const ownerId = dependencies.ownerId.trim();
  if (!ownerId) return { checked: 0, stopped: 0, queued: 0, unpersisted: 0 };

  const loadedRuns = await dependencies.loadRuns(ownerId);
  const uniqueRuns = new Map<string, EmergencyExperienceRun>();
  for (const run of loadedRuns) {
    if (
      run
      && typeof run.id === "string"
      && run.id.trim()
      && typeof run.user_id === "string"
      && run.user_id.trim()
      && (run.status === "active" || run.status === "paused")
    ) {
      uniqueRuns.set(run.id, run);
    }
  }

  let stopped = 0;
  let queued = 0;
  let unpersisted = 0;

  for (const run of uniqueRuns.values()) {
    let serverConfirmed = false;
    try {
      await dependencies.withdrawConsent(run.id, ownerId);
      serverConfirmed = true;
    } catch {
      if (run.user_id === ownerId) {
        try {
          await dependencies.updateRun({
            runId: run.id,
            expectedUserId: ownerId,
            status: "stopped",
            currentStep: Number.isInteger(run.current_step) ? run.current_step : 0,
          });
          serverConfirmed = true;
        } catch {
          // Keep the stop local and persist a retry for the original account.
        }
      }
    }

    if (serverConfirmed) {
      try { dependencies.clearPendingStop?.(run.id, ownerId); } catch { /* A stale marker is harmless and will be reconciled later. */ }
      stopped += 1;
      continue;
    }

    let savedForRetry = false;
    try { savedForRetry = dependencies.queuePendingStop(run.id, ownerId); } catch { /* Report that the retry could not be persisted. */ }
    if (savedForRetry) queued += 1;
    else unpersisted += 1;
  }

  return { checked: uniqueRuns.size, stopped, queued, unpersisted };
}
