import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const home = readFileSync(new URL("./reference-home.css", import.meta.url), "utf8");
const artwork = readFileSync(new URL("../public/visuals/reference-home.svg", import.meta.url), "utf8");

describe("AFTER HOURS mobile home hero", () => {
  it("keeps the approved offline hero artwork but removes the portrait silhouette", () => {
    expect(home).toContain('--ah-cinematic-background:url("/AfterHours/visuals/reference-home.svg")');
    expect(artwork).toContain("abstract architectural home artwork");
    for (const silhouette of ["M1160 2160", "M1470 1040", "M1540 930", "M1590 1080"]) {
      expect(artwork).not.toContain(silhouette);
    }
  });

  it("keeps the profile name, progress card and start action in a clear mobile stack", () => {
    expect(home).toContain(".ah-reference-home .hero.home-hero h2,");
    expect(home).toContain(".ah-reference-home .hero.home-hero .home-level,");
    expect(home).toContain(".ah-reference-home .hero.home-hero .home-start{");
    expect(home).toContain("min-height:560px!important;padding:100px 20px 34px!important");
  });

  it("retains a full-width, touch-friendly primary action on mobile", () => {
    expect(home).toContain(".ah-reference-home .hero.home-hero .home-start{width:100%!important;max-width:none!important;min-height:54px!important}");
  });
});