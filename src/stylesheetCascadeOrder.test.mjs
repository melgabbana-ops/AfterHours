import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const mainSource = readFileSync(new URL("./main.tsx", import.meta.url), "utf8");
const layoutSource = readFileSync(new URL("./layout-finish.css", import.meta.url), "utf8");
const polishSource = readFileSync(new URL("./visual-polish.css", import.meta.url), "utf8");

const stylesheetImports = [...mainSource.matchAll(/^import\s+["'](.+\.css)["'];?$/gm)]
  .map((match) => match[1]);

describe("shared stylesheet cascade contract", () => {
  it("loads the shared containment layer after the legacy and screen-specific styles", () => {
    expect(stylesheetImports.at(-2)).toBe("./layout-finish.css");
    expect(stylesheetImports.at(-1)).toBe("./visual-polish.css");
  });

  it("keeps the final layer focused on shared visual tokens and keyboard focus", () => {
    expect(polishSource).toContain("--ah-gold:");
    expect(polishSource).toContain("--ah-ivory:");
    expect(polishSource).toContain(":focus-visible");
  });

  it("retains the shared layout safety baseline", () => {
    expect(layoutSource).toContain("min-width: 0;");
    expect(layoutSource).toContain("env(safe-area-inset-left");
    expect(layoutSource).toContain("prefers-reduced-motion: reduce");
  });
});
