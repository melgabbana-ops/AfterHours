import cinematicCss from "./cinematic-experience.css?raw";
import { describe, expect, it } from "vitest";

describe("Director's Room mobile editor ergonomics", () => {
  it("keeps scene-step textareas at 16px on phone widths to prevent iOS Safari auto-zoom", () => {
    expect(cinematicCss).toMatch(/@media\\s*\\(\\s*max-width\\s*:\\s*767px\\s*\\)[\\s\\S]*?\\.cw-scene-step-input\\s+textarea\\s*\\{[^}]*font-size\\s*:\\s*16px\\s*;/);
  });
});
