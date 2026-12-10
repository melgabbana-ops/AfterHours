import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CHARACTER_PERSONAS, PERSONA_AVATAR_PRESETS, getCharacterPersonaLabel, normalizeCharacterLook, resolveCharacterLookForProfile } from "./CharacterStudio";

describe("Character Studio appearance", () => {
  it("uses the active profile look immediately instead of rendering the previous profile after a switch", () => {
    const previousProfileLook = normalizeCharacterLook({ persona: "dominant", mask: true });
    const activeProfileLook = normalizeCharacterLook({ persona: "submissive", skin: "#784833" });
    const loadProfileLook = vi.fn((profileId: string) =>
      profileId === "profile-b" ? activeProfileLook : normalizeCharacterLook(null)
    );

    expect(resolveCharacterLookForProfile(
      "profile-a",
      previousProfileLook,
      "profile-b",
      loadProfileLook,
    )).toBe(activeProfileLook);
    expect(loadProfileLook).toHaveBeenCalledWith("profile-b");
  });

  it("keeps in-progress edits for the active profile without reloading them", () => {
    const activeProfileLook = normalizeCharacterLook({ persona: "brat", tattoos: false });
    const loadProfileLook = vi.fn(() => normalizeCharacterLook(null));

    expect(resolveCharacterLookForProfile(
      "profile-b",
      activeProfileLook,
      "profile-b",
      loadProfileLook,
    )).toBe(activeProfileLook);
    expect(loadProfileLook).not.toHaveBeenCalled();
  });

  it("returns an independent default look for malformed stored values", () => {
    const first = normalizeCharacterLook(null);
    first.skin = "#000000";
    expect(normalizeCharacterLook([]).skin).not.toBe("#000000");
    expect(normalizeCharacterLook("{").gender).toBe("female");
    expect(normalizeCharacterLook("{").persona).toBe("switch");
  });

  it("keeps valid appearance choices", () => {
    expect(normalizeCharacterLook({
      gender: "male",
      persona: "dominant",
      faceShape: "oval",
      skin: "#784833",
      hair: "#793B2B",
      hairStyle: "short",
      outfit: "#3b2a1b",
      mask: true,
      tattoos: true,
      neckDetail: "chain",
      accessory: "sigil",
    })).toEqual({
      gender: "male",
      persona: "dominant",
      faceShape: "oval",
      skin: "#784833",
      hair: "#793B2B",
      hairStyle: "short",
      outfit: "#3b2a1b",
      mask: true,
      tattoos: true,
      neckDetail: "chain",
      accessory: "sigil",
    });
  });


  it("supports all five selectable face shapes", () => {
    for (const faceShape of ["oval", "angular", "heart", "round", "long"]) {
      expect(normalizeCharacterLook({ faceShape }).faceShape).toBe(faceShape);
    }
    expect(normalizeCharacterLook({ faceShape: "unknown" }).faceShape).toBe("oval");
  });

  it("offers a BDSM-inspired persona name for every profile, independent of avatar gender", () => {
    expect(CHARACTER_PERSONAS.map((persona) => persona.id)).toEqual([
      "dominant", "submissive", "switch", "brat", "devotee", "ritualist", "sensualist",
      "mistress", "master", "domme", "pet", "rope_muse", "primal", "service_sub",
      "brat_tamer", "rigger", "rope_bunny", "sadist", "masochist", "pet_handler",
    ]);
    for (const persona of CHARACTER_PERSONAS) {
      expect(getCharacterPersonaLabel(persona.id, "nl")).toBe(persona.nl);
      expect(getCharacterPersonaLabel(persona.id, "en")).toBe(persona.en);
      expect(normalizeCharacterLook({ gender: "female", persona: persona.id }).persona).toBe(persona.id);
      expect(normalizeCharacterLook({ gender: "male", persona: persona.id }).persona).toBe(persona.id);
    }
  });

  it("rejects unknown colours and option values instead of persisting invalid CSS values", () => {
    expect(normalizeCharacterLook({
      gender: "unknown",
      persona: "not-a-persona",
      skin: "url(javascript:alert(1))",
      hair: "#badbad",
      hairStyle: "unknown",
      outfit: "red",
      mask: "yes",
      neckDetail: "unknown",
      accessory: "unknown",
    })).toEqual({
      gender: "female",
      persona: "switch",
      faceShape: "oval",
      skin: "#B97855",
      hair: "#21151B",
      hairStyle: "waves",
      outfit: "#100e0a",
      mask: false,
      tattoos: true,
      neckDetail: "collar",
      accessory: "crescent",
    });
  });
  

  it("gives every persona a distinct, valid avatar direction", () => {
    const presets = CHARACTER_PERSONAS.map(({ id }) => PERSONA_AVATAR_PRESETS[id]);
    expect(presets).toHaveLength(20);
    expect(presets.every((preset) => preset.faceShape && preset.gender && preset.hairStyle && preset.accessory)).toBe(true);
    expect(new Set(presets.map((preset) => preset.faceShape)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(presets.map((preset) => preset.gender))).toEqual(new Set(["female", "male"]));
    expect(new Set(presets.map((preset) => preset.skin)).size).toBeGreaterThanOrEqual(4);
  });

  it("allows tattoos to be disabled without changing other appearance settings", () => {
    expect(normalizeCharacterLook({ tattoos: false }).tattoos).toBe(false);
  });

  it("ignores unexpected properties in saved appearance data", () => {
    const normalized = normalizeCharacterLook({
      gender: "male",
      skin: "#784833",
      hair: "#793B2B",
      hairStyle: "short",
      outfit: "#3b2a1b",
      mask: true,
      neckDetail: "chain",
      accessory: "sigil",
      unexpected: "must not be persisted",
    });

    expect(normalized).not.toHaveProperty("unexpected");
    expect(Object.keys(normalized).sort()).toEqual([
      "accessory", "faceShape", "gender", "hair", "hairStyle", "mask", "neckDetail", "outfit", "persona", "skin", "tattoos",
    ]);
  });
  it("keeps rank progress labels readable on narrow screens", () => {
    const styles = readFileSync(new URL("./CharacterRankEvolution.css", import.meta.url), "utf8");
    expect(styles).toContain(".character-rank-meta small{color:#aaa092;font-size:10px;line-height:1.45;}");
    expect(styles).toContain(".character-rank-meta small{font-size:10px}");
  });

});
