import { describe, expect, it } from "vitest";
import { isSessionCompletionOwner } from "./sessionOwnership";

const original = {
  userId: "account-a",
  profileId: "profile-a",
  sessionId: "session-a",
};

describe("session completion ownership", () => {
  it("accepts completion only for the same account, profile, and session", () => {
    expect(isSessionCompletionOwner(original, original)).toBe(true);
  });

  it.each([
    [{ ...original, userId: "account-b" }, "account switch"],
    [{ ...original, profileId: "profile-b" }, "profile switch"],
    [{ ...original, sessionId: "session-b" }, "session replacement"],
    [{ ...original, userId: null }, "sign-out"],
   ])("rejects a stale completion after %s", (current, _scenario) => {
    expect(isSessionCompletionOwner(current, original)).toBe(false);
  });
});
