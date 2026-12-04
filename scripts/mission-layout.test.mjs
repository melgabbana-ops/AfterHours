import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("../src/layout-finish.css", import.meta.url), "utf8");
const cinematic = readFileSync(new URL("../src/approved-cinematic.css", import.meta.url), "utf8");

describe("narrow-screen mission card layout", () => {
  it("overrides the cinematic second-column action when the card becomes one column", () => {
    expect(cinematic).toContain(".mission-list .mission-complete{grid-column:2");
    const narrow = layout.slice(layout.lastIndexOf("@media (max-width: 360px)"));
    expect(narrow).toContain(".app .mission-list .mission-complete");
    expect(narrow).toContain("grid-column: 1;");
    expect(narrow).toContain("justify-self: start;");
  });
});
