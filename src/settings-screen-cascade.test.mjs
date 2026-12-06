import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readFileSync(new URL("./settings-screen.css", import.meta.url), "utf8");

describe("Settings focus cascade", () => {
  it("uses one shared visible-focus rule for both buttons and links", () => {
    expect(styles.match(/:focus-visible/g)).toHaveLength(1);
    expect(styles).toContain(".settings-screen :where(button, a):focus-visible");
    expect(styles).toMatch(/outline:\s*2px\s+solid\s+#f0d8ad\s*;/);
    expect(styles).toMatch(/outline-offset:\s*3px(?:\s*;|\s*\})//);
  });
});
