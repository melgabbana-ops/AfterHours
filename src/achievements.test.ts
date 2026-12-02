import { afterEach, describe, expect, it, vi } from "vitest";
import { listEarnedBadges, recordAchievement, recordExperienceCompletionAchievement } from "./achievements";

function installStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key),
  });
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
  vi.stubGlobal("CustomEvent", class CustomEvent {
    type: string;
    constructor(type: string) { this.type = type; }
  });
  return values;
}

afterEach(() => vi.unstubAllGlobals());

describe("account-scoped achievements", () => {
  it("keeps earned badges separate for different accounts", () => {
    const alice = [{ id: "first_login", earnedAt: "2026-10-12T10:00:00.000Z", eventKey: "login:first" }];
    const bob = [{ id: "tarot_reader", earnedAt: "2026-10-12T11:00:00.000Z", eventKey: "tarot:first" }];
    installStorage({
      "afterhours.achievements.v1.alice": JSON.stringify(alice),
      "afterhours.achievements.v1.bob": JSON.stringify(bob),
    });

    expect(listEarnedBadges("alice")).toEqual(alice);
    expect(listEarnedBadges("bob")).toEqual(bob);
    expect(listEarnedBadges("charlie")).toEqual([]);
  });

  it("keeps anonymous demo badges in the legacy device-only bucket", () => {
    const guest = [{ id: "first_login", earnedAt: "2026-10-12T10:00:00.000Z", eventKey: "login:first" }];
    installStorage({ "afterhours.achievements.v1": JSON.stringify(guest) });

    expect(listEarnedBadges()).toEqual(guest);
    expect(listEarnedBadges("signed-in-user")).toEqual([]);
  });

  it("ignores unknown badges and records with invalid fields", () => {
    const valid = { id: "first_login", earnedAt: "2026-10-12T10:00:00.000Z", eventKey: "login:first" };
    installStorage({ "afterhours.achievements.v1.alice": JSON.stringify([valid, null, { id: "unknown", earnedAt: valid.earnedAt, eventKey: "unknown" }, { id: "first_login", earnedAt: "not-a-date", eventKey: "login:first" }, { id: "first_login", earnedAt: valid.earnedAt, eventKey: "   " }]) });
    expect(listEarnedBadges("alice")).toEqual([valid]);
  });

  it("awards each completed Story Mode chapter once per account", () => {
    const values = installStorage();
    recordAchievement("story_chapter_complete", { profileId: "alice", chapterId: "arrival" });
    recordAchievement("story_chapter_complete", { profileId: "alice", chapterId: "arrival" });
    recordAchievement("story_chapter_complete", { profileId: "alice", chapterId: "boundary" });
    recordAchievement("story_chapter_complete", { profileId: "alice", chapterId: "not-a-chapter" });

    expect(JSON.parse(values.get("afterhours.achievements.v1.alice") ?? "[]"))
      .toEqual([expect.objectContaining({ id: "story_arrival", eventKey: "story:arrival" }), expect.objectContaining({ id: "story_boundary", eventKey: "story:boundary" })]);
    expect(listEarnedBadges("bob")).toEqual([]);
  });

  it("awards the three-session badge only when the third session is confirmed", () => {
    const values = installStorage();
    recordAchievement("session_complete", { profileId: "alice", completedSessions: 1 });
    recordAchievement("session_complete", { profileId: "alice", completedSessions: 2 });
    expect(listEarnedBadges("alice").map((badge) => badge.id)).toEqual(["first_session"]);

    recordAchievement("session_complete", { profileId: "alice", completedSessions: 3 });
    expect(listEarnedBadges("alice").map((badge) => badge.id)).toEqual(["first_session", "three_sessions"]);
    expect(values.has("afterhours.achievements.v1")).toBe(false);
  });

  it("records the daily horoscope badge once per date without duplicating it", () => {
    const values = installStorage();
    recordAchievement("horoscope", { profileId: "alice", date: "2026-12-02" });
    recordAchievement("horoscope", { profileId: "alice", date: "2026-12-02" });
    expect(listEarnedBadges("alice").filter((badge) => badge.id === "daily_orbit")).toHaveLength(1);

    recordAchievement("horoscope", { profileId: "alice", date: "2026-12-03" });
    const dailyBadges = listEarnedBadges("alice").filter((badge) => badge.id === "daily_orbit");
    expect(dailyBadges).toHaveLength(2);
    expect(dailyBadges.map((badge) => badge.eventKey)).toEqual(["horoscope:2026-12-02", "horoscope:2026-12-03"]);
    expect(values.has("afterhours.achievements.v1")).toBe(false);
  });

  it("awards a prompt badge for a completed library prompt", () => {
    installStorage();
    recordExperienceCompletionAchievement(undefined, "alice");
    expect(listEarnedBadges("alice").map((badge) => badge.id)).toEqual(["first_prompt"]);
  });

  it("awards only the chapter badge for a completed Story Mode chapter", () => {
    installStorage();
    recordExperienceCompletionAchievement("arrival", "alice");
    expect(listEarnedBadges("alice").map((badge) => badge.id)).toEqual(["story_arrival"]);
    expect(listEarnedBadges("alice").some((badge) => badge.id === "first_prompt")).toBe(false);
  });

  it("writes achievement events to the selected account bucket", () => {
    const values = installStorage();
    recordAchievement("tarot", { profileId: "alice" });

    expect(JSON.parse(values.get("afterhours.achievements.v1.alice") ?? "[]"))
      .toEqual([expect.objectContaining({ id: "tarot_reader", eventKey: "tarot:first" })]);
    expect(values.has("afterhours.achievements.v1")).toBe(false);
  });
});
