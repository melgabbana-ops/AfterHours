import { describe, expect, it } from "vitest";
import { initialScreenFromSearch, shouldShowColdIntro, shouldShowMaintenancePreview, shouldShowTeaser } from "./navigation";
import manifestText from "../public/manifest.webmanifest?raw";

describe("initialScreenFromSearch", () => {
  it("opens every supported direct-link screen", () => {
    const screens = [
      "game", "gameSelect", "complete", "profile", "admin", "insights", "radio",
      "aftercare", "prompts", "safety", "store", "onboarding", "controlroom",
      "missions", "legal", "social", "lovense", "daily", "capture", "cinematic", "couples", "settings",
    ];
    for (const screen of screens) {
      expect(initialScreenFromSearch(`?screen=${screen}`)).toBe(screen);
    }
  });

  it("opens direct STOP links in the safety screen before any other deep link", () => {
    expect(initialScreenFromSearch("?stop=1")).toBe("safety");
    expect(initialScreenFromSearch("?stop=1&couple=ABCD2345XY")).toBe("safety");
    expect(initialScreenFromSearch("?screen=safety&couple=ABCD2345XY")).toBe("safety");
  });

  it("opens private couple-room invitations directly in duo play", () => {
    expect(initialScreenFromSearch("?couple=ABCD2345XY")).toBe("couples");
  });

  it("falls back safely for missing or unknown screens", () => {
    expect(initialScreenFromSearch("")).toBe("home");
    expect(initialScreenFromSearch("?screen=not-a-screen")).toBe("home");
  });

  it("keeps every installed-app shortcut mapped to a supported screen", async () => {
    const manifest = JSON.parse(manifestText) as { shortcuts: Array<{ url: string }> };
    for (const shortcut of manifest.shortcuts) {
      const url = new URL(shortcut.url, "https://after-hours.example");
      expect(initialScreenFromSearch(url.search)).not.toBe("home");
    }
  });

  it("does not confuse unrelated query parameters with a screen", () => {
    expect(initialScreenFromSearch("?campaign=radio&ref=home")).toBe("home");
    expect(initialScreenFromSearch("?ref=home&screen=daily")).toBe("daily");
  });
});

describe("shouldShowColdIntro", () => {
  it("shows the intro on ordinary cold opens and preserves direct safety access", () => {
    expect(shouldShowColdIntro("")).toBe(true);
    expect(shouldShowColdIntro("?screen=profile")).toBe(true);
    expect(shouldShowColdIntro("?screen=safety")).toBe(false);
    expect(shouldShowColdIntro("?stop=1")).toBe(false);
    expect(shouldShowColdIntro("?screen=legal")).toBe(false);
  });

  it("does not interrupt a private couple-room invitation with the promotional intro", () => {
    expect(shouldShowColdIntro("?couple=ABCD2345XY")).toBe(false);
    expect(shouldShowColdIntro("?couple=ABCD2345XY&ref=invite")).toBe(false);
  });
});

describe("shouldShowTeaser", () => {
  it("shows the promotional landing only when explicitly requested", () => {
    expect(shouldShowTeaser("?teaser=1")).toBe(true);
    expect(shouldShowTeaser("")).toBe(false);
    expect(shouldShowTeaser("?enter=1")).toBe(false);
    expect(shouldShowTeaser("?screen=radio")).toBe(false);
    expect(shouldShowTeaser("?screen=profile")).toBe(false);
    expect(shouldShowTeaser("?maintenance=1")).toBe(false);
  });

  it("never lets the promotional teaser override explicit app, safety or private invitation routes", () => {
    expect(shouldShowTeaser("?teaser=1&stop=1")).toBe(false);
    expect(shouldShowTeaser("?teaser=1&screen=safety")).toBe(false);
    expect(shouldShowTeaser("?teaser=1&screen=legal")).toBe(false);
    expect(shouldShowTeaser("?teaser=1&screen=profile")).toBe(false);
    expect(shouldShowTeaser("?teaser=1&screen=settings")).toBe(false);
    expect(shouldShowTeaser("?teaser=1&screen=home")).toBe(false);
    expect(shouldShowTeaser("?teaser=1&screen=unknown")).toBe(false);
    expect(shouldShowTeaser("?teaser=1&couple=ABCD2345XY")).toBe(false);
  });
});

describe("shouldShowMaintenancePreview", () => {
  it("shows the preview only when explicitly requested", () => {
    expect(shouldShowMaintenancePreview("?maintenance=1")).toBe(true);
    expect(shouldShowMaintenancePreview("")).toBe(false);
    expect(shouldShowMaintenancePreview("?screen=profile")).toBe(false);
  });

  it("never lets maintenance preview override explicit app, emergency or private invitation routes", () => {
    expect(shouldShowMaintenancePreview("?maintenance=1&stop=1")).toBe(false);
    expect(shouldShowMaintenancePreview("?maintenance=1&screen=safety")).toBe(false);
    expect(shouldShowMaintenancePreview("?maintenance=1&screen=legal")).toBe(false);
    expect(shouldShowMaintenancePreview("?maintenance=1&screen=profile")).toBe(false);
    expect(shouldShowMaintenancePreview("?maintenance=1&screen=settings")).toBe(false);
    expect(shouldShowMaintenancePreview("?maintenance=1&screen=home")).toBe(false);
    expect(shouldShowMaintenancePreview("?maintenance=1&screen=unknown")).toBe(false);
    expect(shouldShowMaintenancePreview("?maintenance=1&couple=ABCD2345XY")).toBe(false);
  });
});
