import { describe, expect, it } from "vitest";
import { isSessionCompletionOwner, type SessionCompletionOwner } from "./sessionOwnership";

const original = { userId: "account-a", profileId: "profile-a", sessionId: "session-a" };

const staleOwners: [SessionCompletionOwner, string][] = [
  [{ ...original, userId: "account-b" }, "account switch"],
  [{ ...original, profileId: "profile-b" }, "profile switch"],
  [{ ...original, sessionId: "session-b" }, "session replacement"],
  [{ ...original, userId: null }, "sign-out"],
];

describe("session completion ownership", () => {
  it("accepts completion only for the same account, profile, and session", () => {
    expect(isSessionCompletionOwner(original, original)).toBe(true);
  });

  it.each(staleOwners)("rejects stale completion after %s", (current) => {
    expect(isSessionCompletionOwner(current, original)).toBe(false);
  });
});
