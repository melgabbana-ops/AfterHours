import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DominionRoleSuggestions from "./DominionRoleSuggestions";

describe("Dominion role suggestions", () => {
  it("renders Dutch suggestions without implying consent", () => {
    const markup = renderToStaticMarkup(
      <DominionRoleSuggestions language="nl" value="Switch" onChange={() => undefined} />,
    );

    expect(markup).toContain("Dynamiek om te verkennen");
    expect(markup).toContain("Dominant");
    expect(markup).toContain("Submissive");
    expect(markup).toContain("Zintuiglijke ontdekker");
    expect(markup).toContain("Een voorkeur is geen roltoewijzing en nooit toestemming.");
    expect(markup).toContain('aria-pressed="true"');
  });

  it("renders English labels and leaves a custom role unselected", () => {
    const markup = renderToStaticMarkup(
      <DominionRoleSuggestions language="en" value="My own dynamic" onChange={() => undefined} />,
    );

    expect(markup).toContain("Dynamics to explore");
    expect(markup).toContain("Service-oriented");
    expect(markup).toContain("Mistress");
    expect(markup).toContain("Rope muse");
    expect(markup).toContain("Primal");
    expect(markup).toContain("Sensory explorer");
    expect(markup).toContain("A preference is not a role assignment and never consent.");
    expect(markup.match(/aria-pressed="true"/g)).toBeNull();
  });

  it("matches a saved role case-insensitively and ignores surrounding whitespace", () => {
    const markup = renderToStaticMarkup(
      <DominionRoleSuggestions language="en" value="  sWiTcH  " onChange={() => undefined} />,
    );

    expect(markup.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(markup).toContain('aria-pressed="true"');
  });

  it("renders thirteen non-submitting role buttons", () => {
    const markup = renderToStaticMarkup(
      <DominionRoleSuggestions language="en" value="" onChange={() => undefined} />,
    );

    const buttons = markup.match(/<button\b[^>]*>/g) ?? [];
    expect(buttons).toHaveLength(13);
    expect(buttons.every((button) => /\btype="button"/.test(button))).toBe(true);
    expect(markup.match(/aria-pressed="true"/g)).toBeNull();
  });
});
