import { describe, expect, it } from "vitest";
import editorSource from "./DirectorSceneStepsEditor.tsx?raw";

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
    expect(editorSource).toContain("Boolean(lines[lines.length - 1]?.trim())");
  });

  it("uses the same Dutch-first language switch as the rest of the world", () => {
    expect(editorSource).toContain('language === "nl" ? nl : en');
    expect(editorSource).toContain("Bewerk iedere fase afzonderlijk.");
    expect(editorSource).toContain("Edit each step individually.");
  });

  it("preserves keyboard focus on the logical phase after add, move, or remove", () => {
    expect(editorSource).toContain("const textareaRefs = React.useRef<Array<HTMLTextAreaElement | null>>([])");
    expect(editorSource).toContain("const pendingFocusIndex = React.useRef<number | null>(null)");
    expect(editorSource).toContain("textareaRefs.current[index]?.focus()");
    expect(editorSource).toContain("pendingFocusIndex.current = index - 1");
    expect(editorSource).toContain("pendingFocusIndex.current = index + 1");
    expect(editorSource).toContain("Math.min(index, Math.max(0, lines.length - 2))");
  });

  it("moves focus to the newly added phase", () => {
    expect(editorSource).toContain("pendingFocusIndex.current = lines.length");
    expect(editorSource).toContain("ref={(element) => { textareaRefs.current[index] = element; }}");
  });


  it("announces phase additions, moves, and removals to screen readers", () => {
    expect(editorSource).toContain('role="status" aria-live="polite" aria-atomic="true"');
    expect(editorSource).toContain('Nieuwe fase toegevoegd. Totaal: ${stepCount + 1}.');
    expect(editorSource).toContain('New step added. Total: ${stepCount + 1}.');
    expect(editorSource).toContain('moved up one position.');
    expect(editorSource).toContain('moved down one position.');
    expect(editorSource).toContain('Step " + (index + 1) + " removed.');
  });
});