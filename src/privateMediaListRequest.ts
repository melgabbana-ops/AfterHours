export interface PrivateMediaListRequestGuard {
  begin(): number;
  invalidate(): boolean;
  finish(request: number): boolean;
  isCurrent(request: number): boolean;
}

/** Prevent an older private-file listing from replacing a newer vault snapshot. */
export function createPrivateMediaListRequestGuard(): PrivateMediaListRequestGuard {
  let generation = 0;
  let pendingRequest: number | null = null;

  return {
    begin(): number {
      generation += 1;
      pendingRequest = generation;
      return generation;
    },
    invalidate(): boolean {
      const hadPendingRequest = pendingRequest !== null;
      generation += 1;
      pendingRequest = null;
      return hadPendingRequest;
    },
    finish(request: number): boolean {
      if (request !== generation || pendingRequest !== request) return false;
      pendingRequest = null;
      return true;
    },
    isCurrent(request: number): boolean {
      return request === generation;
    },
  };
}
