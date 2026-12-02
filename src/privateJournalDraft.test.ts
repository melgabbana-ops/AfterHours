import { describe, expect, it } from "vitest";
import { hasUnsavedPrivateJournalDraft } from "./privateJournalDraft";

const savedEntry = { id: "entry-1", title: "A quiet moment", body: "A saved reflection." };

describe("private journal unsaved draft guard", () => {
  it("does not treat an untouched new entry as a draft", () => {
    expect(hasUnsavedPrivateJournalDraft({
      activeId: null,
      title: "",
      body: "",
      entries: [savedEntry],
    })).toBe(false);
  });

  it("detects meaningful content in a new entry", () => {
    expect(hasUnsavedPrivateJournalDraft({
      activeId: null,
      title: "A new thought",
      body: "",
      entries: [],
    })).toBe(true);
    expect(hasUnsavedPrivateJournalDraft({
      activeId: null,
      title: "",
      body: "A private reflection.",
      entries: [],
    })).toBe(true);
  });

  it("does not flag an unchanged saved entry", () => {
    expect(hasUnsavedPrivateJournalDraft({
      activeId: savedEntry.id,
      title: savedEntry.title,
      body: savedEntry.body,
      entries: [savedEntry],
    })).toBe(false);
  });

  it("detects title and body edits independently", () => {
    expect(hasUnsavedPrivateJournalDraft({
      activeId: savedEntry.id,
      title: "An edited title",
      body: savedEntry.body,
      entries: [savedEntry],
    })).toBe(true);
    expect(hasUnsavedPrivateJournalDraft({
      activeId: savedEntry.id,
      title: savedEntry.title,
      body: "An edited reflection.",
      entries: [savedEntry],
    })).toBe(true);
  });

  it("protects a new draft when its saved entry is no longer in the list", () => {
    expect(hasUnsavedPrivateJournalDraft({
      activeId: "entry-missing",
      title: "",
      body: "Unsaved text that must not disappear.",
      entries: [],
    })).toBe(true);
  });

  it("ignores whitespace-only content in a new entry", () => {
    expect(hasUnsavedPrivateJournalDraft({
      activeId: null,
      title: "  ",
      body: "\n  ",
      entries: [],
    })).toBe(false);
  });
});
