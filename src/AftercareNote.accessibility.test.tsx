import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AftercareNote from "./AftercareNote";

describe("AftercareNote accessible field labels", () => {
  it("keeps every textarea label uniquely associated when multiple notes render together", () => {
    const onStatusChange = () => undefined;
    const markup = renderToStaticMarkup(
      <>
        <AftercareNote
          ownerId="owner-a"
          sessionId="session-a"
          language="nl"
          onStatusChange={onStatusChange}
        />
        <AftercareNote
          ownerId="owner-a"
          sessionId="session-b"
          language="en"
          onStatusChange={onStatusChange}
        />
      </>,
    );
    const textareaIds = markup
      .split('<textarea id="')
      .slice(1)
      .map((part) => part.split('"')[0]);

    expect(textareaIds).toHaveLength(6);
    expect(new Set(textareaIds).size).toBe(6);
    for (const id of textareaIds) {
      expect(markup).toContain(`for="${id}"`);
      const associatedLabel = markup.match(new RegExp(`<label for="${id}">([^<]+)</label>`));
      expect(associatedLabel?.[1].trim().length).toBeGreaterThan(0);
    }
  });
});
