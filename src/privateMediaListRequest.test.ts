import { describe, expect, it } from "vitest";
import mediaVaultSource from "./MediaVault.tsx?raw";
import { createPrivateMediaListRequestGuard } from "./privateMediaListRequest";

describe("private media list request guard", () => {
  it("only allows the newest listing request to publish its result", () => {
    const guard = createPrivateMediaListRequestGuard();
    const first = guard.begin();
    const second = guard.begin();

    expect(guard.isCurrent(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
  });

  it("does not let an older request release the newer request's loading state", () => {
    const guard = createPrivateMediaListRequestGuard();
    const first = guard.begin();
    const second = guard.begin();

    expect(guard.finish(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
    expect(guard.finish(second)).toBe(true);
  });

  it("invalidates a pending listing when the vault is backgrounded", () => {
    const guard = createPrivateMediaListRequestGuard();
    const pending = guard.begin();

    expect(guard.invalidate()).toBe(true);
    expect(guard.isCurrent(pending)).toBe(false);
    expect(guard.finish(pending)).toBe(false);
  });

  it("does not revive an old listing after a later refresh begins", () => {
    const guard = createPrivateMediaListRequestGuard();
    const stale = guard.begin();
    guard.invalidate();
    const current = guard.begin();

    expect(guard.isCurrent(stale)).toBe(false);
    expect(guard.isCurrent(current)).toBe(true);
    expect(guard.finish(stale)).toBe(false);
    expect(guard.finish(current)).toBe(true);
  });

  it("integrates the guard with refresh, background lock and unmount cleanup", () => {
    expect(mediaVaultSource).toContain("mediaListRequestRef.current!.begin()");
    expect(mediaVaultSource).toContain("mediaListRequestRef.current?.isCurrent(request)");
    expect(mediaVaultSource).toContain("mediaListRequestRef.current?.finish(request)");
    expect(mediaVaultSource).toContain("mediaListRequestRef.current?.invalidate()");
    expect(mediaVaultSource).toContain("if (isLatestRequest && mountedRef.current) setLoading(false);");
  });
});
