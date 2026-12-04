import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const layoutFinish = readFileSync(fileURLToPath(new URL("./layout-finish.css", import.meta.url)), "utf8");

describe("screen layout finish contract", () => {
  it("keeps Missions and Daily Rituals on a shared centered content rail", () => {
    expect(layoutFinish).toContain(".app .missions-screen");
    expect(layoutFinish).toContain(".app .daily-screen");
    expect(layoutFinish).toContain("width: min(900px, 100%)");
  });

  it("keeps mission tabs and cards responsive without changing their behavior", () => {
    expect(layoutFinish).toContain(".app .mission-tabs");
    expect(layoutFinish).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(layoutFinish).toContain(".app .mission-card");
    expect(layoutFinish).toContain("@media (max-width: 360px)");
  });

  it("aligns profile sections and preserves compact avatar and name controls", () => {
    expect(layoutFinish).toContain(".app .ah-profile-screen .profile");
    expect(layoutFinish).toContain(".app .ah-profile-screen .avatar-options");
    expect(layoutFinish).toContain(".app .ah-profile-screen .name-editor input");
  });

  it("uses a four-column navigation rail that fits narrow screens", () => {
    expect(layoutFinish).toContain(".app > nav");
    expect(layoutFinish).toContain("grid-template-columns: repeat(4, minmax(0, 1fr))");
    expect(layoutFinish).toContain("env(safe-area-inset-left");
  });
});
