import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import KinkPersonalityTest from "./KinkPersonalityTest";

describe("Kink Personality Test screen", () => {
  it("explains the 18+ reflection scope and local-only privacy in Dutch", () => {
    const markup = renderToStaticMarkup(<KinkPersonalityTest language="nl" />);
    expect(markup).toContain("KINK TEST");
    expect(markup).toContain("Ik ben 18 jaar of ouder");
    expect(markup).toContain("nooit toestemming voor een handeling");
    expect(markup).toContain("niet opgeslagen of verstuurd");
    expect(markup).toContain("Start de test");
    expect(markup).toContain("disabled");
  });

  it("provides the same age and privacy information in English", () => {
    const markup = renderToStaticMarkup(<KinkPersonalityTest language="en" />);
    expect(markup).toContain("I am 18 or older");
    expect(markup).toContain("not stored or sent");
    expect(markup).toContain("never consent for any activity");
    expect(markup).toContain("Start the test");
  });
});
