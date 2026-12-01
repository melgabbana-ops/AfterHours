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

function readAll(storage: PendingExperienceStopStorage): PendingExperienceStop[] {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized = parsed.flatMap((item): PendingExperienceStop[] => {
      if (!item || typeof item !== "object") return [];
      const candidate = item as Partial<PendingExperienceStop>;
      if (typeof candidate.runId !== "string"
        || typeof candidate.ownerId !== "string"
        || typeof candidate.queuedAt !== "string") return [];
      const runId = candidate.runId.trim();
      const ownerId = candidate.ownerId.trim();
      const queuedAt = candidate.queuedAt.trim();
      if (!runId || !ownerId || !queuedAt) return [];
      return [{ runId, ownerId, queuedAt }];
    });
    const unique = new Map<string, PendingExperienceStop>();
    for (const item of normalized) unique.set(stopKey(item.runId, item.ownerId), item);
    return [...unique.values()];
  } catch {
    return [];
  }
}

/** Read durable and current-lifetime STOP markers for one account only. */
export function getPendingExperienceStops(
  storage: PendingExperienceStopStorage,
  ownerId: string,
): PendingExperienceStop[] {
  const normalizedOwnerId = ownerId.trim();
  if (!normalizedOwnerId) return [];
  const unique = new Map<string, PendingExperienceStop>();
  for (const item of readAll(storage)) {
    if (item.ownerId === normalizedOwnerId) unique.set(stopKey(item.runId, item.ownerId), item);
  }
  for (const item of volatileStops.values()) {
    if (item.ownerId !== normalizedOwnerId) continue;
    const key = stopKey(item.runId, item.ownerId);
    if (unique.has(key)) {
      // Persistent storage is authoritative once the marker is recovered.
      // Remove the stale volatile copy so it cannot shadow the durable record.
      volatileStops.delete(key);
      continue;
    }
    unique.set(key, item);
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
  const current = readAll(storage);
  const key = stopKey(normalizedRunId, normalizedOwnerId);
  if (current.some((item) => item.runId === normalizedRunId && item.ownerId === normalizedOwnerId)) {
    // A durable copy already guarantees recovery after reload; discard any
    // stale in-memory copy so it cannot shadow the persisted timestamp.
    volatileStops.delete(key);
    return true;
  }
  const pending = { runId: normalizedRunId, ownerId: normalizedOwnerId, queuedAt: normalizedQueuedAt };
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
  const current = readAll(storage);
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
