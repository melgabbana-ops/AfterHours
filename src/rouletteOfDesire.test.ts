import { describe, expect, it } from "vitest";
import { pickRoulettePrompt, ROULETTE_OF_DESIRE } from "./rouletteOfDesire";

describe("Roulette of Desire", () => {
  it("provides unique bilingual prompts with categories", () => {
    expect(ROULETTE_OF_DESIRE.length).toBeGreaterThanOrEqual(10);
    expect(new Set(ROULETTE_OF_DESIRE.map((prompt) => prompt.id)).size).toBe(ROULETTE_OF_DESIRE.length);
    for (const prompt of ROULETTE_OF_DESIRE) {
      expect(prompt.category.trim()).not.toBe("");
      expect(prompt.categoryEn.trim()).not.toBe("");
      expect(prompt.title.trim()).not.toBe("");
      expect(prompt.titleEn.trim()).not.toBe("");
      expect(prompt.nl.trim()).not.toBe("");
      expect(prompt.en.trim()).not.toBe("");
    }
  });

  it("avoids immediately repeating the previous prompt", () => {
    const first = pickRoulettePrompt(null, () => 0);
    const next = pickRoulettePrompt(first.id, () => 0);
    expect(next.id).not.toBe(first.id);
  });

  it("clamps invalid random values safely", () => {
    expect(pickRoulettePrompt(null, () => -1).id).toBe(ROULETTE_OF_DESIRE[0].id);
    expect(pickRoulettePrompt(null, () => 2).id).toBe(ROULETTE_OF_DESIRE[ROULETTE_OF_DESIRE.length - 1].id);
    expect(pickRoulettePrompt(null, () => Number.NaN).id).toBe(ROULETTE_OF_DESIRE[0].id);
  });
});
