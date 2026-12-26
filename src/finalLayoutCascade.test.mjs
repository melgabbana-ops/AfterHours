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

  it("layers emergency STOP/PAUSE controls above fixed navigation", () => {
    const rules = [...layout.matchAll(/\.app\s+\.stop-controller\s*\{([^}]*)\}/g)];
    const zIndexDeclarations = rules.flatMap(([, body]) =>
      [...body.matchAll(/z-index:\s*(\d+)\s*!important/gi)].map((match) => match[1]),
    );
    expect(zIndexDeclarations.at(-1)).toBe("90");
  });

  it("keeps emergency controls comfortably tappable in the final layer", () => {
    expect(layout).toContain(".app .stop-controller button");
    expect(layout).toMatch(/min-height:\s*48px/i);
    expect(layout).toMatch(/min-width:\s*76px/i);
  });
});
