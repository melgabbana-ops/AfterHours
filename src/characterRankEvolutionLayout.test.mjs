import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const rankEvolutionStyles = readFileSync(
  new URL("./CharacterRankEvolution.css", import.meta.url),
  "utf8",
);

describe("Character Studio rank progress labels", () => {
  it("keeps rank progress labels readable on narrow screens", () => {
    expect(rankEvolutionStyles).toContain(
      ".character-rank-meta small{color:#aaa092;font-size:10px;line-height:1.45;}",
    );
    expect(rankEvolutionStyles).toContain(
      ".character-rank-meta small{font-size:10px}",
    );
  });
});
