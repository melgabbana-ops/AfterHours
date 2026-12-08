import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("Director's Room mobile editor ergonomics", () => {
  it("keeps scene-step textareas at 16px on phone widths to prevent iOS Safari auto-zoom", async () => {
    const css = await readFile(new URL("./cinematic-experience.css", import.meta.url), "utf8");
    expect(css).toMatch(/@media\s*\(\s*max-width\s*:\s*767px\s*\)[\s\S]*?\.cw-scene-step-input\s+textarea\s*\{[^}]*font-size\s*:\s*16px\s*;/);
  });
});
