import { describe, expect, it } from "vitest";
import { createSensoryAudioAttemptGuard, shouldStopSensoryAudio } from "./sensoryAudioAttempt";
import cinematicWorldSource from "./CinematicWorld.tsx?raw";

describe("Sensory Lab audio attempt guard", () => {
  it("allows only one pending soundscape start", () => {
    const guard = createSensoryAudioAttemptGuard();
    const first = guard.begin();

    expect(first).not.toBeNull();
    expect(guard.begin()).toBeNull();
    expect(guard.isCurrent(first!)).toBe(true);
  });

  it("invalidates a pending start when STOP closes the audio context", () => {
    const guard = createSensoryAudioAttemptGuard();
    const attempt = guard.begin();

    guard.invalidate();

    expect(guard.isCurrent(attempt!)).toBe(false);
    expect(guard.finish(attempt!)).toBe(false);
    expect(guard.begin()).not.toBeNull();
  });

  it("does not let an old completion release a newer start", () => {
    const guard = createSensoryAudioAttemptGuard();
    const oldAttempt = guard.begin();
    guard.invalidate();
    const newAttempt = guard.begin();

    expect(guard.finish(oldAttempt!)).toBe(false);
    expect(guard.isCurrent(newAttempt!)).toBe(true);
    expect(guard.begin()).toBeNull();
  });

  it("allows another start after the current attempt finishes", () => {
    const guard = createSensoryAudioAttemptGuard();
    const attempt = guard.begin();

    expect(guard.finish(attempt!)).toBe(true);
    expect(guard.isCurrent(attempt!)).toBe(false);
    expect(guard.begin()).not.toBeNull();
  });
  it("keeps audio available only in the two panels that expose its controls", () => {
    expect(shouldStopSensoryAudio("experience", true)).toBe(false);
    expect(shouldStopSensoryAudio("sensory", true)).toBe(false);
    for (const tab of ["director", "vault", "invitation", "dominion", "deck", "club"]) {
      expect(shouldStopSensoryAudio(tab, true)).toBe(true);
    }
  });

  it("stops audio when the document is hidden, even from an audio panel", () => {
    expect(shouldStopSensoryAudio("experience", false)).toBe(true);
    expect(shouldStopSensoryAudio("sensory", false)).toBe(true);
  });

});


describe("Sensory Lab accessible controls", () => {
  const panelStart = cinematicWorldSource.indexOf('{tab === "sensory" && (');
  const panelEnd = cinematicWorldSource.indexOf('{tab === "invitation" && (', panelStart);
  const sensoryPanel = cinematicWorldSource.slice(panelStart, panelEnd);

  it("announces the soundscape toggle state with a stable accessible name", () => {
    const buttonStart = sensoryPanel.indexOf('className="cw-primary"');
    const buttonEnd = sensoryPanel.indexOf("</button>", buttonStart);
    const soundscapeButton = sensoryPanel.slice(buttonStart, buttonEnd);

    expect(panelStart).toBeGreaterThanOrEqual(0);
    expect(panelEnd).toBeGreaterThan(panelStart);
    expect(soundscapeButton).toContain('aria-label={t("Soundscape in- of uitschakelen", "Toggle soundscape")}');
    expect(soundscapeButton).toContain("aria-pressed={soundOn}");
  });

  it("exposes a localized value for the soundscape volume slider", () => {
    expect(sensoryPanel).toContain('aria-label={t("Volume van de soundscape", "Soundscape volume")}');
    expect(sensoryPanel).toContain("aria-valuetext={t(");
    expect(sensoryPanel).toContain("procent");
    expect(sensoryPanel).toContain("percent");
  });
});
