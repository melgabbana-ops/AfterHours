import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const cssSource = readFileSync(new URL("./approved-cinematic.css", import.meta.url), "utf8");
const referenceHomeCss = readFileSync(new URL("./reference-home.css", import.meta.url), "utf8");
const mainSource = readFileSync(new URL("./main.tsx", import.meta.url), "utf8");

describe("mobile home hero hierarchy", () => {
  it("keeps the portrait in a top-aligned visual zone on phones", () => {
    expect(cssSource).toContain("min-height:min(700px,calc(100svh - 150px))!important");
    expect(cssSource).toContain("background-size:100% auto,100% auto!important");
    expect(cssSource).toContain("background-position:center top,center top!important");
  });
  it("reapplies the mobile hero after the later reference-home stylesheet", () => {
    expect(mainSource.indexOf('import"./reference-home.css";')).toBeGreaterThan(mainSource.indexOf('import"./approved-cinematic.css";'));
    expect(referenceHomeCss).toContain("@media(max-width:600px)");
    expect(referenceHomeCss).toContain(".ah-reference-home .hero.home-hero{");
    expect(referenceHomeCss).toContain("background-position:center top,center top!important");
    expect(referenceHomeCss).toContain(".ah-reference-home .hero.home-hero .home-intro");
  });
  it("keeps the wordmark independent and profile copy legible below the portrait", () => {
    expect(cssSource).toContain("position:absolute!important;top:20px!important;left:50%!important");
    expect(cssSource).toContain(".app .hero.home-hero .home-intro");
    expect(cssSource).toContain(".app .hero.home-hero .home-start{width:100%!important");
  });
});
