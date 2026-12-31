import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("../src/layout-finish.css", import.meta.url), "utf8");
const cinematic = readFileSync(new URL("../src/approved-cinematic.css", import.meta.url), "utf8");

describe("narrow-screen mission card layout", () => {
  it("overrides the cinematic second-column action when the card becomes one column", () => {
    expect(cinematic).toContain(".mission-list .mission-complete{grid-column:2");
    const narrowBlocks = [...layout.matchAll(/@media\s*\(max-width:\s*360px\)\s*\{([\s\S]*?)\n\}/g)]
      .map((match) => match[1]);
    const missionOverride = narrowBlocks.find((block) => block.includes(".app .mission-list .mission-complete"));
    expect(missionOverride).toBeDefined();
    expect(missionOverride).toContain("grid-column: 1;");
    expect(missionOverride).toContain("justify-self: start;");
  });
});
