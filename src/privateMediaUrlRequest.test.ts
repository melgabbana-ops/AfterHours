import { readFileSync } from "node:fs";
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

  it("only releases busy state when the newest signed URL request finishes", () => {
    const guard = createPrivateMediaUrlRequestGuard();
    const first = guard.begin();
    const second = guard.begin();

    expect(guard.finish(first)).toBe(false);
    expect(guard.finish(second)).toBe(true);
    expect(guard.invalidate()).toBe(false);
  });

  it("reports pending work when a signed URL request is invalidated", () => {
    const guard = createPrivateMediaUrlRequestGuard();
    const pending = guard.begin();

    expect(guard.invalidate()).toBe(true);
    expect(guard.finish(pending)).toBe(false);
    expect(guard.invalidate()).toBe(false);
  });

  it("releases the vault busy state when a pending link request is cleared", () => {
    const source = readFileSync(new URL("./MediaVault.tsx", import.meta.url), "utf8");
    const openStart = source.indexOf("const openItem = async");
    const openEnd = source.indexOf("const removeItem", openStart);
    const openItem = source.slice(openStart, openEnd);

    expect(source).toContain("const hadPendingRequest = signedUrlRequestRef.current?.invalidate() ?? false;");
    expect(source).toContain("if (hadPendingRequest) setBusy(false);");
    expect(openItem).toContain("signedUrlRequestRef.current?.finish(request)");
    expect(openItem).not.toContain("if(mountedRef.current)setBusy(false)");
  });
});