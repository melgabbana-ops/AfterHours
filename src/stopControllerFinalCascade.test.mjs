import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const main = readFileSync(new URL("./main.tsx", import.meta.url), "utf8");
const finalLayout = readFileSync(new URL("./layout-finish.css", import.meta.url), "utf8");

describe("emergency session controls in the final cascade", () => {
  it("loads shared layout after visual polish", () => {
    const polish = main.indexOf('import"./visual-polish.css";');
    const layout = main.indexOf('import"./layout-finish.css";');
    expect(polish).toBeGreaterThan(-1);
    expect(layout).toBeGreaterThan(polish);
  });

  it("keeps STOP and PAUSE above navigation with usable touch targets", () => {
    expect(finalLayout).toContain(".app .stop-controller {");
    expect(finalLayout).toContain("z-index: 8 !important;");
    expect(finalLayout).toContain("min-height: 48px !important;");
    expect(finalLayout).toContain("min-width: 76px !important;");
    expect(finalLayout).toContain("touch-action: manipulation;");
  });

  it("preserves compact controller placement on narrow phones", () => {
    expect(finalLayout).toContain("@media (max-width: 390px)");
    expect(finalLayout).toContain("left: 10px !important;");
    expect(finalLayout).toContain("right: 10px !important;");
    expect(finalLayout).toContain("padding-inline: 9px !important;");
  });
});
