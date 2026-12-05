const BDSM_NAME_TERMS = new Set([
  "mistress", "master", "domme", "dom", "dominant", "sub", "submissive",
  "slave", "brat", "switch", "pet", "rigger", "rope", "sadist", "masochist",
  "devotee", "ritualist", "sensualist", "handler", "collar", "collared",
  "meesteres", "meester", "onderdanig", "onderdanige", "slaaf", "slaavin",
]);

export function isBDSMProfileName(value: string): boolean {
  const tokens = value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
  return tokens.some((token) => BDSM_NAME_TERMS.has(token));
}
