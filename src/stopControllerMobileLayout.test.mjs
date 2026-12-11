import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./visual-polish.css", import.meta.url), "utf8");
const entry = readFileSync(new URL("./main.tsx", import.meta.url), "utf8");

describe("floating emergency controls final cascade", () => {
  it("loads the final polish stylesheet after legacy styles", () => {
    expect(entry.indexOf('import"./visual-polish.css"')).toBeGreaterThan(entry.indexOf('import"./layout-finish.css"'));
  });
  it("keeps STOP and PAUSE above navigation with at least 48px touch targets", () => {
    expect(css).toContain(".app .stop-controller{z-index:8!important}");
    expect(css).toContain(".app .stop-controller button{min-height:48px!important;min-width:76px!important;touch-action:manipulation}");
  });
  it("preserves the full-width compact controller on narrow phones", () => {
    expect(css).toContain("@media(max-width:390px){.app .stop-controller{left:10px!important;right:10px!important;max-width:none!important}");
    expect(css).toContain(".app .stop-controller button{min-height:48px!important;padding-inline:9px!important}");
  });
});
