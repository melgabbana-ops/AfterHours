import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const css = [
  "src/approved-cinematic.css",
  "src/reference-home.css",
  "src/reference-pages.css",
  "src/layout-finish.css",
].map((path) => readFileSync(resolve(root, path), "utf8")).join("\n");
const serviceWorker = readFileSync(resolve(root, "public/sw.js"), "utf8");
const insightsSource = readFileSync(resolve(root, "src/Insights.tsx"), "utf8");
const mainSource = readFileSync(resolve(root, "src/main.tsx"), "utf8");
const teaserSource = readFileSync(resolve(root, "src/Teaser.tsx"), "utf8");
const onboardingSource = readFileSync(resolve(root, "src/Onboarding.tsx"), "utf8");
const promptLibrarySource = readFileSync(resolve(root, "src/PromptLibrary.tsx"), "utf8");
const promptTranslationsSource = readFileSync(resolve(root, "src/promptTranslations.ts"), "utf8");
const characterStudioSource = readFileSync(resolve(root, "src/CharacterStudio.tsx"), "utf8");

const mappings = [
  { selector: ".game-select-screen:before", asset: "reference-experience.svg" },
  { selector: ".ah-session-screen:before", asset: "reference-experience.svg" },
  { selector: ".experience-choice:nth-child(3)", asset: "reference-horoscope.svg" },
  { selector: ".experience-choice:nth-child(4)", asset: "reference-profile.svg" },
  { selector: ".aftercare-screen:before", asset: "reference-aftercare.svg" },
  { selector: ".completion-screen:before", asset: "reference-completion.svg" },
  { selector: ".ah-profile-screen:before", asset: "reference-profile.svg" },
  { selector: ".consent-screen:before", asset: "reference-consent.svg" },
  { selector: ".insights:before", asset: "reference-tarot.svg" },
  { selector: '.insights[data-tab="astro"]:before', asset: "ah-horoscope-photo.svg" },
  { selector: ".radio-room:before", asset: "reference-radio.svg" },
  { selector: ".aftercare-card{", asset: "reference-aftercare.svg" },
  { selector: ".completion-card", asset: "reference-completion.svg" },
  { selector: ".insights .tarot-card", asset: "reference-tarot.svg" },
  { selector: ".insights .astro-card", asset: "ah-horoscope-photo.svg" },
  { selector: ".radio-hero,.radio-player,.radio-note{", asset: "reference-radio.svg" },
];

const precachedAssets = [
  "reference-home.svg",
  "reference-consent.svg",
  "reference-experience.svg",
  "reference-aftercare.svg",
  "reference-completion.svg",
  "reference-tarot.svg",
  "reference-horoscope.svg",
  "reference-radio.svg",
  "reference-profile.svg",
];

function ruleFor(selector) {
  const index = css.lastIndexOf(selector);
  if (index < 0) return "";
  const start = css.lastIndexOf("}", index) + 1;
  const end = css.indexOf("}", index);
  return css.slice(start, end + 1);
}

