export interface PrivateMediaUrlRequestGuard {
  begin(): number;
  invalidate(): void;
  isCurrent(request: number): boolean;
}

/** Prevent an older signed-URL request from replacing or reporting over a newer one. */
export function createPrivateMediaUrlRequestGuard(): PrivateMediaUrlRequestGuard {
  let generation = 0;

  return {
    begin(): number {
      generation += 1;
      return generation;
    },
    invalidate(): void {
      generation += 1;
    },
    isCurrent(request: number): boolean {
      return request === generation;
    },
  };
}
