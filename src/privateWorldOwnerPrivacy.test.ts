import { describe, expect, it } from "vitest";
import cinematicWorldSource from "./CinematicWorld.tsx?raw";

function ownerResetLayoutEffect() {
  const start = cinematicWorldSource.indexOf(
    "useLayoutEffect(() => {\n    // Clear account-scoped data before the next owner's first browser paint."
  );
  const end = cinematicWorldSource.indexOf("}, [remoteProfileId]);", start);
  return { start, block: cinematicWorldSource.slice(start, end) };
}

describe("private world account-switch privacy", () => {
  it("clears private records and decrypted vault content before the next paint", () => {
    const { start, block } = ownerResetLayoutEffect();
    expect(start).toBeGreaterThanOrEqual(0);
    for (const statement of [
      "setRecords(EMPTY_RECORDS);",
      "setRuns([]);",
      "setExperienceInvites([]);",
      "setVaultPlain(null);",
      "setVaultPassphrase(\"\");",
      "setVaultTitle(\"\");",
      "setVaultDraft(\"\");",
    ]) {
      expect(block).toContain(statement);
    }
  });

  it("removes old invitation previews and bearer links before the next paint", () => {
    const { block } = ownerResetLayoutEffect();
    expect(block).toContain("setInvitePreview(null);");
    expect(block).toContain("setInvitePreviewLoading(false);");
    expect(block).toContain("setInviteLink(\"\");");
    expect(block).toContain("setSelectedInviteRunId(\"\");");
  });

  it("clears scene drafts and personal dynamics before loading another owner", () => {
    const { block } = ownerResetLayoutEffect();
    for (const statement of [
      "setSceneDraftReadyFor(null);",
      "setSceneDraftStorageState(\"unavailable\");",
      "sceneDraftMemoryRef.current = null;",
      "setEditingSceneKey(null);",
      "setSceneTitle(\"\");",
      "setSceneDescription(\"\");",
      "setDomHardLimits(\"\");",
      "setDomSoftLimits(\"\");",
      "setDomAftercare(\"\");",
      "setDominionLoadedFor(null);",
    ]) {
      expect(block).toContain(statement);
    }
  });

  it("clears completed scene state when the owner changes without an active run to stop", () => {
    const start = cinematicWorldSource.indexOf(
      "useLayoutEffect(() => {\n    const previousOwner = previousRemoteOwnerRef.current;"
    );
    const end = cinematicWorldSource.indexOf(
      "}, [remoteProfileId, activeRunId, runStatus, stepIndex, onSafetyStop, language]);",
      start
    );
    const block = cinematicWorldSource.slice(start, end);
    const inactiveBranch = block.slice(block.indexOf("} else {"));
    expect(start).toBeGreaterThanOrEqual(0);
    expect(inactiveBranch).toContain("setActiveScene(null);");
    expect(inactiveBranch).toContain("setActiveRunId(null);");
    expect(inactiveBranch).toContain("setInteractionLog([]);");
  });
});
