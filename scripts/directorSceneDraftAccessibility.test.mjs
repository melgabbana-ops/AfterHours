import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const world = readFileSync(new URL("../src/CinematicWorld.tsx", import.meta.url), "utf8");

describe("Director's Room scene step count accessibility", () => {
  it("announces step-count changes politely to assistive technology", () => {
    const countElement = world.match(/<small id="director-scene-step-count"([^>]*)>/);
    expect(countElement).not.toBeNull();
    expect(countElement?.[1]).toContain('aria-live="polite"');
    expect(countElement?.[1]).toContain('aria-atomic="true"');
    expect(world).toContain('aria-describedby="director-scene-step-count"');
  });
});
