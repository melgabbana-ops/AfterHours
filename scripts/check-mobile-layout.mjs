import { access, readFile } from "node:fs/promises";

const [html, baseStyles, cinematicStyles, meditationStyles, rankStyles, worldAtmosphereStyles, worldExperienceStyles, referenceHomeStyles, referencePagesStyles, tabletStyles, coldOpenStyles, settingsStyles, mainSource, serviceWorker, onboarding, heroPoster, coldOpenSource, navigationSource] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("src/styles.css", "utf8"),
  readFile("src/approved-cinematic.css", "utf8"),
  readFile("src/AftercareMeditation.css", "utf8"),
  readFile("src/CharacterRankEvolution.css", "utf8"),
  readFile("src/cinematic-world.css", "utf8"),
  readFile("src/cinematic-experience.css", "utf8"),
  readFile("src/reference-home.css", "utf8"),
  readFile("src/reference-pages.css", "utf8"),
  readFile("src/tablet-layout.css", "utf8"),
  readFile("src/cold-open-intro.css", "utf8"),
  readFile("src/settings-screen.css", "utf8"),
  readFile("src/main.tsx", "utf8"),
  readFile("public/sw.js", "utf8"),
  readFile("src/Onboarding.tsx", "utf8"),
  readFile("public/visuals/reference-home.svg", "utf8"),
  readFile("src/ColdOpenIntro.tsx", "utf8"),
  readFile("src/navigation.ts", "utf8"),
]);
const visualPolishStyles = await readFile("src/visual-polish.css", "utf8");
const layoutFinishStyles = await readFile("src/layout-finish.css", "utf8");
const styles = baseStyles + "\n" + cinematicStyles + "\n" + meditationStyles + "\n" + rankStyles + "\n" + worldAtmosphereStyles + "\n" + worldExperienceStyles + "\n" + referenceHomeStyles + "\n" + referencePagesStyles + "\n" + tabletStyles + "\n" + coldOpenStyles + "\n" + settingsStyles + "\n" + visualPolishStyles + "\n" + layoutFinishStyles;
const screenTypes = await readFile("src/types.ts", "utf8");
const characterStudioSource = await readFile("src/CharacterStudio.tsx", "utf8");

