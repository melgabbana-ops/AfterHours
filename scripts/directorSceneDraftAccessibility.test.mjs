import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const world = readFileSync(new URL("../src/CinematicWorld.tsx", import.meta.url), "utf8");
const editor = readFileSync(new URL("../src/DirectorSceneStepsEditor.tsx", import.meta.url), "utf8");
const editorStyles = readFileSync(new URL("../src/cinematic-experience.css", import.meta.url), "utf8");

describe("Director's Room scene step count accessibility", () => {
  it("announces step-count changes politely to assistive technology", () => {
    const countElement = world.match(/<small id="director-scene-step-count"([^>]*)>/);
    expect(countElement).not.toBeNull();
    expect(countElement?.[1]).toContain('aria-live="polite"');
    expect(countElement?.[1]).toContain('aria-atomic="true"');
    expect(editor).toContain('aria-describedby="director-scene-step-count"');
  });
});

describe("Director's Room field counter accessibility", () => {
  it("associates each live character counter with its matching editor field", () => {
    const fields = [
      ["director-scene-title", "director-scene-title-count"],
      ["director-scene-description", "director-scene-description-count"],
    ];

    for (const [fieldId, counterId] of fields) {
      expect(world).toContain(`id="${fieldId}" aria-describedby="${counterId}"`);
      const counter = world.match(new RegExp(`<small id="${counterId}"([^>]*)>`));
      expect(counter).not.toBeNull();
      expect(counter?.[1]).toContain('aria-live="polite"');
      expect(counter?.[1]).toContain('aria-atomic="true"');
    }

    expect(world).toContain("<DirectorSceneStepsEditor value={sceneSteps} onChange={setSceneSteps} language={language} />");
  });
});

describe("Director's Room editor responsive accessibility", () => {
  it("keeps touch targets, focus treatment and narrow-screen layout in the stylesheet", () => {
    expect(editorStyles).toContain("min-height:44px");
    expect(editorStyles).toContain("@media(max-width:520px)");
    expect(editorStyles).toContain("outline:2px solid #dfbd83");
  });
});
