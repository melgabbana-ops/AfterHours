import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readFileSync(new URL("./settings-screen.css", import.meta.url), "utf8");
const component = readFileSync(new URL("./SettingsScreen.tsx", import.meta.url), "utf8");

describe("Settings mobile layout and controls", () => {
  it("keeps language, privacy, account and safety actions as real labelled controls", () => {
    expect(component).toContain('aria-pressed={language === "nl"}');
    expect(component).toContain('aria-pressed={privacyMode}');
    expect(component).toContain('onClick={onOpenSafety}');
    expect(component).toContain('onClick={onOpenLegal}');
  });

  it("provides visible keyboard focus and minimum touch target sizing", () => {
    expect(styles).toContain(".settings-screen :where(button, a):focus-visible");
    expect(styles).toContain("min-height: 46px;");
    expect(styles).toContain("min-height: 48px;");
  });

  it("stacks settings actions and links cleanly on narrow phones", () => {
    expect(styles).toContain("@media (max-width: 700px)");
    expect(styles).toContain(".settings-screen .settings-row .settings-action");
    expect(styles).toContain("width: 100%;");
    expect(styles).toContain("@media (max-width: 360px)");
    expect(styles).toContain("grid-template-columns: minmax(0, 1fr);");
  });


  it("preserves safe-area spacing and prevents narrow-screen content overflow", () => {
    expect(styles).toContain("env(safe-area-inset-bottom)");
    expect(styles).toContain(".settings-screen .settings-row > div");
    expect(styles).toContain("min-width: 0;");
    expect(styles).toContain("overflow-wrap: anywhere;");
  });

  it("keeps reduced-motion preference detection and the explicit privacy limitation", () => {
    expect(component).toContain("prefers-reduced-motion");
    expect(component).toContain("does not replace device security or encryption");
  });
});
