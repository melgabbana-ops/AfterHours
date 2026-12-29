import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const main = readFileSync(new URL("./main.tsx", import.meta.url), "utf8");
const layout = readFileSync(new URL("./layout-finish.css", import.meta.url), "utf8");

describe("final shared layout cascade", () => {
  it("loads shared layout after visual polish", () => {
    const polish = main.indexOf('import"./visual-polish.css";');
    const shared = main.indexOf('import"./layout-finish.css";');
    expect(polish).toBeGreaterThan(-1);
    expect(shared).toBeGreaterThan(polish);
  });

  it("keeps emergency controls comfortably tappable in the final layer", () => {
    expect(layout).toContain(".app .stop-controller button");
    expect(layout).toMatch(/min-height:\s*48px/i);
    expect(layout).toMatch(/min-width:\s*76px/i);
  });


  it("restores the tablet content width after the shared phone-first width rule", () => {
    const tabletWidth = layout.lastIndexOf("max-width: 1120px !important");
    const sharedPhoneWidth = layout.lastIndexOf("max-width: 900px");
    expect(tabletWidth).toBeGreaterThan(sharedPhoneWidth);
  });

  it("restores the wider landscape iPad content width in the final cascade", () => {
    const tabletWidth = layout.lastIndexOf("max-width: 1120px !important");
    const landscapeWidth = layout.lastIndexOf("max-width: 1240px !important");
    expect(landscapeWidth).toBeGreaterThan(tabletWidth);
    expect(layout.slice(landscapeWidth - 180)).toMatch(/@media \\(min-width: 1024px\\) and \\(orientation: landscape\\)/);
  });
});