describe("AFTER HOURS screen-specific artwork", () => {
  it.each(mappings)("maps $selector to $asset", ({ selector, asset }) => {
    expect(ruleFor(selector)).toContain(`/AfterHours/visuals/${asset}`);
  });

  it("uses the approved Home portrait with a bundled artwork fallback", () => {
    expect(mainSource).toContain('className="hero home-hero"');
    expect(css).toContain('url("/AfterHours/visuals/reference-home.svg")');
    expect(css).not.toContain("https://");
    expect(teaserSource).toContain("visuals/reference-home.svg");
    expect(onboardingSource).toContain("visuals/reference-home.svg");
  });

  it("keeps Game Selection artwork matched to the Horoscope and Oracle choices", () => {
    const horoscope = ruleFor(".experience-choice:nth-child(3)");
    const oracle = ruleFor(".experience-choice:nth-child(4)");
    expect(horoscope).toContain("/AfterHours/visuals/reference-horoscope.svg");
    expect(horoscope).not.toContain("reference-profile.svg");
    expect(oracle).toContain("/AfterHours/visuals/reference-profile.svg");
    expect(oracle).not.toContain("reference-radio.svg");
  });

  it("keeps Home introduction and navigation labels readable", () => {
    expect(css).toContain(".ah-reference-home .home-intro");
    expect(css).toContain(".ah-reference-home .home-shortcuts .tile span");
    expect(css).toContain("font-size: 14px !important;");
  });

  it("keeps Aftercare guidance and choices readable", () => {
    expect(css).toContain(".aftercare-screen .aftercare-options button span");
    expect(css).toContain(".aftercare-screen .aftercare-note");
    expect(css).toContain("font-size: 13px !important;");
  });

  it("shows a truthful Experience Engine status before a session starts", () => {
    expect(mainSource).toContain('state.session.status==="paused"?t("SESSIE GEPAUZEERD","SESSION PAUSED")');
    expect(mainSource).toContain('t("KLAAR OM TE STARTEN","READY TO START")');
    expect(mainSource).not.toContain('SESSIE GESTOPT / PAUZE');
  });


  it("keeps Profile screen metadata, rank ladder, history and edit controls readable", () => {
    expect(css).toContain(".app .ah-profile-screen .profile > p");
    expect(css).toContain("font-size: 12px !important;");
    expect(css).toContain(".app .ah-profile-screen .rank-ladder > div > span");
    expect(css).toContain("min-height: 38px !important;");
    expect(css).toContain(".app .ah-profile-screen .history-row small");
    expect(css).toContain(".app .ah-profile-screen .name-editor button");
    expect(css).toContain(".app .ah-profile-screen .name-editor input");
    expect(css).toContain("min-height: 44px !important;");
    expect(css).toContain("min-height: 44px !important;");
  });

  it("keeps Game Selection descriptions readable", () => {
    expect(css).toContain(".game-select-screen .experience-choice > small");
    expect(css).toContain("font-size: 13px !important;");
    expect(css).toContain(".game-select-screen .experience-choice .choice-action");
  });

  it("keeps consent instructions and safety text readable on mobile", () => {
    expect(css).toContain(".consent-screen .consent-check {");
    expect(css).toContain("font-size: 13px;");
    expect(css).toContain(".consent-screen .consent-safety-note {");
    expect(css).toContain("font-size: 12px;");
  });

  it("keeps Experience Engine pause and emergency stop controls easy to reach", () => {
    expect(css).toContain(".ah-session-screen .actions button:first-child");
    expect(css).toContain("min-height: 54px !important;");
    expect(css).toContain(".ah-session-screen .actions button.stop");
    expect(css).toContain("min-height: 56px !important;");
    expect(css).toContain(".ah-session-screen .actions button:focus-visible");
    expect(mainSource).toContain('className="stop" onClick={()=>stop()}');
  });

  it("switches the Insights backdrop with the selected tab", () => {
    expect(insightsSource).toContain('className="insights" data-tab={tab}');
  });

  it("ships every screen artwork asset with the service worker shell", () => {
    expect(serviceWorker).toContain('const CACHE_NAME = "after-hours-v25";');
    for (const asset of precachedAssets) {
      expect(serviceWorker).toContain(`asset("visuals/${asset}")`);
    }
  });

  it("keeps every dedicated screen artwork on a 4K canvas", () => {
    for (const asset of precachedAssets) {
      const svg = readFileSync(resolve(root, "public/visuals", asset), "utf8");
      expect(svg).toMatch(/<svg[^>]*width="3840"[^>]*height="2160"[^>]*viewBox="0 0 3840 2160"/);
    }
  });

  it("makes Kink Test answers visibly selected and usable on narrow phones", () => {
    const kinkTestCss = readFileSync(resolve(root, "src/kink-personality-test.css"), "utf8");
    expect(kinkTestCss).toContain(".kpt-choice:has(input:checked)");
    expect(kinkTestCss).toContain("border-color: #dfbd83;");
    expect(kinkTestCss).toContain("@media (max-width: 380px)");
    expect(kinkTestCss).toContain("min-height: 84px;");
    expect(kinkTestCss).toContain(".kpt-choice:has(input:focus-visible)");
  });

  it("offers a broad set of clearly BDSM-themed character identities", () => {
    for (const persona of [
      'id: "dominant", nl: "De Dominant", en: "The Dominant"',
      'id: "submissive", nl: "De Submissive", en: "The Submissive"',
      'id: "brat_tamer", nl: "De Brat Tamer", en: "The Brat Tamer"',
      'id: "rigger", nl: "De Rigger", en: "The Rigger"',
      'id: "rope_bunny", nl: "De Rope Bunny", en: "The Rope Bunny"',
      'id: "sadist", nl: "De Sadist", en: "The Sadist"',
      'id: "masochist", nl: "De Masochist", en: "The Masochist"',
      'id: "pet_handler", nl: "De Pet Handler", en: "The Pet Handler"',
    ]) {
      expect(characterStudioSource).toContain(persona);
    }
  });


  it("includes a translated fetish and kink discovery deck", () => {
    const ids = Array.from({ length: 24 }, (_, index) => `f${String(index + 1).padStart(2, "0")}`);
    expect(promptLibrarySource).toContain('"Fetisj & Kink ontdekking"');
    expect(promptLibrarySource).toContain('"Fetish & Kink discovery"');
    expect(promptLibrarySource).toContain('"Fetisj & Kink ontdekking": "Fetish & Kink discovery"');
    for (const id of ids) {
      expect(promptLibrarySource).toContain(`id:"${id}",kind:"Fetisj & Kink ontdekking"`);
      expect(promptTranslationsSource).toContain(`${id}:{title:`);
    }
  });

  it("provides English copy for every guided experience", () => {
    for (const id of ["protocol", "command", "service", "trust", "camera-director", "ai-dom", "boss-mode", "brat-playbook", "velvet-protocol", "sensory-atelier"]) {
      expect(promptLibrarySource).toMatch(new RegExp(`(?:\\\"${id}\\\"|${id}): \\{ description:`));
    }
  });

  it("offers complete translated fetish-themed guided experiences", () => {
    for (const id of ["brat-playbook", "velvet-protocol", "sensory-atelier"]) {
      expect(promptLibrarySource).toContain(`id:"${id}"`);
      expect(promptLibrarySource).toContain(`"${id}": { description:`);
    }
    expect(promptLibrarySource).toContain("The Brat's Playbook");
    expect(promptLibrarySource).toContain("The Velvet Protocol");
    expect(promptLibrarySource).toContain("The Sensory Atelier");
    expect(promptLibrarySource).toContain("TEN WAYS INTO AFTER HOURS");
  });

  it("keeps The Deck, missions and cinematic modules centered with compact spacing", () => {
    expect(css).toContain(".app .prompt-library .prompt-hero");
    expect(css).toContain(".app .prompt-library .prompt-filters");
    expect(css).toContain(".app .prompt-library > .prompt-card");
    expect(css).toContain(".app .missions-screen");
    expect(css).toContain(".app .cw-section-heading");
    expect(css).toContain("justify-content: center;");
    expect(css).toContain("padding-top: 18px;");
  });

});
