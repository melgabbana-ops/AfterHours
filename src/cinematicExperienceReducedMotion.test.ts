import { describe, expect, it } from "vitest";
import experienceStyles from "./cinematic-experience.css?raw";

describe("Cinematic Experience reduced motion", () => {
  it("disables entrance animations and transitions for all animated content sections", () => {
    const reducedMotionBlock = experienceStyles.match(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*?)\n\}/,
    )?.[1] ?? "";

    expect(reducedMotionBlock).toMatch(/\.cw-hero/);
    expect(reducedMotionBlock).toMatch(/\.cw-experience/);
    expect(reducedMotionBlock).toMatch(/\.cw-panel/);
    expect(reducedMotionBlock).toMatch(/\.cw-section/);
    expect(reducedMotionBlock).toMatch(/animation:\s*none\s*!important/);
    expect(reducedMotionBlock).toMatch(/transition:\s*none\s*!important/);
    expect(reducedMotionBlock).toMatch(/transform:\s*none\s*!important/);
    expect(reducedMotionBlock).toMatch(/filter:\s*none\s*!important/);
  });
});
