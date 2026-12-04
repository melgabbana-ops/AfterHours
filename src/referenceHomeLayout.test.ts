import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const home = readFileSync(new URL("./reference-home.css", import.meta.url), "utf8");

describe("AFTER HOURS mobile home hero", () => {
  it("uses abstract architectural artwork instead of the overlapping portrait silhouette", () => {
    expect(home).toContain('--ah-cinematic-background:url("/AfterHours/visuals/ah-cinematic-hero.svg")');
    expect(home).not.toContain('--ah-cinematic-background:url("/AfterHours/visuals/reference-home.svg")');
  });

  it("keeps the profile name, progress card and start action above the bottom navigation", () => {
    expect(home).toContain(".ah-reference-home .hero.home-hero h2,");
    expect(home).toContain(".ah-reference-home .hero.home-hero .home-level,");
    expect(home).toContain(".ah-reference-home .hero.home-hero .home-start{");
    expect(home).toContain("min-height:560px!important;padding:100px 20px 34px!important");
  });

  it("retains a full-width, touch-friendly primary action on mobile", () => {
    expect(home).toContain(".ah-reference-home .hero.home-hero .home-start{width:100%!important;max-width:none!important;min-height:54px!important}");
  });
});
