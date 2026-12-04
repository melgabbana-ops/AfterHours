import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("../src/layout-finish.css", import.meta.url), "utf8");
const cinematic = readFileSync(new URL("../src/approved-cinematic.css", import.meta.url), "utf8");

describe("daily ritual content alignment", () => {
  it("overrides the cinematic zero-side-margin rule so the capped card stays centered", () => {
    expect(cinematic).toContain(".daily-ritual-card{position:relative;overflow:hidden;margin:12px 0 18px!important");
    expect(layout).toContain(".app .daily-ritual-card {");
    expect(layout).toContain("margin: 12px auto 18px !important;");
  });
});
