import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const cssSource = readFileSync(new URL("./approved-cinematic.css", import.meta.url), "utf8");
const finalLayoutCss = readFileSync(new URL("./layout-finish.css", import.meta.url), "utf8");
const mainSource = readFileSync(new URL("./main.tsx", import.meta.url), "utf8");

describe("mobile home hero hierarchy", () => {
  it("keeps the portrait in a top-aligned visual zone on phones", () => {
    expect(cssSource).toContain("min-height:min(700px,calc(100svh - 150px))!important");
    expect(cssSource).toContain("background-size:100% auto,100% auto!important");
    expect(cssSource).toContain("background-position:center top,center top!important");
  });
  it("loads the shared layout last and keeps the mobile hero in that final layer", () => {
    expect(mainSource.indexOf('import"./visual-polish.css";')).toBeLessThan(mainSource.indexOf('import"./layout-finish.css";'));
    expect(finalLayoutCss).toContain(".ah-reference-home .hero.home-hero");
    expect(finalLayoutCss).toContain("background-position: center top, center top !important");
    expect(finalLayoutCss).toContain(".ah-reference-home .hero.home-hero .home-intro");
    expect(finalLayoutCss).toContain("min-height: 58px !important");
  });
  it("keeps the wordmark independent and profile copy legible below the portrait", () => {
    expect(cssSource).toContain("position:absolute!important;top:20px!important;left:50%!important");
    expect(cssSource).toContain(".app .hero.home-hero .home-intro");
    expect(cssSource).toContain(".app .hero.home-hero .home-start{width:100%!important");
  });
});


describe("mobile home shortcut grid", () => {
  it("uses a balanced two-column grid for the four primary shortcuts on phones", () => {
    expect(cssSource).toContain("@media(max-width:600px){");
    expect(cssSource).toContain(".app .home-shortcuts{grid-template-columns:repeat(2,minmax(0,1fr))!important}");
  });
});
