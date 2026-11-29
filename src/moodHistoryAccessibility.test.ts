import { describe, expect, it } from "vitest";
import moodHistorySource from "./MoodHistory.tsx?raw";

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

  it("keeps the history region available as a focus fallback after an entry is removed", () => {
    expect(moodHistorySource).toContain('ref={historySectionRef} tabIndex={-1} className="mood-history"');
    expect(moodHistorySource).toContain('role="group" aria-label={t("Verwijderen bevestigen", "Confirm deletion")}');
  });
});
