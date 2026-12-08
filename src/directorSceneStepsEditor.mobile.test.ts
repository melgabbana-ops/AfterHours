// @ts-ignore Node built-ins are available in the Vitest runner; this project intentionally omits Node typings.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const cinematicCss = readFileSync(new URL("./cinematic-experience.css", import.meta.url), "utf8");

describe("Director's Room mobile editor ergonomics", () => {
  it("keeps scene-step textareas at 16px on phone widths to prevent iOS Safari auto-zoom", () => {
    expect(cinematicCss).toMatch(/@media\s*\(\s*max-width\s*:\s*767px\s*\)[\s\S]*?\.cw-scene-step-input\s+textarea\s*\{[^}]*font-size\s*:\s*16px\s*;/);
  });
});
