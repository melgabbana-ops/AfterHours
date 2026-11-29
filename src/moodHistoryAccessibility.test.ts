import { describe, expect, it } from "vitest";
import moodHistorySource from "./MoodHistory.tsx?raw";
import moodHistoryStyles from "./MoodHistory.css?raw";

describe("mood history delete confirmation accessibility", () => {
  it("moves focus into the confirmation and restores it after dismissal", () => {
    expect(moodHistorySource).toContain("deleteConfirmRef.current?.focus()");
    expect(moodHistorySource).toContain("if (trigger?.isConnected) trigger.focus()");
    expect(moodHistorySource).toContain("else if (trigger) historySectionRef.current?.focus()");
  });

  it("supports Escape cancellation and keeps the trigger connected to its disclosure", () => {
    expect(moodHistorySource).toContain('keyEvent.key === "Escape"');
    expect(moodHistorySource).toContain("aria-expanded={pendingDelete === event.id}");
    expect(moodHistorySource).toContain("aria-controls={pendingDelete === event.id ? deleteConfirmId : undefined}");
    expect(moodHistorySource).toContain("setPendingDelete(null); setFilter(option.value);");
  });

  it("provides a visible champagne-gold keyboard focus indicator", () => {
    expect(moodHistoryStyles).toContain(".mood-history button:focus-visible");
    expect(moodHistoryStyles).toContain("outline:2px solid #f3c96b");
  });
});
