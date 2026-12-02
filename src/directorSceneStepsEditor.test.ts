import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import editorSource from "./DirectorSceneStepsEditor.tsx?raw";

const editorStyles = readFileSync(new URL("./cinematic-experience.css", import.meta.url), "utf8");

describe("Director's Room structured step editor accessibility", () => {
  it("labels the editor and every phase input", () => {
    expect(editorSource).toContain('role="group" aria-labelledby="director-scene-steps-heading"');
    expect(editorSource).toContain('aria-describedby="director-scene-step-count"');
    expect(editorSource).toContain('className="cw-scene-step-sr-only"');
  });

  it("provides labelled controls to add, reorder and remove individual steps", () => {
    expect(editorSource).toContain('aria-label={t("Fase toevoegen", "Add step")}');
    expect(editorSource).toContain('Move step " + (index + 1) + " up"');
    expect(editorSource).toContain('Move step " + (index + 1) + " down"');
    expect(editorSource).toContain('Remove step " + (index + 1)');
    expect(editorSource).toContain("disabled={index === 0}");
    expect(editorSource).toContain("disabled={index === lines.length - 1}");
  });

  it("keeps the existing scene step and total character limits", () => {
    expect(editorSource).toContain("DIRECTOR_SCENE_LIMITS.steps");
    expect(editorSource).toContain("DIRECTOR_SCENE_LIMITS.stepsText");
    expect(editorSource).toContain("maxLength={Math.max(line.length, inputLimit)}");
  });

  it("keeps touch targets and focus treatment usable on narrow screens", () => {
    expect(editorStyles).toContain("min-height:44px");
    expect(editorStyles).toContain("@media(max-width:520px)");
    expect(editorStyles).toContain("outline:2px solid #dfbd83");
  });

  it("uses the same Dutch-first language switch as the rest of the world", () => {
    expect(editorSource).toContain('language === "nl" ? nl : en');
    expect(editorSource).toContain("Bewerk iedere fase afzonderlijk.");
    expect(editorSource).toContain("Edit each step individually.");
  });
});
