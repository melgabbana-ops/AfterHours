import { describe, expect, it } from "vitest";
import {
  enqueuePendingExperienceStop,
  getPendingExperienceStops,
  getPendingExperienceStopSources,
  mergePendingExperienceStopSources,
  removePendingExperienceStop,
  type PendingExperienceStopStorage,
} from "./pendingExperienceStop";

function createStorage(seed?: string): PendingExperienceStopStorage {
  let value = seed ?? null;
  return {
    getItem: () => value,
    setItem: (_key, next) => { value = next; },
    removeItem: () => { value = null; },
  };
}

describe("pending Experience Engine STOP queue", () => {
  it("stores only the run and owner identifiers and reads them for that owner", () => {
    const storage = createStorage();
    expect(enqueuePendingExperienceStop(storage, "run-a", "owner-a", "2026-11-28T00:00:00.000Z")).toBe(true);
    expect(getPendingExperienceStops(storage, "owner-a")).toEqual([{
      runId: "run-a",
      ownerId: "owner-a",
      queuedAt: "2026-11-28T00:00:00.000Z",
    }]);
    expect(getPendingExperienceStops(storage, "owner-b")).toEqual([]);
    removePendingExperienceStop(storage, "run-a", "owner-a");
  });

  it("deduplicates the same owner and run without merging different owners", () => {
    const storage = createStorage();
    expect(enqueuePendingExperienceStop(storage, "run-a", "owner-a", "first")).toBe(true);
    expect(enqueuePendingExperienceStop(storage, "run-a", "owner-a", "second")).toBe(true);
    expect(enqueuePendingExperienceStop(storage, "run-a", "owner-b", "third")).toBe(true);
    expect(getPendingExperienceStops(storage, "owner-a")).toHaveLength(1);
    expect(getPendingExperienceStops(storage, "owner-b")).toHaveLength(1);
    removePendingExperienceStop(storage, "run-a", "owner-a");
    removePendingExperienceStop(storage, "run-a", "owner-b");
  });

  it("prefers the first storage source for duplicate STOP markers while retaining later unique markers", () => {
    const localStorage = createStorage(JSON.stringify([
      { runId: "run-shared", ownerId: "owner-shared", queuedAt: "local-storage" },
    ]));
    const sessionStorage = createStorage(JSON.stringify([
      { runId: "run-shared", ownerId: "owner-shared", queuedAt: "session-storage" },
      { runId: "run-session-only", ownerId: "owner-shared", queuedAt: "session-only" },
    ]));

    expect(mergePendingExperienceStopSources([
      getPendingExperienceStops(localStorage, "owner-shared"),
      getPendingExperienceStops(sessionStorage, "owner-shared"),
    ])).toEqual([
      { runId: "run-shared", ownerId: "owner-shared", queuedAt: "local-storage" },
      { runId: "run-session-only", ownerId: "owner-shared", queuedAt: "session-only" },
    ]);
  });

  it("prefers recovered durable markers over volatile fallbacks across storage sources", () => {
    const unreadableStorage: PendingExperienceStopStorage = {
      getItem: () => { throw new Error("storage unavailable"); },
      setItem: () => { throw new Error("storage unavailable"); },
      removeItem: () => undefined,
    };
    expect(enqueuePendingExperienceStop(unreadableStorage, "run-cross-store", "owner-cross-store", "volatile")).toBe(false);

    const sessionStorage = createStorage(JSON.stringify([
      { runId: "run-cross-store", ownerId: "owner-cross-store", queuedAt: "session-durable" },
    ]));
    const localSources = getPendingExperienceStopSources(unreadableStorage, "owner-cross-store");
    const sessionSources = getPendingExperienceStopSources(sessionStorage, "owner-cross-store");

    expect(mergePendingExperienceStopSources([
      localSources.durable,
      sessionSources.durable,
      localSources.volatile,
      sessionSources.volatile,
    ])).toEqual([
      { runId: "run-cross-store", ownerId: "owner-cross-store", queuedAt: "session-durable" },
    ]);
  });

  it("removes only the exact owner/run pair", () => {
    const storage = createStorage();
    enqueuePendingExperienceStop(storage, "run-a", "owner-a", "first");
    enqueuePendingExperienceStop(storage, "run-a", "owner-b", "second");
    expect(removePendingExperienceStop(storage, "run-a", "owner-a")).toBe(true);
    expect(getPendingExperienceStops(storage, "owner-a")).toEqual([]);
    expect(getPendingExperienceStops(storage, "owner-b")).toHaveLength(1);
    removePendingExperienceStop(storage, "run-a", "owner-b");
  });

  it("trims and deduplicates valid recovered STOP markers before matching account and run IDs", () => {
    const storage = createStorage(JSON.stringify([
      { runId: " run-a ", ownerId: " owner-a ", queuedAt: " now " },
      { runId: "run-a", ownerId: "owner-a", queuedAt: "later" },
    ]));
    expect(getPendingExperienceStops(storage, "owner-a")).toEqual([{
      runId: "run-a",
      ownerId: "owner-a",
      queuedAt: "later",
    }]);
    expect(enqueuePendingExperienceStop(storage, " run-a ", " owner-a ", " now ")).toBe(true);
    removePendingExperienceStop(storage, "run-a", "owner-a");
  });

  it("normalizes owner and run IDs when reading and removing STOP markers", () => {
    const storage = createStorage();
    expect(enqueuePendingExperienceStop(storage, "run-a", "owner-a", "now")).toBe(true);
    expect(getPendingExperienceStops(storage, " owner-a ")).toHaveLength(1);
    expect(removePendingExperienceStop(storage, " run-a ", " owner-a ")).toBe(true);
    expect(getPendingExperienceStops(storage, "owner-a")).toEqual([]);
    expect(removePendingExperienceStop(storage, "   ", "owner-a")).toBe(false);
  });

  it("does not treat an empty stored value as a clean empty queue", () => {
    let stored: string | null = "";
    const storage: PendingExperienceStopStorage = {
      getItem: () => stored,
      setItem: (_key, next) => { stored = next; },
      removeItem: () => { stored = null; },
    };

    expect(getPendingExperienceStops(storage, "owner-empty-storage")).toEqual([]);
    expect(enqueuePendingExperienceStop(storage, "run-empty-storage", "owner-empty-storage", "volatile")).toBe(false);
    expect(stored).toBe("");
    expect(getPendingExperienceStops(storage, "owner-empty-storage")).toEqual([{
      runId: "run-empty-storage",
      ownerId: "owner-empty-storage",
      queuedAt: "volatile",
    }]);
  });

  it("preserves a partially malformed queue and refuses cleanup until it can be read reliably", () => {
    const seed = JSON.stringify([
      { runId: "run-existing-partial", ownerId: "owner-existing-partial", queuedAt: "durable" },
      { runId: "run-unknown-partial", ownerId: "owner-unknown-partial", queuedAt: 123 },
    ]);
    let stored: string | null = seed;
    const storage: PendingExperienceStopStorage = {
      getItem: () => stored,
      setItem: (_key, next) => { stored = next; },
      removeItem: () => { stored = null; },
    };

    expect(getPendingExperienceStops(storage, "owner-existing-partial")).toEqual([{
      runId: "run-existing-partial",
      ownerId: "owner-existing-partial",
      queuedAt: "durable",
    }]);
    expect(enqueuePendingExperienceStop(storage, "run-new-partial", "owner-new-partial", "volatile")).toBe(false);
    expect(stored).toBe(seed);
    expect(removePendingExperienceStop(storage, "run-existing-partial", "owner-existing-partial")).toBe(false);
    expect(stored).toBe(seed);
    expect(getPendingExperienceStops(storage, "owner-new-partial")).toEqual([{
      runId: "run-new-partial",
      ownerId: "owner-new-partial",
      queuedAt: "volatile",
    }]);

    // Clear only the test's volatile marker using a separate, readable queue.
    expect(removePendingExperienceStop(createStorage(), "run-new-partial", "owner-new-partial")).toBe(true);
  });

  it("does not overwrite the queue when stored data is malformed", () => {
    const storage = createStorage("{not-json");
    expect(getPendingExperienceStops(storage, "owner-a")).toEqual([]);
    expect(enqueuePendingExperienceStop(storage, "run-a", "owner-a", "now")).toBe(false);
    expect(getPendingExperienceStops(storage, "owner-a")).toEqual([{
      runId: "run-a",
      ownerId: "owner-a",
      queuedAt: "now",
    }]);
    expect(removePendingExperienceStop(createStorage(), "run-a", "owner-a")).toBe(true);
  });

  it("does not overwrite other owners' markers when storage cannot be read", () => {
    const existing = JSON.stringify([
      { runId: "run-existing", ownerId: "owner-existing", queuedAt: "durable" },
    ]);
    let stored = existing;
    const unreadableStorage: PendingExperienceStopStorage = {
      getItem: () => { throw new Error("storage unavailable"); },
      setItem: (_key, next) => { stored = next; },
      removeItem: () => { stored = ""; },
    };

    expect(enqueuePendingExperienceStop(unreadableStorage, "run-new", "owner-new", "volatile")).toBe(false);
    expect(stored).toBe(existing);
    expect(getPendingExperienceStops(createStorage(stored), "owner-existing")).toEqual([{
      runId: "run-existing",
      ownerId: "owner-existing",
      queuedAt: "durable",
    }]);
    expect(getPendingExperienceStops(createStorage(stored), "owner-new")).toEqual([{
      runId: "run-new",
      ownerId: "owner-new",
      queuedAt: "volatile",
    }]);
    expect(removePendingExperienceStop(createStorage(stored), "run-new", "owner-new")).toBe(true);
  });

  it("keeps a volatile marker when storage cannot be read during removal", () => {
    const blockedStorage: PendingExperienceStopStorage = {
      getItem: () => null,
      setItem: () => { throw new Error("storage unavailable"); },
      removeItem: () => undefined,
    };
    expect(enqueuePendingExperienceStop(blockedStorage, "run-read-remove", "owner-read-remove", "volatile")).toBe(false);

    const unreadableStorage: PendingExperienceStopStorage = {
      getItem: () => { throw new Error("storage unavailable"); },
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    expect(removePendingExperienceStop(unreadableStorage, "run-read-remove", "owner-read-remove")).toBe(false);
    expect(getPendingExperienceStops(createStorage(), "owner-read-remove")).toEqual([{
      runId: "run-read-remove",
      ownerId: "owner-read-remove",
      queuedAt: "volatile",
    }]);
    expect(removePendingExperienceStop(createStorage(), "run-read-remove", "owner-read-remove")).toBe(true);
  });

  it("keeps older durable markers and exposes overflow as a volatile safety marker", () => {
    const storage = createStorage();
    expect(enqueuePendingExperienceStop(storage, "", "owner-a")).toBe(false);
    expect(enqueuePendingExperienceStop(storage, "run-a", "")).toBe(false);
    for (let index = 0; index < 20; index += 1) {
      expect(enqueuePendingExperienceStop(storage, "run-" + index, "owner-a", "now")).toBe(true);
    }
    expect(enqueuePendingExperienceStop(storage, "run-overflow", "owner-a", "later")).toBe(false);
    expect(getPendingExperienceStops(storage, "owner-a")).toHaveLength(21);
    expect(removePendingExperienceStop(storage, "run-overflow", "owner-a")).toBe(true);
    expect(getPendingExperienceStops(storage, "owner-a")).toHaveLength(20);
    for (let index = 0; index < 20; index += 1) {
      removePendingExperienceStop(storage, "run-" + index, "owner-a");
    }
  });

  it("retains a STOP marker when durable removal fails", () => {
    const seed = JSON.stringify([{ runId: "run-remove", ownerId: "owner-remove", queuedAt: "now" }]);
    const blockedStorage: PendingExperienceStopStorage = {
      getItem: () => seed,
      setItem: () => { throw new Error("storage unavailable"); },
      removeItem: () => { throw new Error("storage unavailable"); },
    };
    expect(removePendingExperienceStop(blockedStorage, "run-remove", "owner-remove")).toBe(false);
    expect(getPendingExperienceStops(blockedStorage, "owner-remove")).toEqual([{
      runId: "run-remove",
      ownerId: "owner-remove",
      queuedAt: "now",
    }]);
    const recoveredStorage = createStorage(seed);
    expect(removePendingExperienceStop(recoveredStorage, "run-remove", "owner-remove")).toBe(true);
    expect(getPendingExperienceStops(recoveredStorage, "owner-remove")).toEqual([]);
  });

  it("drops a stale volatile copy when a durable STOP marker is recovered", () => {
    const blockedStorage: PendingExperienceStopStorage = {
      getItem: () => null,
      setItem: () => { throw new Error("storage unavailable"); },
      removeItem: () => undefined,
    };
    expect(enqueuePendingExperienceStop(blockedStorage, "run-recovered", "owner-recovered", "volatile")).toBe(false);

    const durableStorage = createStorage(JSON.stringify([
      { runId: "run-recovered", ownerId: "owner-recovered", queuedAt: "durable" },
    ]));
    expect(enqueuePendingExperienceStop(durableStorage, "run-recovered", "owner-recovered", "new")).toBe(true);
    expect(getPendingExperienceStops(durableStorage, "owner-recovered")).toEqual([{
      runId: "run-recovered",
      ownerId: "owner-recovered",
      queuedAt: "durable",
    }]);
    expect(removePendingExperienceStop(durableStorage, "run-recovered", "owner-recovered")).toBe(true);
  });

  it("prefers a recovered durable marker when reconciling during a read", () => {
    const blockedStorage: PendingExperienceStopStorage = {
      getItem: () => null,
      setItem: () => { throw new Error("storage unavailable"); },
      removeItem: () => undefined,
    };
    expect(enqueuePendingExperienceStop(blockedStorage, "run-read-recovered", "owner-read-recovered", "volatile")).toBe(false);

    const durableStorage = createStorage(JSON.stringify([
      { runId: "run-read-recovered", ownerId: "owner-read-recovered", queuedAt: "durable" },
    ]));
    expect(getPendingExperienceStops(durableStorage, "owner-read-recovered")).toEqual([{
      runId: "run-read-recovered",
      ownerId: "owner-read-recovered",
      queuedAt: "durable",
    }]);
    expect(getPendingExperienceStops(createStorage(), "owner-read-recovered")).toEqual([]);
  });

  it("keeps a volatile marker visible to the same app after persistent storage fails", () => {
    const blockedStorage: PendingExperienceStopStorage = {
      getItem: () => null,
      setItem: () => { throw new Error("storage unavailable"); },
      removeItem: () => undefined,
    };
    const anotherStorage = createStorage();
    expect(enqueuePendingExperienceStop(blockedStorage, "run-volatile", "owner-volatile", "now")).toBe(false);
    expect(getPendingExperienceStops(blockedStorage, "owner-volatile")).toEqual([{
      runId: "run-volatile",
      ownerId: "owner-volatile",
      queuedAt: "now",
    }]);
    expect(getPendingExperienceStops(anotherStorage, "owner-volatile")).toHaveLength(1);
    expect(removePendingExperienceStop(anotherStorage, "run-volatile", "owner-volatile")).toBe(true);
    expect(getPendingExperienceStops(blockedStorage, "owner-volatile")).toEqual([]);
  });
});
