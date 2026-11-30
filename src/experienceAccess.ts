import { canStartSessionWithVerifiedState } from "./services/sessionSafety";

export type GuidedExperienceBlockReason = "consent" | "account" | null;
export type ExperienceStartBlockReason = "stop-pending" | "consent" | "account" | null;

export interface GuidedExperienceAccess {
  consentActive: boolean;
  supabaseConfigured: boolean;
  authenticated: boolean;
  remoteStateVerified: boolean;
}

/** UI access gate only; the server-side session and consent RPCs remain authoritative. */
/** Guided games require explicit consent and, when configured, verified account state. */
export function getGuidedExperienceBlockReason(access: GuidedExperienceAccess): GuidedExperienceBlockReason {
  if (!access.consentActive) return "consent";
  if (!canStartSessionWithVerifiedState(
    access.supabaseConfigured,
    access.authenticated,
    access.remoteStateVerified,
  )) return "account";
  return null;
}

/** A queued server STOP takes priority over otherwise valid consent and account state. */
export function getExperienceStartBlockReason(state: {
  stopPending: boolean;
  consentActive: boolean;
  canStartExperience: boolean;
}): ExperienceStartBlockReason {
  if (state.stopPending) return "stop-pending";
  if (!state.consentActive) return "consent";
  if (!state.canStartExperience) return "account";
  return null;
}


export type ExperienceEmergencyRunStatus = "active" | "paused" | "completed" | "stopped" | null;

export interface ExperienceEmergencyDockState {
  /** Keep STOP available while the server is still creating a run. */
  startPending?: boolean;
  activeRunId: string | null;
  activeScenePresent: boolean;
  runStatus: ExperienceEmergencyRunStatus;
  recoverableRunId: string | null;
  recoverableRunStatus: ExperienceEmergencyRunStatus;
}

/** Keep direct STOP controls visible for active and recoverable Experience Engine runs. */
export function shouldShowExperienceEmergencyDock(state: ExperienceEmergencyDockState): boolean {
  const activeSceneNeedsStop = Boolean(
    state.activeRunId
      && state.activeScenePresent
      && (state.runStatus === "active" || state.runStatus === "paused"),
  );
  const recoverableRunNeedsStop = Boolean(
    state.recoverableRunId
      && (state.recoverableRunStatus === "active" || state.recoverableRunStatus === "paused"),
  );
  return Boolean(state.startPending) || activeSceneNeedsStop || recoverableRunNeedsStop;
}


export interface RecoverableExperienceStopState {
  consentActive: boolean;
  stopPending: boolean;
  recoverableRunId: string | null;
  recoverableRunStatus: ExperienceEmergencyRunStatus;
}

/** A recoverable run cannot remain active after its consent has been withdrawn. */
export function shouldAutoStopRecoverableExperienceRun(state: RecoverableExperienceStopState): boolean {
  return !state.consentActive
    && !state.stopPending
    && Boolean(state.recoverableRunId)
    && (state.recoverableRunStatus === "active" || state.recoverableRunStatus === "paused");
}
