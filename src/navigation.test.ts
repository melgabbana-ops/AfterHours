import mainSource from "./main.tsx?raw";
import teaserSource from "./Teaser.tsx?raw";
import { describe, expect, it } from "vitest";
import { initialScreenFromSearch, shouldShowColdIntro, shouldShowMaintenancePreview, shouldShowTeaser } from "./navigation";
import manifestText from "../public/manifest.webmanifest?raw";

const explicitScreens = [
  "game", "gameSelect", "complete", "profile", "admin", "insights", "radio",
  "aftercare", "prompts", "safety", "store", "onboarding", "controlroom",
  "missions", "legal", "social", "lovense", "daily", "capture", "cinematic", "couples", "settings", "journal",
  "home", "unknown",
];

describe("initialScreenFromSearch", () => {
  it("opens every supported direct-link screen", () => {
    for (const screen of explicitScreens) {
      if (screen === "home" || screen === "unknown") continue;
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
    expect(shouldShowColdIntro("?screen=profile")).toBe(false);
    expect(shouldShowColdIntro("?screen=safety")).toBe(false);
    expect(shouldShowColdIntro("?screen=aftercare")).toBe(false);
    expect(shouldShowColdIntro("?screen=settings")).toBe(false);
    expect(shouldShowColdIntro("?stop=1")).toBe(false);
    expect(shouldShowColdIntro("?screen=legal")).toBe(false);
  });

  it("does not interrupt a private couple-room invitation with the promotional intro", () => {
    expect(shouldShowColdIntro("?couple=ABCD2345XY")).toBe(false);
    expect(shouldShowColdIntro("?couple=ABCD2345XY&ref=invite")).toBe(false);
  });
});

describe("shouldShowTeaser", () => {
  it("shows the construction landing on the normal public app link", () => {
    expect(shouldShowTeaser("")).toBe(true);
    expect(shouldShowTeaser("?campaign=launch")).toBe(true);
    expect(shouldShowTeaser("?maintenance=1")).toBe(true);
    expect(shouldShowTeaser("?screen=profile")).toBe(true);
    expect(shouldShowTeaser("?screen=admin")).toBe(true);
    expect(shouldShowTeaser("?screen=radio")).toBe(true);
  });

  it("does not display fabricated build progress on the public landing page", () => {
    expect(teaserSource).not.toContain('className="teaser-build-status"');
    expect(teaserSource).not.toContain('className="teaser-build-track"');
  });

  it("provides an obvious public landing action that opens the app preview", () => {
    expect(teaserSource).toContain('className="teaser-enter"');
    expect(teaserSource).toContain('url.searchParams.set("enter", "1")');
    expect(teaserSource).toContain('t("BEKIJK DE APP-PREVIEW","OPEN THE APP PREVIEW")');
    expect(shouldShowTeaser("?enter=1")).toBe(false);
  });

  it("keeps the deliberate internal app-entry switch available for development", () => {
    expect(shouldShowTeaser("?enter=1")).toBe(false);
    expect(shouldShowTeaser("?enter=1&screen=profile")).toBe(false);
  });

  it("never replaces emergency, legal or private invitation routes", () => {
    expect(shouldShowTeaser("?stop=1")).toBe(false);
    expect(shouldShowTeaser("?screen=safety")).toBe(false);
    expect(shouldShowTeaser("?screen=legal")).toBe(false);
    expect(shouldShowTeaser("?couple=ABCD2345XY")).toBe(false);
  });
});

describe("shouldShowMaintenancePreview", () => {
  it("shows the preview only when explicitly requested", () => {
    expect(shouldShowMaintenancePreview("?maintenance=1")).toBe(true);
    expect(shouldShowMaintenancePreview("")).toBe(false);
    expect(shouldShowMaintenancePreview("?screen=profile")).toBe(false);
  });

  it("never lets maintenance preview override any explicit screen or private route", () => {
    for (const screen of explicitScreens) {
      expect(shouldShowMaintenancePreview(`?maintenance=1&screen=${screen}`)).toBe(false);
    }
    expect(shouldShowMaintenancePreview("?maintenance=1&stop=1")).toBe(false);
    expect(shouldShowMaintenancePreview("?maintenance=1&couple=ABCD2345XY")).toBe(false);
  });
});


describe("home dashboard presentation", () => {
  it("does not render a construction overlay over the profile hero", () => {
    expect(mainSource).not.toContain('className="home-construction-notice"');
    expect(mainSource).not.toContain('UNDER CONSTRUCTION');
    expect(mainSource).toContain('className="hero home-hero"');
    expect(mainSource).toContain('state.profile.displayName||"Mistress"');
  });
});

describe("Kink Personality Test discovery", () => {
  it("provides a direct home-menu shortcut to the existing profile test", () => {
    expect(mainSource).toContain('t("Kink persoonlijkheidstest","Kink personality test")');
    expect(mainSource).toContain('onClick={()=>setScreen("profile")}');
    expect(mainSource).toContain("<KinkPersonalityTest");
  });
});


describe("protected route precedence across entry overlays", () => {
  it("keeps an emergency STOP route ahead of intro, teaser, and maintenance overlays", () => {
    const emergencySearch = "?stop=1&enter=1&maintenance=1&screen=profile";
    expect(initialScreenFromSearch(emergencySearch)).toBe("safety");
    expect(shouldShowColdIntro(emergencySearch)).toBe(false);
    expect(shouldShowTeaser(emergencySearch)).toBe(false);
    expect(shouldShowMaintenancePreview(emergencySearch)).toBe(false);
  });

  it("keeps direct safety and legal routes outside promotional entry overlays", () => {
    for (const search of ["?screen=safety&enter=1&maintenance=1", "?screen=legal&enter=1&maintenance=1"]) {
      expect(shouldShowColdIntro(search)).toBe(false);
      expect(shouldShowTeaser(search)).toBe(false);
      expect(shouldShowMaintenancePreview(search)).toBe(false);
    }
  });
});
