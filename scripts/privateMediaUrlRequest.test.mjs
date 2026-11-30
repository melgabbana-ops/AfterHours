import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("private media vault request integration", () => {
  it("releases busy state only when the active signed URL request is cleared or finished", () => {
    const source = readFileSync(new URL("../src/MediaVault.tsx", import.meta.url), "utf8");
    const openStart = source.indexOf("const openItem = async");
    const openEnd = source.indexOf("const removeItem", openStart);
    const openItem = source.slice(openStart, openEnd);

    expect(openStart).toBeGreaterThanOrEqual(0);
    expect(openEnd).toBeGreaterThan(openStart);
    expect(source).toContain("const hadPendingRequest = signedUrlRequestRef.current?.invalidate() ?? false;");
    expect(source).toContain("if (hadPendingRequest) setBusy(false);");
    expect(openItem).toContain("signedUrlRequestRef.current?.finish(request)");
    expect(openItem).not.toContain("if(mountedRef.current)setBusy(false)");
  });
});
