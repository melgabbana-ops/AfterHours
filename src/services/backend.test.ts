import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("./supabase", () => ({
  supabaseConfigured: true,
  supabase: {
    auth: { getUser: mocks.getUser },
    from: mocks.from,
    rpc: mocks.rpc,
  },
}));

import { completeRemoteSession, loadRemoteState } from "./backend";

describe("loadRemoteState error handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "user-123" } },
      error: null,
    });
    mocks.from.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockReturnValue({ maybeSingle: mocks.maybeSingle });
  });

  it("fails closed before reading account data when the expected owner is missing", async () => {
    await expect(loadRemoteState(undefined, undefined as unknown as string)).rejects.toThrow("Account-eigenaarschap is niet bevestigd. Accountgegevens zijn niet geladen.");
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("throws when the authentication check fails instead of treating it as a missing profile", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "temporary auth outage" },
    });

    await expect(loadRemoteState(undefined, "user-123")).rejects.toThrow("Accountstatus kon niet worden gecontroleerd: temporary auth outage");
  });

  it("throws when the profile query fails instead of silently returning no remote state", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: null,
      error: { message: "temporary database outage" },
    });

    await expect(loadRemoteState(undefined, "user-123")).rejects.toThrow("Profiel kon niet worden geladen: temporary database outage");
  });

  it("returns null only when an authenticated account genuinely has no profile yet", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(loadRemoteState(undefined, "user-123")).resolves.toBeNull();
  });
});

describe("completeRemoteSession account ownership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "user-123" } },
      error: null,
    });
    mocks.rpc.mockResolvedValue({
      data: { xp_earned: 120, already_completed: false },
      error: null,
    });
  });

  it("fails closed when the expected account is missing", async () => {
    await expect(completeRemoteSession("session-1", 3, "")).resolves.toMatchObject({
      error: "Account-eigenaarschap is niet bevestigd. Sessie is niet afgerond.",
      xpEarned: 0,
      alreadyCompleted: false,
    });
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("does not award XP or call the completion RPC after an account switch", async () => {
    await expect(completeRemoteSession("session-1", 3, "different-user")).resolves.toMatchObject({
      error: "Het actieve account is gewijzigd. Sessie is niet afgerond en er is geen XP toegekend.",
      xpEarned: 0,
      alreadyCompleted: false,
    });
    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("does not invent the default XP award when the RPC returns no data", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });

    await expect(completeRemoteSession("session-1", 3, "user-123")).resolves.toMatchObject({
      error: "De server gaf geen geldige sessiebevestiging terug. Er is lokaal geen XP toegekend.",
      xpEarned: 0,
      alreadyCompleted: false,
    });
  });

  it("rejects malformed XP and completion fields from the RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: { xp_earned: "120", already_completed: false }, error: null });

    await expect(completeRemoteSession("session-1", 3, "user-123")).resolves.toMatchObject({
      error: "De serverbevestiging voor XP is ongeldig. Er is lokaal geen XP toegekend.",
      xpEarned: 0,
      alreadyCompleted: false,
    });
  });

  it("rejects negative XP, fractional XP, and missing idempotency flags", async () => {
    const invalidResponses = [
      { xp_earned: -1, already_completed: false },
      { xp_earned: 1.5, already_completed: false },
      { xp_earned: 120 },
    ];

    for (const payload of invalidResponses) {
      mocks.rpc.mockResolvedValue({ data: payload, error: null });

      await expect(completeRemoteSession("session-1", 3, "user-123")).resolves.toMatchObject({
        error: "De serverbevestiging voor XP is ongeldig. Er is lokaal geen XP toegekend.",
        xpEarned: 0,
        alreadyCompleted: false,
      });
    }
  });

  it("accepts the server's idempotent already-completed response without awarding XP", async () => {
    mocks.rpc.mockResolvedValue({ data: { xp_earned: 0, already_completed: true }, error: null });

    await expect(completeRemoteSession("session-1", 3, "user-123")).resolves.toEqual({
      error: null,
      xpEarned: 0,
      alreadyCompleted: true,
    });
  });

  it("completes the session only for the expected authenticated account", async () => {
    await expect(completeRemoteSession("session-1", 3, "user-123")).resolves.toEqual({
      error: null,
      xpEarned: 120,
      alreadyCompleted: false,
    });
    expect(mocks.rpc).toHaveBeenCalledWith("complete_session", {
      p_session_id: "session-1",
      p_rounds: 3,
    });
  });
});
