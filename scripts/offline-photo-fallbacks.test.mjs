import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/reference-pages.css"), "utf8");
const main = readFileSync(resolve(process.cwd(), "src/main.tsx"), "utf8");

const photoFallbacks = [
  [".ah-reference-home .hero.home-hero", "reference-home.svg"],
  [".consent-screen:before,.consent-screen .consent-visual", "reference-consent.svg"],
  [".aftercare-screen:before,.aftercare-card", "reference-aftercare.svg"],
  [".completion-screen:before,.completion-card", "reference-completion.svg"],
  [".ah-profile-screen:before,.ah-profile-screen .profile", "reference-profile.svg"],
  [".radio-room:before,.radio-hero,.radio-player,.radio-note", "reference-radio.svg"],
  [".insights:before,.insights .insights-hero,.insights .tarot-card", "reference-tarot.svg"],
  [".game-select-screen:before,.ah-session-screen:before,.experience-choice", "reference-experience.svg"],
];

function lastRule(selector) {
  const start = css.lastIndexOf(selector);
  if (start < 0) return "";
  const end = css.indexOf("}", start);
  return css.slice(start, end + 1);
}

describe("offline-safe editorial photography", () => {
  it.each(photoFallbacks)("uses bundled local artwork for %s", (selector, localAsset) => {
    const rule = lastRule(selector);
    expect(rule).toContain(`/AfterHours/visuals/${localAsset}`);
    expect(rule).not.toMatch(/https?:\\/\\//);
  });


  it("uses bundled horoscope artwork without a temporary external image dependency", () => {
    const rule = lastRule('.insights[data-tab="astro"]:before,.insights .astro-card');
    expect(rule).toContain("/AfterHours/visuals/ah-horoscope-photo.svg");
    expect(rule).not.toContain("gcdn.picsart.com");
  });

  it("falls back from the profile portrait to bundled artwork when the image host fails", () => {
    expect(main).toContain("event.currentTarget.onerror=null");
    expect(main).toContain("visuals/reference-profile.svg");
  });
});
