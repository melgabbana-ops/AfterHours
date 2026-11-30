import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const world = readFileSync(new URL("../src/CinematicWorld.tsx", import.meta.url), "utf8");
const runInvitation = world.slice(
  world.indexOf("async function createRunInvitation"),
  world.indexOf("function dismissIncomingInvitation"),
);
const draftInvitation = world.slice(
  world.indexOf("async function createInvitation"),
  world.indexOf("async function drawSpecificRitualCard"),
);

describe("invitation account isolation", () => {
  it("checks the owner and STOP state before exposing a run invitation", () => {
    expect(runInvitation).toContain("isInvitationOwnerAttemptCurrent");
    expect(runInvitation).toContain("safetyGeneration: startAttemptRef.current");
    expect(runInvitation).toContain("await refreshData(ownerId, isActionCurrent)");
    expect(runInvitation).toContain("if (!isActionCurrent())");
  });

  it("revokes a newly created invitation when its owner or STOP context becomes stale", () => {
    expect(runInvitation).toContain("revokeExperienceInvitation(invitationId, ownerId)");
    expect(runInvitation).toContain("await revokeCreatedInvitation()");
  });

  it("does not share or update a draft after its owner changes", () => {
    expect(draftInvitation).toContain("if (!isOwnerCurrent()) return;");
    expect(draftInvitation).toContain("await navigator.share");
    expect(draftInvitation).toContain("await persist(\"invitation\", key");
  });

  it("does not request or publish an invitation preview after dismissal or account change", () => {
    const previewStart = world.indexOf("const previewAttempt = {");
    const previewEnd = world.indexOf("  }, [incomingInviteToken, remoteProfileId, invitePreviewRefreshGeneration]);", previewStart);
    const previewEffect = world.slice(previewStart, previewEnd);
    expect(previewEffect).toContain("isInvitationAcceptanceAttemptCurrent");
    expect(previewEffect).toContain("incomingInviteTokenRef.current");
    expect(previewEffect.indexOf("if (!isPreviewCurrent()) return;"))
      .toBeLessThan(previewEffect.indexOf("await previewExperienceInvitation(tokenHash, remoteProfileId)"));
    expect(previewEffect.indexOf("await previewExperienceInvitation(tokenHash, remoteProfileId)"))
      .toBeLessThan(previewEffect.indexOf("if (isPreviewCurrent()) setInvitePreview(preview)"));
  });

  it("removes a dismissed one-time token from the active browser history entry", () => {
    const dismissInvitation = world.slice(
      world.indexOf("function dismissIncomingInvitation"),
      world.indexOf("async function acceptIncomingInvitation"),
    );
    expect(dismissInvitation).toContain("incomingInviteTokenRef.current = null;");
    expect(dismissInvitation).toContain("consumeInvitationTokenFromUrl(window.location.href).sanitizedUrl");
    expect(dismissInvitation).toContain('window.history.replaceState(window.history.state, "", sanitizedUrl)');
    expect(dismissInvitation.indexOf("incomingInviteTokenRef.current = null;"))
      .toBeLessThan(dismissInvitation.indexOf("window.history.replaceState"));
  });

  it("hides invitation scene details while the app is backgrounded and restores them on return", () => {
    expect(world).toContain('import { flushSync } from "react-dom";');
    expect(world).toContain('import { bindPrivatePreviewPrivacy } from "./invitationPreviewPrivacy";');
    expect(world).toContain('useLayoutEffect(() => {');
    expect(world).toContain('if (document.visibilityState !== "visible") setIsInvitationPreviewBackgrounded(true);');
    expect(world).toContain('() => {\n        // Invalidate every preview request before clearing sensitive state.\n        invitationPreviewGenerationRef.current += 1;\n        flushSync(() => {');
    expect(world).toContain('previewGeneration: invitationPreviewGenerationRef.current');
    expect(world).toContain('invitationPreviewGenerationRef.current,');
    expect(world).toContain('invitationPreviewBackgroundedRef.current = true;');
    expect(world).toContain('setInvitePreview(null);');
    expect(world).toContain('setInvitePreviewLoading(false);');
    expect(world).toContain('invitationPreviewBackgroundedRef.current = false;');
    expect(world).toContain('setIsInvitationPreviewBackgrounded(false);');
    expect(world).toContain('setInvitePreviewRefreshGeneration((generation) => generation + 1);');
    expect(world).toContain('!invitationPreviewBackgroundedRef.current');
    expect(world).toContain('useState(() => document.visibilityState !== "visible")');
    expect(world).toContain('className="cw-privacy-note" role="status" aria-live="polite"');
    expect(world).toContain('disabled={busy || !remoteProfileId || !invitePreview || invitePreviewLoading || isInvitationPreviewBackgrounded}');
  });
});
