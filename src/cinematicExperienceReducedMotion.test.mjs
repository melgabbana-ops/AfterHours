import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const experienceStyles = readFileSync(
  new URL("./cinematic-experience.css", import.meta.url),
  "utf8",
);

describe("Cinematic Experience reduced motion", () => {
  it("disables entrance animations and transitions for all animated content sections", () => {
    const mediaStart = experienceStyles.lastIndexOf(
      "@media (prefers-reduced-motion: reduce)",
    );
    const reducedMotionBlock = mediaStart < 0 ? "" : experienceStyles.slice(mediaStart);

    expect(reducedMotionBlock).toContain(".cw-hero");
    expect(reducedMotionBlock).toContain(".cw-experience");
    expect(reducedMotionBlock).toContain(".cw-panel");
    expect(reducedMotionBlock).toContain(".cw-section");
    expect(reducedMotionBlock).toMatch(/animation:\s*none\s*!important/);
    expect(reducedMotionBlock).toMatch(/transition:\s*none\s*!important/);
    expect(reducedMotionBlock).toMatch(/transform:\s*none\s*!important/);
    expect(reducedMotionBlock).toMatch(/filter:\s*none\s*!important/);
  });
});
