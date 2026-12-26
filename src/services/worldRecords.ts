import { supabase, supabaseConfigured } from "./supabase";

export type WorldModule = "director" | "vault" | "dominion" | "sensory" | "invitation" | "ritual" | "club";
export type WorldRecord<T = Record<string, unknown>> = {
  id: string;
  record_key: string;
  payload: T;
  created_at: string;
  updated_at: string;
};
export type ExperienceRunStatus = "ready" | "active" | "paused" | "completed" | "stopped";

const PRIVATE_PAGE_SIZE = 100;
type PrivatePage<T> = { data: T[] | null; error: { message: string } | null };
export type ExperienceRun = {
  id: string;
  user_id: string;
  scene_key: string;
  scene_snapshot: Record<string, unknown>;
  status: ExperienceRunStatus;
  current_step: number;
  total_steps: number;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  completed_at: string | null;
  interaction_log: Array<{ stepIndex: number; choice: string; at: string }>;
};

async function assertWorldAccount(expectedUserId: string) {
  if (!supabaseConfigured || !supabase) throw new Error("AFTER HOURS account storage is unavailable.");
  if (!expectedUserId) throw new Error("Sign in before saving private AFTER HOURS data.");
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw new Error(error.message);
  if (!user || user.id !== expectedUserId) throw new Error("The signed-in account changed. Reload AFTER HOURS before continuing.");
  return user;
}

async function loadAllPrivatePages<T>(
  expectedUserId: string,
  loadPage: (from: number, to: number) => PromiseLike<PrivatePage<T>>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += PRIVATE_PAGE_SIZE) {
    await assertWorldAccount(expectedUserId);
    const { data, error } = await loadPage(offset, offset + PRIVATE_PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PRIVATE_PAGE_SIZE) break;
  }
  await assertWorldAccount(expectedUserId);
  return rows;
}

export async function loadWorldRecords<T = Record<string, unknown>>(
  module: WorldModule,
  expectedUserId: string,
): Promise<WorldRecord<T>[]> {
  return loadAllPrivatePages<WorldRecord<T>>(expectedUserId, (from, to) =>
    supabase!
      .from("afterhours_world_records")
      .select("id,record_key,payload,created_at,updated_at")
      .eq("user_id", expectedUserId)
      .eq("module", module)
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to)
  );
}

