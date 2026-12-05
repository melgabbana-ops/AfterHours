import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("../src/layout-finish.css", import.meta.url), "utf8");
const consent = readFileSync(new URL("../src/ConsentScreen.tsx", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

describe("AFTER HOURS consent and session mobile controls", () => {
  it("keeps all four consent agreements required before confirmation", () => {
    expect(consent).toContain("const ready=checkedCount===labels.length;");
    expect(consent).toContain("disabled={!ready}");
    expect(consent).toContain("STOP betekent direct stoppen.");
    expect(consent).toContain("PAUZE betekent vertragen en opnieuw afstemmen.");
    expect(consent).toContain("Toestemming kan altijd worden ingetrokken.");
  });

  it("makes the revealed safety note visibly focused after keyboard navigation", () => {
    expect(consent).toContain('id="consent-safety-note" tabIndex={-1}');
    expect(layout).toContain(".app .consent-screen .consent-safety-note:focus");
    expect(layout).toContain("outline: 3px solid #f3d49a");
  });

  it("keeps session actions and task choices comfortably tappable", () => {
    expect(layout).toContain(".app .ah-session-screen .task-card > div button");
    expect(layout).toContain("min-height: 46px !important;");
    expect(layout).toContain(".app .ah-session-screen .actions button");
    expect(layout).toContain("min-height: 50px !important;");
    expect(layout).toContain(".app .ah-session-screen .actions button.stop");
    expect(layout).toContain("min-height: 52px !important;");
  });

  it("stacks task choices and session controls on very narrow phones", () => {
    expect(layout).toContain("@media (max-width: 360px)");
    expect(layout).toContain(".app .ah-session-screen .task-card > div");
    expect(layout).toContain(".app .ah-session-screen .actions");
    expect(layout).toContain("grid-template-columns: minmax(0, 1fr) !important;");
  });

  it("preserves the existing STOP, PAUSE and next-round control wiring", () => {
    expect(main).toContain('onClick={()=>running?pauseRound():startRound()}');
    expect(main).toContain('onClick={()=>stop()}');
    expect(main).toContain('onClick={next}');
    expect(main).toContain('if(running||state.session.status!=="paused")return;');
  });
});
