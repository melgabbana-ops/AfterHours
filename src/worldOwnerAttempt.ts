export type WorldOwnerAttempt = {
  ownerId: string;
  generation: number;
};

/** A delayed private-world response may only update the account and view that started it. */
export function isWorldOwnerAttemptCurrent(
  attempt: WorldOwnerAttempt,
  currentOwnerId: string | null,
  currentGeneration: number,
): boolean {
  return attempt.ownerId.length > 0
    && attempt.ownerId === currentOwnerId
    && attempt.generation === currentGeneration;
}

export type WorldOwnerAttemptContext = {
  ownerId: string | null;
  generation: number;
};

/**
 * Run owner-scoped destructive operations in order and stop after an account
 * or view-generation change. An operation already in flight cannot be cancelled;
 * server-side authorization remains the final boundary.
 */
export async function runWorldOwnerDeletionSequence(
  attempt: WorldOwnerAttempt,
  getCurrentContext: () => WorldOwnerAttemptContext,
  operations: ReadonlyArray<() => Promise<unknown>>,
): Promise<boolean> {
  const isCurrent = () => {
    const context = getCurrentContext();
    return isWorldOwnerAttemptCurrent(attempt, context.ownerId, context.generation);
  };

  if (!isCurrent()) return false;
  for (const operation of operations) {
    if (!isCurrent()) return false;
    await operation();
    if (!isCurrent()) return false;
  }
  return true;
}

