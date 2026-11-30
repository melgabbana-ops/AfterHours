export type SafetyPlanSessionStatus = "ready" | "active" | "paused" | "completed" | "stopped";

/** Keep local STOP visible for an active session or any active consent, even before a timer starts. */
export function shouldShowSafetyPlanEmergencyStop(
  sessionStatus: SafetyPlanSessionStatus,
  consentActive: boolean,
): boolean {
  return consentActive || sessionStatus === "active" || sessionStatus === "paused";
}
