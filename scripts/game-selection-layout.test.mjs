import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("../src/layout-finish.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

describe("AFTER HOURS Game Selection layout", () => {
  it("gives all five destinations distinct bundled artwork", () => {
    const assets = [
      "ah-experience-photo.svg",
      "ah-tarot-photo.svg",
      "reference-horoscope.svg",
      "reference-profile.svg",
      "ah-profile-sigil.svg",
    ];
    for (const [index, asset] of assets.entries()) {
      expect(layout).toContain(`.app .game-select-screen .experience-choice:nth-child(${index + 1})`);
      expect(layout).toContain(asset);
    }
    expect(new Set(assets).size).toBe(5);
  });

  it("keeps all five experience destinations and their existing actions", () => {
    const start = main.indexOf('{screen==="gameSelect"');
    const end = main.indexOf('{screen==="couples"', start);
    const screen = main.slice(start, end);
    expect((screen.match(/className="experience-choice/g) ?? []).length).toBe(5);
    for (const action of ['setScreen(consent?"game":"consent")', 'setInsightsInitialTab("tarot")', 'setInsightsInitialTab("astro")', 'setInsightsInitialTab("oracle")', 'setScreen("couples")']) {
      expect(screen).toContain(action);
    }
  });

  it("keeps the cards readable and keyboard-visible on narrow phones", () => {
    expect(layout).toContain("@media (max-width: 560px)");
    expect(layout).toContain(".app .game-select-screen .game-select-grid");
    expect(layout).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(layout).toContain(".app .game-select-screen .experience-choice:focus-visible");
    expect(layout).toContain("outline: 3px solid #f3d49a");
  });

  it("respects reduced-motion preferences", () => {
    expect(layout).toContain("@media (hover: hover) and (prefers-reduced-motion: no-preference)");
  });
  it("keeps card typography in the specific editorial layer instead of duplicate low-specificity overrides", () => {
    for (const selector of [
      ".game-select-screen .experience-choice .eyebrow",
      ".game-select-screen .experience-choice > strong",
      ".game-select-screen .experience-choice > small",
      ".game-select-screen .experience-choice .choice-action",
    ]) {
      const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\      expect(layout.split(/\r?\n/).map((line) => line.trim())).not.toContain(selector);");
      expect(layout).not.toMatch(new RegExp(`^\\s*${escapedSelector}\\s*(?:,|\\{)`, "m"));
    }
    expect(layout).toContain(".app .game-select-grid .experience-choice > strong");
  });

});
