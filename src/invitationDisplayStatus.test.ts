import { describe, expect, it } from "vitest";
import { getInvitationDisplayStatus } from "./invitationDisplayStatus";

describe("invitation display status", () => {
  const now = Date.parse("2026-11-30T10:00:00.000Z");

  it("keeps a pending invitation active before its expiry", () => {
    expect(getInvitationDisplayStatus({ status: "pending", expires_at: "2026-11-30T10:01:00.000Z" }, now)).toBe("pending");
  });

  it("marks an invitation expired at the exact expiry instant", () => {
    expect(getInvitationDisplayStatus({ status: "pending", expires_at: "2026-11-30T10:00:00.000Z" }, now)).toBe("expired");
  });

  it("fails closed for an invalid expiry timestamp", () => {
    expect(getInvitationDisplayStatus({ status: "pending", expires_at: "not-a-date" }, now)).toBe("expired");
  });

  it("preserves accepted and revoked server states", () => {
    expect(getInvitationDisplayStatus({ status: "accepted", expires_at: "not-a-date" }, now)).toBe("accepted");
    expect(getInvitationDisplayStatus({ status: "revoked", expires_at: "not-a-date" }, now)).toBe("revoked");
    expect(getInvitationDisplayStatus({ status: "expired", expires_at: "not-a-date" }, now)).toBe("expired");
  });
});
