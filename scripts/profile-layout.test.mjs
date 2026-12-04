import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("../src/layout-finish.css", import.meta.url), "utf8");
const profile = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

describe("AFTER HOURS profile layout", () => {
  it("uses a consistent desktop content rail wider than the old narrow cinematic card", () => {
    expect(layout).toContain(".app .ah-profile-screen .profile {");
    expect(layout).toContain("width: min(760px, 100%) !important;");
    expect(layout).toContain("max-width: 760px !important;");
  });

  it("aligns profile modules to a shared readable width", () => {
    for (const selector of [".character-studio", ".kink-personality-test", ".mood-history", ".avatar-picker", ".media-vault", ".name-editor", ".rank-ladder", ".history", ".badge-showcase"]) {
      expect(layout).toContain(selector);
    }
    expect(layout).toContain("max-width: 680px !important;");
  });

  it("keeps all existing profile features mounted", () => {
    for (const feature of ["<CharacterStudio", "<KinkPersonalityTest", "<MoodHistory", "<MediaVault", "<BadgeShowcase", "rankNames.map", "state.history.slice(0,4)"]) {
      expect(profile).toContain(feature);
    }
  });

  it("stacks rank and session-history content cleanly on narrow phones", () => {
    expect(layout).toContain("@media (max-width: 560px)");
    expect(layout).toContain("grid-template-columns: minmax(0, 1fr);");
  });
});
