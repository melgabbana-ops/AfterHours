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
    mocks.eq.mockReturnValue({ eq: mocks.eq, maybeSingle: mocks.maybeSingle });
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

describe("completeRemoteSession ownership guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-123" } }, error: null });
    mocks.from.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockReturnValue({ eq: mocks.eq, maybeSingle: mocks.maybeSingle });
  });

  it("does not complete a session owned by another account", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });

    const result = await completeRemoteSession("session-456", 3);

    expect(result.error).toContain("hoort niet bij het aangemelde account");
    expect(result.xpEarned).toBe(0);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("fails closed when session ownership cannot be verified", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: { message: "temporary database outage" } });

    const result = await completeRemoteSession("session-456", 3);

    expect(result.error).toContain("Sessie-eigenaarschap kon niet worden gecontroleerd");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