export async function saveWorldRecord<T extends Record<string, unknown>>(
  module: WorldModule,
  recordKey: string,
  payload: T,
  expectedUserId: string,
): Promise<WorldRecord<T>> {
  await assertWorldAccount(expectedUserId);
  if (!recordKey.trim() || recordKey.length > 120) throw new Error("Invalid AFTER HOURS record key.");
  const { data, error } = await supabase!
    .from("afterhours_world_records")
    .upsert({
      user_id: expectedUserId,
      module,
      record_key: recordKey,
      payload,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,module,record_key" })
    .select("id,record_key,payload,created_at,updated_at")
    .single();
  if (error) throw new Error(error.message);
  return data as WorldRecord<T>;
}

export async function deleteWorldRecord(
  module: WorldModule,
  recordKey: string,
  expectedUserId: string,
): Promise<void> {
  await assertWorldAccount(expectedUserId);
  const { data, error } = await supabase!
    .from("afterhours_world_records")
    .delete()
    .eq("user_id", expectedUserId)
    .eq("module", module)
    .eq("record_key", recordKey)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  // PostgREST can return no error when RLS filters a DELETE to zero rows.
  // Never report a privacy deletion as successful without a returned row.
  if (!data) throw new Error("Deletion could not be confirmed. Refresh and try again.");
}

export async function loadExperienceRuns(expectedUserId: string): Promise<ExperienceRun[]> {
  return loadAllPrivatePages<ExperienceRun>(expectedUserId, (from, to) =>
    supabase!
      .from("afterhours_experience_runs")
      .select("id,user_id,scene_key,scene_snapshot,status,current_step,total_steps,created_at,updated_at,started_at,completed_at,interaction_log")
      // RLS includes the owner and currently-consented participants.
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to)
  );
}

export async function loadExperienceRunStatus(
  runId: string,
  expectedUserId: string,
): Promise<{ id: string; status: ExperienceRunStatus } | null> {
  await assertWorldAccount(expectedUserId);
  const { data, error } = await supabase!
    .from("afterhours_experience_runs")
    .select("id,status")
    // The row-level policy permits the owner and a currently-consented participant.
    .eq("id", runId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  await assertWorldAccount(expectedUserId);
  return data as { id: string; status: ExperienceRunStatus } | null;
}

export async function hasActiveExperienceRuns(expectedUserId: string): Promise<boolean> {
  await assertWorldAccount(expectedUserId);
  const { data, error } = await supabase!
    .from("afterhours_experience_runs")
    .select("id")
    .eq("user_id", expectedUserId)
    .in("status", ["active", "paused"])
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function createExperienceRun(args: {
  sceneKey: string;
  sceneSnapshot: Record<string, unknown>;
  totalSteps: number;
  expectedUserId: string;
}): Promise<string> {
  const user = await assertWorldAccount(args.expectedUserId);
  if (!args.sceneKey.trim() || !Number.isInteger(args.totalSteps) || args.totalSteps < 1 || args.totalSteps > 40) {
    throw new Error("Invalid experience scene.");
  }
  const now = new Date().toISOString();

  // Stage the run as ready. It must not become active until its consent row
  // is persisted and the same account has been revalidated.
  const { data: run, error: runError } = await supabase!
    .from("afterhours_experience_runs")
    .insert({
      user_id: user.id,
      scene_key: args.sceneKey,
      scene_snapshot: args.sceneSnapshot,
      status: "ready",
      current_step: 0,
      total_steps: args.totalSteps,
      interaction_log: [],
      consent_version: "1.0",
      started_at: null,
      updated_at: now,
    })
    .select("id")
    .single();
  if (runError) throw new Error(runError.message);

  const removeUnstartedRun = async () => {
    // Cleanup is best-effort and only attempted while the original account
    // remains authenticated. A failed cleanup leaves a non-active ready row.
    await assertWorldAccount(args.expectedUserId);
    const { error: cleanupError } = await supabase!
      .from("afterhours_experience_runs")
      .delete()
      .eq("id", run.id)
      .eq("user_id", args.expectedUserId)
      .eq("status", "ready");
    if (cleanupError) throw new Error(cleanupError.message);
  };

  await assertWorldAccount(args.expectedUserId);
  const { data: consent, error: consentError } = await supabase!
    .from("afterhours_experience_run_consents")
    .insert({ run_id: run.id, user_id: user.id, consent_version: "1.0", consented_at: now })
    .select("id")
    .single();
  if (consentError || !consent) {
    try { await removeUnstartedRun(); } catch { /* Keep the original consent failure. */ }
    throw new Error("The consent record could not be saved. The scene was not started. " + (consentError?.message ?? "Consent was not confirmed."));
  }

  // A switched account must never activate or receive the staged run.
  await assertWorldAccount(args.expectedUserId);
  const { data: activated, error: activationError } = await supabase!
    .from("afterhours_experience_runs")
    .update({ status: "active", started_at: now, updated_at: now })
    .eq("id", run.id)
    .eq("user_id", args.expectedUserId)
    .eq("status", "ready")
    .select("id")
    .maybeSingle();
  if (activationError || !activated) {
    try {
      await assertWorldAccount(args.expectedUserId);
      await supabase!
        .from("afterhours_experience_run_consents")
        .update({ revoked_at: now })
        .eq("run_id", run.id)
        .eq("user_id", args.expectedUserId)
        .is("revoked_at", null);
      await removeUnstartedRun();
    } catch { /* Fail closed: the run was never activated. */ }
    throw new Error(activationError?.message ?? "The scene could not be activated. It remains unstarted.");
  }

  return run.id as string;
}

export async function updateExperienceRun(args: {
  runId: string;
  expectedUserId: string;
  status: Exclude<ExperienceRunStatus, "ready">;
  currentStep: number;
  completed?: boolean;
  interactionLog?: Array<{ stepIndex: number; choice: string; at: string }>;
}): Promise<void> {
  const allowedStatuses: readonly ExperienceRunStatus[] = ["active", "paused", "completed", "stopped"];
  if (!allowedStatuses.includes(args.status)) throw new Error("Invalid experience run status.");

  const isStop = args.status === "stopped";
  if (!isStop) {
    const isCompletion = args.status === "completed";
    const minimumStep = isCompletion ? 1 : 0;
    const maximumStep = isCompletion ? 40 : 39;
    if (!Number.isInteger(args.currentStep) || args.currentStep < minimumStep || args.currentStep > maximumStep) {
      throw new Error("Invalid experience step.");
    }
  }

  await assertWorldAccount(args.expectedUserId);
  const now = new Date().toISOString();
  let updateQuery = supabase!
    .from("afterhours_experience_runs")
    .update({
      status: args.status,
      // STOP must never be blocked by a stale or malformed local progress cursor.
      // Preserve the server's last known step instead of trusting the client.
      ...(!isStop ? { current_step: args.currentStep } : {}),
      updated_at: now,
      // STOP must preserve all server-known progress metadata. A stale client
      // must not attach a completion timestamp or replace the interaction log.
      ...(!isStop && args.status === "completed" && args.completed ? { completed_at: now } : {}),
      ...(!isStop && args.interactionLog ? { interaction_log: args.interactionLog } : {}),
    })
    .eq("id", args.runId)
    .eq("user_id", args.expectedUserId);

  // Enforce the persisted run's actual step count in the same conditional UPDATE.
  // Completion uses the terminal cursor (total_steps); ordinary progress stays below it.
  if (!isStop) {
    updateQuery = args.status === "completed"
      ? updateQuery.eq("total_steps", args.currentStep)
      : updateQuery.gt("total_steps", args.currentStep);
  }

  // Only an active run may advance, pause, or complete. STOP is allowed
  // from active or paused so it can still win after a check-in pause, but a
  // completed or already-stopped run can never be overwritten by a stale tab.
  if (args.status === "stopped") {
    updateQuery = updateQuery.in("status", ["active", "paused"]);
  } else {
    updateQuery = updateQuery.eq("status", "active");
  }
  const { data, error } = await updateQuery.select("id").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This experience run changed state or no longer belongs to the signed-in account.");
  if (args.status !== "active") {
    const { error: consentError } = await supabase!
      .from("afterhours_experience_run_consents")
      .update({ revoked_at: now })
      .eq("run_id", args.runId)
      .eq("user_id", args.expectedUserId)
      .is("revoked_at", null);
    if (consentError) throw new Error("The stop was saved, but consent revocation could not be confirmed: " + consentError.message);
  }
}

export class ExperienceRunResumeRollbackError extends Error {
  constructor() {
    super("Temporary consent revocation could not be confirmed after a failed resume.");
    this.name = "ExperienceRunResumeRollbackError";
  }
}

export async function resumeExperienceRun(args: {
  runId: string;
  expectedUserId: string;
  currentStep: number;
}): Promise<void> {
  // Experience steps are zero-based and scenes are capped at 40 steps.
  // Reject malformed indexes before renewing consent or making any database write.
  if (!Number.isInteger(args.currentStep) || args.currentStep < 0 || args.currentStep >= 40) {
    throw new Error("Invalid experience step.");
  }
  await assertWorldAccount(args.expectedUserId);

  // Preflight the persisted run length before temporarily renewing consent.
  // The final UPDATE repeats these predicates to protect against a concurrent state change.
  const { data: pausedRun, error: runError } = await supabase!
    .from("afterhours_experience_runs")
    .select("id,total_steps")
    .eq("id", args.runId)
    .eq("user_id", args.expectedUserId)
    .eq("status", "paused")
    .maybeSingle();
  if (runError) throw new Error(runError.message);
  if (!pausedRun) throw new Error("This experience run could not be resumed.");
  if (!Number.isInteger(pausedRun.total_steps) || args.currentStep >= pausedRun.total_steps) {
    throw new Error("Invalid experience step.");
  }

  const now = new Date().toISOString();
  const { data: consent, error: consentError } = await supabase!
    .from("afterhours_experience_run_consents")
    .update({ consented_at: now, revoked_at: null })
    .eq("run_id", args.runId)
    .eq("user_id", args.expectedUserId)
    .select("id")
    .maybeSingle();
  if (consentError) throw new Error(consentError.message);
  if (!consent) throw new Error("Fresh consent could not be confirmed. This scene remains paused.");

  // Consent renewal is an asynchronous write. Re-check the account after it
  // completes and before the paused run can be activated.
  await assertWorldAccount(args.expectedUserId);

  const { data, error } = await supabase!
    .from("afterhours_experience_runs")
    .update({ status: "active", current_step: args.currentStep, updated_at: now })
    .eq("id", args.runId)
    .eq("user_id", args.expectedUserId)
    // A fresh consent record must never revive a completed or stopped run.
    .eq("status", "paused")
    // Recheck the persisted length atomically in case the row changed after preflight.
    .gt("total_steps", args.currentStep)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    const { data: revokedConsent, error: revokeError } = await supabase!
      .from("afterhours_experience_run_consents")
      .update({ revoked_at: now })
      .eq("run_id", args.runId)
      .eq("user_id", args.expectedUserId)
      .is("revoked_at", null)
      .select("id")
      .maybeSingle();
    if (revokeError || !revokedConsent) {
      throw new ExperienceRunResumeRollbackError();
    }
    throw new Error(error?.message ?? "This experience run could not be resumed.");
  }
}

export class ExperienceRunDeletionBlockedError extends Error {
  constructor() {
    super("Experience run is not eligible for deletion.");
    this.name = "ExperienceRunDeletionBlockedError";
  }
}

export async function deleteExperienceRun(runId: string, expectedUserId: string): Promise<void> {
  await assertWorldAccount(expectedUserId);
  // Keep an active or paused experience available for an explicit STOP action.
  // Only drafts and terminal runs may be removed from the owner's history.
  const { data, error } = await supabase!
    .from("afterhours_experience_runs")
    .delete()
    .eq("id", runId)
    .eq("user_id", expectedUserId)
    .in("status", ["ready", "completed", "stopped"])
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ExperienceRunDeletionBlockedError();
}


export type ExperienceInvitation = {
  id: string;
  run_id: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  accepted_at: string | null;
  expires_at: string;
  created_at: string;
};

export async function loadExperienceInvitations(expectedUserId: string): Promise<ExperienceInvitation[]> {
  return loadAllPrivatePages<ExperienceInvitation>(expectedUserId, (from, to) =>
    supabase!
      .from("afterhours_experience_invitations")
      .select("id,run_id,status,accepted_at,expires_at,created_at")
      .eq("inviter_user_id", expectedUserId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to)
  );
}

export async function createExperienceInvitation(args: {
  runId: string;
  tokenHash: string;
  expectedUserId: string;
}): Promise<ExperienceInvitation> {
  await assertWorldAccount(args.expectedUserId);
  if (!/^[a-f0-9]{64}$/.test(args.tokenHash)) throw new Error("Invalid invitation token hash.");
  const { data, error } = await supabase!
    .from("afterhours_experience_invitations")
    .insert({
      run_id: args.runId,
      inviter_user_id: args.expectedUserId,
      token_hash: args.tokenHash,
      // Use PostgreSQL's now() + 7 days default so client clock skew or tampering
      // cannot shorten or extend the invitation lifetime.
    })
    .select("id,run_id,status,accepted_at,expires_at,created_at")
    .single();
  if (error) throw new Error(error.message);
  return data as ExperienceInvitation;
}

export async function revokeExperienceInvitation(invitationId: string, expectedUserId: string): Promise<void> {
  await assertWorldAccount(expectedUserId);
  const { data, error } = await supabase!
    .from("afterhours_experience_invitations")
    .update({ status: "revoked" })
    .eq("id", invitationId)
    .eq("inviter_user_id", expectedUserId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This invitation is no longer pending or does not belong to this account.");
}

export async function acceptExperienceInvitation(tokenHash: string, expectedUserId: string): Promise<{ invitation_id: string; run_id: string; status: string; accepted_at: string }> {
  await assertWorldAccount(expectedUserId);
  if (!/^[a-f0-9]{64}$/.test(tokenHash)) throw new Error("This invitation link is invalid.");
  const { data, error } = await supabase!.rpc("accept_afterhours_experience_invitation", { p_token_hash: tokenHash });
  if (error) throw new Error(error.message);
  return data as { invitation_id: string; run_id: string; status: string; accepted_at: string };
}


export async function withdrawExperienceConsent(runId: string, expectedUserId: string): Promise<void> {
  await assertWorldAccount(expectedUserId);
  const { error } = await supabase!.rpc("withdraw_afterhours_experience_consent", { p_run_id: runId });
  if (error) throw new Error(error.message);
}


export type ExperienceInvitationPreview = {
  run_id: string;
  title: string;
  description: string;
  steps: string[];
  expires_at: string;
};

export async function previewExperienceInvitation(tokenHash: string, expectedUserId: string): Promise<ExperienceInvitationPreview> {
  await assertWorldAccount(expectedUserId);
  if (!/^[a-f0-9]{64}$/.test(tokenHash)) throw new Error("This invitation link is invalid.");
  const { data, error } = await supabase!.rpc("preview_afterhours_experience_invitation", { p_token_hash: tokenHash });
  if (error) throw new Error(error.message);
  return data as ExperienceInvitationPreview;
}
