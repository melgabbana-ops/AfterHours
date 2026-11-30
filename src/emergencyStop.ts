import type { AfterHoursState } from "./types";
import { notificationEvents } from "./services/notifications";

/** Build the local, fail-closed state for an immediate STOP transition. */
export function createEmergencyStoppedState(
  state: AfterHoursState,
  now: string,
  notice?: string,
): AfterHoursState {
  return {
    ...state,
    consent: { status: "revoked", confirmedAt: null, revokedAt: now },
    notifications: notice
      ? [notificationEvents.safety(notice), ...state.notifications].slice(0, 20)
      : state.notifications,
    session: {
      ...state.session,
      status: "stopped",
      startedAt: null,
      updatedAt: now,
    },
  };
}


export type EmergencyStopRemoteStatus = "idle" | "pending" | "confirmed" | "failed" | "local-only";

/** Describe server and local STOP outcomes without claiming a local save succeeded when it did not. */
export function getEmergencyStopStatusMessage(
  status: EmergencyStopRemoteStatus,
  localSaveFailed: boolean,
  remoteError = "",
): string {
  const withRemoteDetail = (message: string) => {
    const detail = remoteError.trim();
    return detail && !message.includes(detail) ? message + " " + detail : message;
  };

  if (localSaveFailed) {
    switch (status) {
      case "pending":
        return withRemoteDetail("Serverintrekking wordt gecontroleerd, maar lokale STOP-opslag is niet bevestigd. Probeer lokaal opnieuw.");
      case "confirmed":
        return withRemoteDetail("Serverintrekking is bevestigd, maar lokale STOP-opslag is niet bevestigd. Probeer lokaal opnieuw.");
      case "failed":
        return withRemoteDetail("Lokale STOP-opslag en serverintrekking zijn niet bevestigd. Houd de app open, controleer je verbinding en probeer opnieuw.");
      case "local-only":
        return withRemoteDetail("Serveropslag is niet geconfigureerd en lokale STOP-opslag is niet bevestigd. Controleer je opslaginstellingen.");
      default:
        return withRemoteDetail("Lokale STOP-opslag is niet bevestigd. Probeer opnieuw.");
    }
  }

  switch (status) {
    case "pending":
      return withRemoteDetail("De sessie is lokaal gestopt. De serverintrekking wordt nu gecontroleerd.");
    case "confirmed":
      return withRemoteDetail("De sessie is lokaal gestopt en de serverintrekking is bevestigd.");
    case "failed":
      return withRemoteDetail("De sessie is lokaal gestopt, maar de serverintrekking is niet bevestigd. Houd de app open, controleer je verbinding en probeer opnieuw.");
    case "local-only":
      return withRemoteDetail("De sessie is lokaal gestopt. Serveropslag is niet geconfigureerd; STOP blijft op dit apparaat actief.");
    default:
      return withRemoteDetail("De sessie is lokaal gestopt en toestemming is ingetrokken. De serverintrekking wordt opnieuw gecontroleerd zodra de app herstelt.");
  }
}
