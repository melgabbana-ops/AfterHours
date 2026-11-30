import { describe, expect, it } from "vitest";
import cinematicWorldSource from "./CinematicWorld.tsx?raw";

describe("Black Vault note list accessibility", () => {
  const panelStart = cinematicWorldSource.indexOf('{tab === "vault" && (');
  const panelEnd = cinematicWorldSource.indexOf('{tab === "sensory" && (', panelStart);
  const vaultPanel = cinematicWorldSource.slice(panelStart, panelEnd);

  it("announces each encrypted note row with a non-sensitive saved timestamp", () => {
    expect(panelStart).toBeGreaterThanOrEqual(0);
    expect(panelEnd).toBeGreaterThan(panelStart);
    expect(vaultPanel).toContain('role="group" aria-label={t("Versleutelde notitie opgeslagen op " + savedAt, "Encrypted note saved on " + savedAt)}');
    expect(vaultPanel).toContain("<time dateTime={record.updated_at}>{savedAt}</time>");
  });

  it("gives unlock and delete actions distinct localized names without exposing note content", () => {
    expect(vaultPanel).toContain('aria-label={t("Notitie ontgrendelen, opgeslagen op " + savedAt, "Unlock note saved on " + savedAt)}');
    expect(vaultPanel).toContain('aria-label={t("Versleutelde notitie verwijderen, opgeslagen op " + savedAt, "Delete encrypted note saved on " + savedAt)}');
    expect(vaultPanel).not.toContain('aria-label={t("Notitie ontgrendelen: " + record.payload');
    expect(vaultPanel).not.toContain('aria-label={t("Notitie verwijderen: " + record.payload');
  });
});
