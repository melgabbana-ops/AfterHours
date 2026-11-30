import { describe, expect, it } from "vitest";
import { createPrivateMediaUrlRequestGuard } from "./privateMediaUrlRequest";

describe("private media signed URL request guard", () => {
  it("only allows the newest open request to publish its URL", () => {
    const guard = createPrivateMediaUrlRequestGuard();
    const first = guard.begin();
    const second = guard.begin();

    expect(guard.isCurrent(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
  });

  it("invalidates a pending request when the current link is cleared", () => {
    const guard = createPrivateMediaUrlRequestGuard();
    const pending = guard.begin();

    guard.invalidate();

    expect(guard.isCurrent(pending)).toBe(false);
  });

  it("does not revive an invalidated request after a later open begins", () => {
    const guard = createPrivateMediaUrlRequestGuard();
    const stale = guard.begin();
    guard.invalidate();
    const current = guard.begin();

    expect(guard.isCurrent(stale)).toBe(false);
    expect(guard.isCurrent(current)).toBe(true);
  });
});
