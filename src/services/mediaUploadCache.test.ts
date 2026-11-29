import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  storageFrom: vi.fn(),
  upload: vi.fn(),
}));

vi.mock("./supabase", () => ({
  supabaseConfigured: true,
  supabase: {
    auth: { getUser: mocks.getUser },
    storage: { from: mocks.storageFrom },
  },
}));

import { uploadPrivateMedia } from "./media";

describe("private media browser cache policy", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-123" } }, error: null });
    mocks.storageFrom.mockReturnValue({ upload: mocks.upload });
    mocks.upload.mockResolvedValue({ error: null });
  });

  it("requires revalidation instead of retaining private uploads for the default one-hour browser cache", async () => {
    const file = { name: "private-photo.jpg", type: "image/jpeg", size: 1024 } as File;

    await uploadPrivateMedia(file, "session-456");

    expect(mocks.storageFrom).toHaveBeenCalledWith("after-hours-private-media");
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^user-123\/session-456\/[0-9a-f-]{36}-private-photo\.jpg$/i),
      file,
      { cacheControl: "0", contentType: "image/jpeg", upsert: false },
    );
  });

  it("does not upload private media when authentication is absent", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    const file = { name: "private-photo.jpg", type: "image/jpeg", size: 1024 } as File;

    await expect(uploadPrivateMedia(file, "session-456")).rejects.toThrow("Log in om privébestanden te gebruiken.");
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});
