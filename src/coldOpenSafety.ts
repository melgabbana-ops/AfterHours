export type ColdOpenSessionStatus = "ready" | "active" | "paused" | "completed" | "stopped";

/** Show direct STOP when either the guided session or an Experience Engine consent is active. */
export function shouldShowColdOpenEmergencyStop(
  sessionStatus: ColdOpenSessionStatus,
  consentActive: boolean,
): boolean {
  return consentActive || sessionStatus === "active" || sessionStatus === "paused";
}
