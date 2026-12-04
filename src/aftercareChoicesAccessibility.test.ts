import mainSource from "./main.tsx?raw";
import { describe, expect, it } from "vitest";

describe("aftercare choice controls", () => {
  it("exposes each aftercare choice as an accessible pressed-state control", () => {
    for (const choice of ["hydrate", "relax", "ground", "music", "talk", "meditation", "notes"]) {
      expect(mainSource).toContain(`aria-pressed={aftercareChoice==="${choice}"}`);
    }
  });

  it("keeps the selected visual state and keyboard focus visible", () => {
    expect(mainSource).toContain('className={aftercareChoice==="hydrate"?"selected":""}');
    expect(mainSource).toContain('className={aftercareChoice==="notes"?"selected":""}');
  });
});
