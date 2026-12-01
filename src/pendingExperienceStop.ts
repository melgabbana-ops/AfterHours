export type PendingExperienceStop = {
  runId: string;
  ownerId: string;
  queuedAt: string;
};

export type PendingExperienceStopStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const STORAGE_KEY = "afterhours.pending-experience-stops.v1";
const MAX_PENDING_STOPS = 20;

// Keep an in-memory marker when browser storage is unavailable or full. This
// protects the current app lifetime, but callers still receive false so they
// never mistake a volatile marker for a durable retry across page reloads.
const volatileStops = new Map<string, PendingExperienceStop>();

function stopKey(runId: string, ownerId: string): string {
  return ownerId + "\u0000" + runId;
}

type PendingExperienceStopRead = {
  items: PendingExperienceStop[];
  reliable: boolean;
};

function readAll(storage: PendingExperienceStopStorage): PendingExperienceStopRead {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    // Only a missing key means an empty queue. An empty string is malformed
    // stored data and must not be overwritten as if it were a clean queue.
    if (raw === null) return { items: [], reliable: true };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { items: [], reliable: false };
    let malformedEntry = false;
    const normalized = parsed.flatMap((item): PendingExperienceStop[] => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        malformedEntry = true;
        return [];
      }
      const candidate = item as Partial<PendingExperienceStop>;
      if (typeof candidate.runId !== "string"
        || typeof candidate.ownerId !== "string"
        || typeof candidate.queuedAt !== "string") {
        malformedEntry = true;
        return [];
      }
      const runId = candidate.runId.trim();
      const ownerId = candidate.ownerId.trim();
      const queuedAt = candidate.queuedAt.trim();
      if (!runId || !ownerId || !queuedAt) {
        malformedEntry = true;
        return [];
      }
      return [{ runId, ownerId, queuedAt }];
    });
    const unique = new Map<string, PendingExperienceStop>();
    for (const item of normalized) unique.set(stopKey(item.runId, item.ownerId), item);
    // Keep valid markers readable, but never rewrite or clear a queue when
    // even one record is malformed: the discarded record may be a STOP for
    // an account we cannot safely identify.
    return { items: [...unique.values()], reliable: !malformedEntry };
  } catch {
    // An unreadable queue is not an empty queue. Callers must not overwrite it
    // because it may still contain another account's pending STOP marker.
    return { items: [], reliable: false };
  }
}

/** Read durable and current-lifetime STOP markers for one account only. */
export type PendingExperienceStopSources = {
  durable: PendingExperienceStop[];
  volatile: PendingExperienceStop[];
};

/** Read durable and current-lifetime markers separately so multiple stores can be reconciled safely. */
export function getPendingExperienceStopSources(
  storage: PendingExperienceStopStorage,
  ownerId: string,
): PendingExperienceStopSources {
  const normalizedOwnerId = ownerId.trim();
  if (!normalizedOwnerId) return { durable: [], volatile: [] };
  const durable = readAll(storage).items.filter((item) => item.ownerId === normalizedOwnerId);
  // A recovered durable marker supersedes the same in-memory fallback, just
  // as it did before durable and volatile sources were exposed separately.
  for (const item of durable) volatileStops.delete(stopKey(item.runId, item.ownerId));
  return {
    durable,
    volatile: [...volatileStops.values()].filter((item) => item.ownerId === normalizedOwnerId),
  };
}

/** Read durable and current-lifetime STOP markers for one account only. */
export function getPendingExperienceStops(
  storage: PendingExperienceStopStorage,
  ownerId: string,
): PendingExperienceStop[] {
  const sources = getPendingExperienceStopSources(storage, ownerId);
  return mergePendingExperienceStopSources([sources.durable, sources.volatile]);
}

/** Merge storage views in priority order; an earlier durable source wins duplicate markers. */
export function mergePendingExperienceStopSources(
  sources: readonly (readonly PendingExperienceStop[])[]
): PendingExperienceStop[] {
  const unique = new Map<string, PendingExperienceStop>();
  for (const source of sources) {
    for (const item of source) {
      const key = stopKey(item.runId, item.ownerId);
      if (!unique.has(key)) unique.set(key, item);
    }
  }
  return [...unique.values()];
}

/** Persist a STOP retry without storing scene content, consent text, or interaction history. */
export function enqueuePendingExperienceStop(
  storage: PendingExperienceStopStorage,
  runId: string,
  ownerId: string,
  queuedAt = new Date().toISOString(),
): boolean {
  const normalizedRunId = runId.trim();
  const normalizedOwnerId = ownerId.trim();
  const normalizedQueuedAt = queuedAt.trim();
  if (!normalizedRunId || !normalizedOwnerId || !normalizedQueuedAt) return false;
  const key = stopKey(normalizedRunId, normalizedOwnerId);
  const pending = { runId: normalizedRunId, ownerId: normalizedOwnerId, queuedAt: normalizedQueuedAt };
  const read = readAll(storage);
  if (!read.reliable) {
    // Preserve the existing durable queue. A volatile copy is safer than
    // replacing records we could not read, including other owners' STOPs.
    volatileStops.set(key, pending);
    return false;
  }
  const current = read.items;
  if (current.some((item) => item.runId === normalizedRunId && item.ownerId === normalizedOwnerId)) {
    // A durable copy already guarantees recovery after reload; discard any
    // stale in-memory copy so it cannot shadow the persisted timestamp.
    volatileStops.delete(key);
    return true;
  }
  if (current.length >= MAX_PENDING_STOPS) {
    volatileStops.set(key, pending);
    return false;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify([...current, pending]));
    volatileStops.delete(key);
    return true;
  } catch {
    volatileStops.set(key, pending);
    return false;
  }
}

/** Remove only the matching owner's retry marker after the server STOP is verified. */
export function removePendingExperienceStop(
  storage: PendingExperienceStopStorage,
  runId: string,
  ownerId: string,
): boolean {
  const normalizedRunId = runId.trim();
  const normalizedOwnerId = ownerId.trim();
  if (!normalizedRunId || !normalizedOwnerId) return false;
  const key = stopKey(normalizedRunId, normalizedOwnerId);
  const volatileMarker = volatileStops.get(key);
  const read = readAll(storage);
  if (!read.reliable) {
    // Do not report cleanup as complete while an unreadable durable copy may
    // still exist. Keep the volatile marker available for a later retry.
    return false;
  }
  const current = read.items;
  const next = current.filter((item) => item.runId !== normalizedRunId || item.ownerId !== normalizedOwnerId);
  if (next.length !== current.length) {
    try {
      if (next.length) storage.setItem(STORAGE_KEY, JSON.stringify(next));
      else storage.removeItem(STORAGE_KEY);
    } catch {
      // Keep an in-memory marker if durable cleanup fails. A failed cleanup
      // must never make a pending STOP look cleared in the current app session.
      volatileStops.set(key, volatileMarker ?? current.find((item) => item.runId === normalizedRunId && item.ownerId === normalizedOwnerId)!);
      return false;
    }
  }
  volatileStops.delete(key);
  return true;
}
