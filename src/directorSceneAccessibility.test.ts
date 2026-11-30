import { describe, expect, it } from "vitest";
import cinematicWorldSource from "./CinematicWorld.tsx?raw";

describe("Director's Room saved scene accessibility", () => {
  const panelStart = cinematicWorldSource.indexOf('{tab === "director" && (');
  const panelEnd = cinematicWorldSource.indexOf('{tab === "vault" && (', panelStart);
  const directorPanel = cinematicWorldSource.slice(panelStart, panelEnd);

  it("groups each saved scene by its visible title", () => {
    expect(panelStart).toBeGreaterThanOrEqual(0);
    expect(panelEnd).toBeGreaterThan(panelStart);
    expect(directorPanel).toContain('role="group" aria-label={t("Scène: " + scene.title, "Scene: " + scene.title)}');
  });

  it("gives edit, run and delete actions scene-specific Dutch and English names", () => {
    expect(directorPanel).toContain('aria-label={t("Scène bewerken: " + scene.title, "Edit scene: " + scene.title)}');
    expect(directorPanel).toContain('aria-label={t("Scène starten: " + scene.title, "Run scene: " + scene.title)}');
    expect(directorPanel).toContain('aria-label={t("Scène verwijderen: " + scene.title, "Delete scene: " + scene.title)}');
  });
});
