import { describe, expect, it } from "vitest";
import { isBDSMProfileName } from "./profileName";

describe("BDSM profile display names", () => {
  it.each([
    "Mistress Jennifer",
    "Domme Kaity",
    "Brat",
    "The Switch",
    "Rope Muse",
    "Service Sub",
    "Meesteres",
    "Slaaf",
  ])("accepts an identity-based name: %s", (name) => {
    expect(isBDSMProfileName(name)).toBe(true);
  });

  it.each(["Jennifer", "Midnight", "Profile 01", "Subtle Elegance", "Masterpiece"])(
    "does not accept an unrelated name or an accidental substring: %s",
    (name) => {
      expect(isBDSMProfileName(name)).toBe(false);
    },
  );
});