const localVisualPaths = [...new Set([...styles.matchAll(/url\([^)]*\/visuals\/([^)]*)/g)]
  .map((match) => "public/visuals/" + match[1].replace(/["']/g, "").split(/[?#]/)[0]))];
const missingLocalVisuals = (await Promise.all(localVisualPaths.map(async (path) => {
  try { await access(path); return null; } catch { return path; }
}))).filter(Boolean);

const coldOpenActionCss = [...coldOpenStyles.matchAll(/\.cold-open-actions[^{}]*\{([^}]*)\}/g)].map((match) => match[1]).join("\n");
const homeShortcutsMarkup = mainSource.match(/<section className="grid home-shortcuts"[\s\S]*?<\/section>/)?.[0] ?? "";

const checks = [
  ["viewport-fit for modern mobile safe areas", /name=["']viewport["'][^>]*viewport-fit=cover/i.test(html)],
  ["responsive mobile breakpoint", /@media\s*\(\s*max-width\s*:\s*520px\s*\)/i.test(styles)],
  ["mobile form controls avoid automatic zoom", /@media\s*\(\s*max-width\s*:\s*767px\s*\)[\s\S]*?:where\(\s*input\s*,\s*select\s*,\s*textarea\s*\)\s*\{[^}]*font-size\s*:\s*max\(\s*16px\s*,\s*1em\s*\)\s*!important/i.test(styles)],
  ["safe-area top inset", /env\(\s*safe-area-inset-top/i.test(styles)],
  ["safe-area bottom inset", /env\(\s*safe-area-inset-bottom/i.test(styles)],
  ["44px minimum touch target", /button\s*\{[^}]*min-height\s*:\s*44px/i.test(styles)],
  ["Cinematic World tab controls keep a 44px mobile touch target", /\.cw-tabs button\s*\{[^}]*min-height\s*:\s*44px/i.test(worldExperienceStyles)],
  ["Cinematic World back control keeps a 44px square touch target", /\.cw-header button\s*\{[^}]*width\s*:\s*44px[^}]*height\s*:\s*44px/i.test(worldExperienceStyles)],
  ["private safeword reveal controls keep a 44px touch target", /\.safety-signal-visibility\s*\{[^}]*min-height\s*:\s*44px/i.test(baseStyles)],
  ["horizontal overflow protection", /(?:body|html,body,#root)\s*\{[^}]*overflow-x\s*:\s*(?:hidden|clip)/i.test(styles)],
  ["border-box sizing", /\*\s*\{\s*box-sizing\s*:\s*border-box/i.test(styles)],
  ["GitHub Pages-safe visual asset paths", !/url\(\s*["']?\/(?:visuals|assets)\//i.test(styles)],
  ["all referenced reference-screen visual assets exist", missingLocalVisuals.length === 0],
  ["profile portrait uses bundled local artwork", mainSource.includes("visuals/reference-profile.svg") && !mainSource.includes("gcdn.picsart.com/editing-temp")],
  ["Home hero uses only the bundled 4K local artwork", /--ah-cinematic-background:\s*url\(["']?\/AfterHours\/visuals\/reference-home\.svg["']?\)/i.test(referenceHomeStyles)],
  ["Home hero has no external image dependency", !/url\(\s*["']?https?:\/\//i.test(referenceHomeStyles)],
  ["all application stylesheets avoid remote image dependencies", !/url\(\s*["\']?https?:\/\/[^)"\']+\.(?:png|jpe?g|webp|gif|svg)(?:[?#][^)"\']*)?["\']?\s*\)/i.test(styles)],
  ["Home hero artwork is included in the offline app shell", serviceWorker.includes('asset("visuals/reference-home.svg")')],
  ["Home hero background layers have matching positions and sizes", referenceHomeStyles.includes("background-position:center 24%,center!important;") && referenceHomeStyles.includes("background-size:cover,cover!important;") && referenceHomeStyles.includes("background-repeat:no-repeat,no-repeat!important;")],
  ["onboarding trailer poster uses the configured Pages base path", onboarding.includes('poster={`${import.meta.env.BASE_URL}visuals/reference-home.svg`}')],
  ["onboarding trailer poster points to the committed 4K black-and-gold intro artwork", /<svg\b[^>]*\bwidth="3840"[^>]*\bheight="2160"/s.test(heroPoster)],
  ["aftercare meditation skip control keeps a 48px touch target", meditationStyles.includes(".aftercare-meditation-skip") && /aftercare-meditation-actions button\{[^}]*min-height:48px/.test(meditationStyles)],
  ["short-landscape layout breakpoint", /@media[^{}]*orientation\s*:\s*landscape[^{}]*max-height/i.test(styles)],
  ["tablet stylesheet is imported after the reference styles", mainSource.includes('import"./tablet-layout.css";')],
  ["tablet and iPad breakpoint starts at 700 CSS pixels", tabletStyles.includes("@media (min-width: 700px)")],
  ["large iPad landscape has a dedicated layout", tabletStyles.includes("@media (min-width: 1024px) and (orientation: landscape)")],
  ["tablet Home shortcuts expand to four columns", tabletStyles.includes("grid-template-columns: repeat(4, minmax(0, 1fr)) !important;")],
  ["tablet experience cards use a three-column layout", tabletStyles.includes("grid-template-columns: repeat(3, minmax(0, 1fr)) !important;")],
  ["tablet navigation controls keep 56px touch targets", tabletStyles.includes("min-height: 56px !important;")],
  ["tablet navigation respects iPad safe-area insets", tabletStyles.includes("env(safe-area-inset-bottom, 0px)") && tabletStyles.includes("env(safe-area-inset-left, 0px)")],
  ["tablet navigation maps right and left safe-area insets to the matching padding sides", /padding:\s*0\s+max\(18px,\s*env\(safe-area-inset-right,\s*0px\)\)\s+env\(safe-area-inset-bottom,\s*0px\)\s+max\(18px,\s*env\(safe-area-inset-left,\s*0px\)\)\s*!important/i.test(tabletStyles)],
  ["tablet camera preview hides the uncomposited source video", /\.media-live-source\s*\{\s*display:\s*none\s*!important/.test(tabletStyles)],
  ["tablet camera preview keeps the branded composite centered and bounded", tabletStyles.includes(".media-live-composite") && tabletStyles.includes("max-height: min(62dvh, 620px) !important;")],
  ["tablet camera overlay watermark stays anchored above the preview", tabletStyles.includes(".media-live-watermark") && tabletStyles.includes("pointer-events: none !important;")],
  ["cold-open intro has a dedicated phone layout", coldOpenStyles.includes("@media(max-width:760px)")],
  ["cold-open immediate safety controls remain outside animated content", coldOpenStyles.includes(".cold-open-actions .cold-open-stop") && !/\banimation\s*:/.test(coldOpenActionCss)],
  ["cold-open respects reduced-motion preferences", coldOpenStyles.includes("@media(prefers-reduced-motion:reduce)")],
  ["cold-open keyboard focus ring remains visible and high contrast", /\.cold-open-actions button:focus-visible\s*\{[^}]*outline\s*:\s*2px solid #f3e9d8[^}]*outline-offset\s*:\s*4px/i.test(coldOpenStyles)],
  ["cold-open action buttons keep a 50px minimum touch target", /\.cold-open-actions button\s*\{[^}]*min-height\s*:\s*50px/i.test(coldOpenStyles)],
  ["cold-open reduced motion disables entrance animation and transitions", coldOpenStyles.includes(".cold-open-copy{animation:none!important;filter:none!important;transform:none!important}") && coldOpenStyles.includes(".cold-open-screen *{scroll-behavior:auto!important;transition:none!important}")],
  ["settings screen collapses to one column on phones", settingsStyles.includes("@media(max-width:700px)") && settingsStyles.includes("grid-template-columns:1fr")],
  ["settings screen uses a two-column tablet and desktop grid", settingsStyles.includes("grid-template-columns:repeat(2,minmax(0,1fr))")],
  ["Home shortcut grid has one authoritative two-column rule in the final shared layer", (layoutFinishStyles.match(/\.ah-reference-home \.grid\.home-shortcuts\s*\{[^}]*grid-template-columns:\s*repeat\(2,/g) ?? []).length === 1],
  ["tablet Home shortcut grid restores four columns after the final mobile rule", /@media \(min-width: 700px\)\s*\{\s*\.ah-reference-home \.grid\.home-shortcuts\s*\{\s*grid-template-columns:\s*repeat\(4,/s.test(layoutFinishStyles)],
  ["Home shortcut grid matches its four-destination layout", (homeShortcutsMarkup.match(/<button className="tile"/g) ?? []).length === 4 && /onClick=\{\(\)=>setScreen\("profile"\)\}/.test(homeShortcutsMarkup)],
  ["final shared layout stylesheet is imported after legacy and tablet styles", mainSource.includes('import"./layout-finish.css";') && mainSource.indexOf('import"./layout-finish.css";') > mainSource.indexOf('import"./tablet-layout.css";')],
  ["final shared layout stylesheet is imported after visual polish and included in mobile cascade checks", mainSource.includes('import"./layout-finish.css";') && mainSource.indexOf('import"./layout-finish.css";') > mainSource.indexOf('import"./visual-polish.css";') && styles.includes(visualPolishStyles) && styles.includes(layoutFinishStyles)],
  ["STOP/PAUSE controls keep 48px height and 76px minimum width in the final shared layer", layoutFinishStyles.includes(".app .stop-controller button") && /min-height:\s*48px/i.test(layoutFinishStyles) && /min-width:\s*76px/i.test(layoutFinishStyles)],
  ["emergency STOP/PAUSE layer stays above the fixed bottom navigation", (() => {
    const stopRules = [...layoutFinishStyles.matchAll(/\.app\s+\.stop-controller\s*\{([^}]*)\}/g)]
      .map((match) => match[1])
      .filter((rule) => /z-index\s*:/i.test(rule));
    const navRules = [...baseStyles.matchAll(/nav\[aria-label=["']Hoofdnavigatie["']\]\s*\{([^}]*)\}/g)]
      .filter((match) => /z-index\s*:/i.test(match[1]));
    const stopZ = Number(stopRules.at(-1)?.match(/z-index:\s*(\d+)/i)?.[1] ?? 0);
    const navZ = Number(navRules.at(-1)?.[1].match(/z-index:\s*(\d+)/i)?.[1] ?? 0);
    return stopZ > navZ && navZ > 0;
  })()],
  ["shared layout prevents horizontal viewport drift without creating a scroll container", /\.app\s*\{[^}]*overflow-x:\s*clip/i.test(layoutFinishStyles) && /\.app\s*\{[^}]*min-width:\s*0/i.test(layoutFinishStyles)],
  ["BDSM persona selector wraps its labels on every viewport", /className="character-segment wrap"\s+role="group"\s+aria-label=\{t\("BDSM-profielnaam",\s*"BDSM profile name"\)\}/.test(characterStudioSource)],
  ["Character Studio persona controls keep 44px touch targets and wrap long labels", layoutFinishStyles.includes(".character-studio .character-segment.wrap button") && /min-height:\s*44px/i.test(layoutFinishStyles) && /overflow-wrap:\s*anywhere/i.test(layoutFinishStyles)],
  ["Character Studio narrow-phone override preserves the 44px touch target", /@media\s*\(max-width:\s*520px\)[\s\S]*?\.app \.character-segment\.wrap button\s*\{[^}]*min-height:\s*44px\s*;/i.test(layoutFinishStyles)],
  ["Character Studio compact-phone override preserves the 44px touch target through 560px", /@media\s*\(max-width:\s*560px\)[\s\S]*?\.app \.character-segment\.wrap button\s*\{[^}]*min-height:\s*44px\s*;/i.test(layoutFinishStyles)],
  ["Character Studio consent-independent appearance toggles remain easy to tap", layoutFinishStyles.includes(".character-studio .character-mask-toggle") && /min-height:\s*48px/i.test(layoutFinishStyles)],
  ["Character Studio stacks its portrait and identity copy at 360px and below", layoutFinishStyles.includes("@media (max-width: 360px)") && layoutFinishStyles.includes(".character-studio .character-preview {\n    grid-template-columns: minmax(0, 1fr) !important;")],
  ["Character Studio portrait frame stays centered and bounded on narrow phones", layoutFinishStyles.includes(".character-studio .character-preview .character-art-frame") && layoutFinishStyles.includes("width: min(100%, 220px);") && layoutFinishStyles.includes("margin-inline: auto;")],
  ["Character Studio identity caption remains centered and wraps long persona labels", layoutFinishStyles.includes(".character-studio .character-preview-caption {\n    padding: 8px 4px 2px;\n    text-align: center;") && layoutFinishStyles.includes(".character-studio .character-preview-caption small") && layoutFinishStyles.includes("overflow-wrap: anywhere;")],
  ["shared layout lets primary route content shrink within narrow screens", /\.app\s*>\s*main:not\(\.ah-reference-home\)\s*\{[^}]*min-width:\s*0/i.test(layoutFinishStyles)],
  ["shared layout wraps long user-facing labels and copy", /overflow-wrap:\s*anywhere/i.test(layoutFinishStyles)],
  ["shared layout preserves visible keyboard focus", /:focus-visible\s*\{[^}]*outline:\s*2px solid/i.test(layoutFinishStyles)],
  ["shared layout honors reduced motion", layoutFinishStyles.includes("@media (prefers-reduced-motion: reduce)")],
  ["every declared app screen has a render branch", (() => {
    const declared = screenTypes.match(/export type Screen\s*=\s*([^;]+);/)?.[1] ?? "";
    const names = [...declared.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
    return names.length > 0 && names.every((name) => mainSource.includes(`screen==="${name}"`));
  })()],
  ["every rendered app screen is declared in the Screen type", (() => {
    const declared = screenTypes.match(/export type Screen\s*=\s*([^;]+);/)?.[1] ?? "";
    const names = new Set([...declared.matchAll(/"([^"]+)"/g)].map((match) => match[1]));
    const rendered = [...new Set([...mainSource.matchAll(/screen\s*===\s*"([^"]+)"/g)].map((match) => match[1]))];
    return rendered.length > 0 && rendered.every((name) => names.has(name));
  })()],


  ["cold-open keeps the age declaration and PAUSE/STOP actions", coldOpenSource.includes("ageConfirmed") && coldOpenSource.includes("cold-open-pause") && coldOpenSource.includes("cold-open-stop")],
  ["cold-open artwork and logo are included in the offline app shell", coldOpenSource.includes("visuals/ah-cinematic-hero.svg") && coldOpenSource.includes("after-hours-brand-logo-transparent.svg") && serviceWorker.includes('asset("visuals/ah-cinematic-hero.svg")') && serviceWorker.includes('asset("after-hours-brand-logo-transparent.svg")')],
  ["direct safety and STOP links bypass the cold-open", navigationSource.includes('params.has("stop")') && navigationSource.includes('params.get("screen") === "safety"')],
  ["settings is a reachable app screen", mainSource.includes('screen==="settings"')],
  ["privacy mode masks private details without masking safety controls", referencePagesStyles.includes(".app.privacy-mode .profile h2") && referencePagesStyles.includes(".app.privacy-mode .cw-decrypted p") && !referencePagesStyles.includes(".app.privacy-mode .stop-controller")],
  ["tablet media frame choices use three comfortable columns", tabletStyles.includes(".media-frame-picker > div") && tabletStyles.includes("grid-template-columns: repeat(3, minmax(0, 1fr)) !important;")],
  ["tablet capture consent spans the complete control row", tabletStyles.includes(".media-capture-controls > .media-consent-check") && tabletStyles.includes("grid-column: 1 / -1 !important;")],
];


checks.push(
  ["final navigation layer preserves left, right and bottom device safe areas", layoutFinishStyles.includes("padding: 7px max(10px, env(safe-area-inset-right,0px)) calc(7px + env(safe-area-inset-bottom,0px)) max(10px, env(safe-area-inset-left,0px)) !important;")],
  ["final shared layer keeps app-scoped keyboard focus visible after legacy styles", layoutFinishStyles.includes(".app :where(button, a, input, textarea, select, [tabindex]):focus-visible") && layoutFinishStyles.includes("outline: 2px solid var(--ah-layout-focus)")],
  ["primary navigation exposes exactly five distinct destinations including Insights", (() => { const nav = mainSource.match(/<nav aria-label="Hoofdnavigatie">([\s\S]*?)<\/nav>/)?.[1] ?? ""; return (nav.match(/<button\b/g) ?? []).length === 5 && nav.includes("<span>Insights</span>") && nav.includes('setScreen("insights")'); })()],
  ["primary navigation uses one authoritative five-column grid, retains the tablet/desktop layout section and wraps labels", (layoutFinishStyles.match(/grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/g) ?? []).length === 1 && layoutFinishStyles.includes("@media (min-width: 700px)") && /\.app\s*>\s*nav button span\s*\{[^}]*overflow-wrap:\s*anywhere/s.test(layoutFinishStyles)],
  ["Games navigation aria-current covers every route that activates its tab", mainSource.includes('aria-current={screen==="game"||screen==="gameSelect"||screen==="complete"||screen==="consent"||screen==="cinematic"||screen==="prompts"||screen==="couples"?"page":undefined}')],
  ["Insights has its own accessible navigation destination", mainSource.includes('aria-current={screen==="insights"?"page":undefined}') && mainSource.includes("<Sparkles/><span>Insights</span>")],
  ["Profile navigation aria-current covers profile, settings and admin routes", mainSource.includes('aria-current={screen==="profile"||screen==="settings"||screen==="admin"?"page":undefined}')],
);

const failed = checks.filter(([, passed]) => !passed);
for (const [label, passed] of checks) {
  console.log((passed ? "PASS " : "FAIL ") + label);
}
if (missingLocalVisuals.length) console.error("Missing referenced visual assets:", missingLocalVisuals.join(", "));
if (failed.length) {
  console.error(`Mobile layout guard failed: ${failed.length} of ${checks.length} checks.`);
  process.exit(1);
}
console.log(`Mobile layout guard passed: all ${checks.length} responsive and asset-path foundations are present.`);
