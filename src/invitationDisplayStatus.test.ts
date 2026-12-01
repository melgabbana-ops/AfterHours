import { describe, expect, it } from "vitest";
import { formatInvitationDate, formatInvitationDateTime, getInvitationDisplayStatus } from "./invitationDisplayStatus";

describe("invitation display status", () => {
  const now = Date.parse("2026-11-30T10:00:00.000Z");

  it("keeps a pending invitation active before its expiry", () => {
    expect(getInvitationDisplayStatus({ status: "pending", expires_at: "2026-11-30T10:01:00.000Z" }, now)).toBe("pending");
  });

  it("marks an invitation expired at the exact expiry instant", () => {
    expect(getInvitationDisplayStatus({ status: "pending", expires_at: "2026-11-30T10:00:00.000Z" }, now)).toBe("expired");
  });

  it("fails closed for invalid or blank expiry timestamps", () => {
    expect(getInvitationDisplayStatus({ status: "pending", expires_at: "not-a-date" }, now)).toBe("expired");
    expect(getInvitationDisplayStatus({ status: "pending", expires_at: "   " }, now)).toBe("expired");
  });

  it("preserves accepted and revoked server states", () => {
    expect(getInvitationDisplayStatus({ status: "accepted", expires_at: "not-a-date" }, now)).toBe("accepted");
    expect(getInvitationDisplayStatus({ status: "revoked", expires_at: "not-a-date" }, now)).toBe("revoked");
    expect(getInvitationDisplayStatus({ status: "expired", expires_at: "not-a-date" }, now)).toBe("expired");
  });
});


describe("invitation date formatting", () => {
  const value = "2026-11-30T10:00:00.000Z";

  it("formats expiry timestamps using the selected locale", () => {
    expect(formatInvitationDateTime(value, "nl-NL", "onbekend")).toBe(new Date(value).toLocaleString("nl-NL"));
    expect(formatInvitationDateTime(value, "en-GB", "unknown")).toBe(new Date(value).toLocaleString("en-GB"));
    expect(formatInvitationDateTime(`  ${value}  `, "en-GB", "unknown")).toBe(new Date(value).toLocaleString("en-GB"));
    expect(formatInvitationDate(`  ${value}  `, "nl-NL", "onbekend")).toBe(new Date(value).toLocaleDateString("nl-NL"));
  });

  it("formats saved draft dates without adding a time", () => {
    expect(formatInvitationDate(value, "nl-NL", "onbekend")).toBe(new Date(value).toLocaleDateString("nl-NL"));
  });

  it("uses the localized fallback for invalid or empty timestamps", () => {
    expect(formatInvitationDateTime("not-a-date", "nl-NL", "onbekend")).toBe("onbekend");
    expect(formatInvitationDate("not-a-date", "en-GB", "unknown")).toBe("unknown");
    expect(formatInvitationDateTime("", "en-GB", "unknown")).toBe("unknown");
    expect(formatInvitationDate("   ", "nl-NL", "onbekend")).toBe("onbekend");
    expect(formatInvitationDateTime("  ", "en-GB", "unknown")).toBe("unknown");
  });
});
