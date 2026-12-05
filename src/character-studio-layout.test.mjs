import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readFileSync(new URL("./CharacterRankEvolution.css", import.meta.url), "utf8");
const component = readFileSync(new URL("./CharacterStudio.tsx", import.meta.url), "utf8");

describe("Character Studio narrow-phone layout", () => {
  it("stacks the character portrait and identity caption at 360px and below", () => {
    expect(styles).toContain("@media (max-width: 360px)");
    expect(styles).toContain(".character-preview {");
    expect(styles).toContain("grid-template-columns: minmax(0, 1fr) !important;");
    expect(styles).toContain("width: min(100%, 220px);");
  });

  it("keeps the identity label readable when it wraps", () => {
    expect(styles).toContain(".character-preview-caption strong,");
    expect(styles).toContain("overflow-wrap: anywhere;");
    expect(component).toContain("BDSM-profielnaam");
  });

  it("keeps persona, role assignment and consent distinct", () => {
    expect(component).toContain("geen roltoewijzing of toestemming");
    expect(component).toContain("Rollen, grenzen en toestemming spreek je steeds apart af.");
  });

  it("continues to save each cosmetic look under its own profile identifier", () => {
    expect(component).toContain('localStorage.getItem(KEY + ":" + profileId)');
    expect(component).toContain('localStorage.setItem(KEY + ":" + profileId, JSON.stringify(next))');
    expect(component).toContain("resolveCharacterLookForProfile(profileLook.profileId, profileLook.look, profileId)");
  });
});
