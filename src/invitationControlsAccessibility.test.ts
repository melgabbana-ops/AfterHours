import { describe, expect, it } from "vitest";
import cinematicWorldSource from "./CinematicWorld.tsx?raw";

describe("Secret Invitation accessibility and safe dates", () => {
  const panelStart = cinematicWorldSource.indexOf('{tab === "invitation" && (');
  const panelEnd = cinematicWorldSource.indexOf('{tab === "dominion" && (', panelStart);
  const invitationPanel = cinematicWorldSource.slice(panelStart, panelEnd);

  it("uses safe localized date formatting for previews, invitations and drafts", () => {
    expect(invitationPanel).toContain("formatInvitationDateTime(invitePreview.expires_at");
    expect(invitationPanel).toContain("formatInvitationDateTime(invite.expires_at");
    expect(invitationPanel).toContain("formatInvitationDateTime(invite.accepted_at");
    expect(invitationPanel).toContain("formatInvitationDate(record.updated_at");
  });

  it("gives each invitation revoke action an expiry-specific accessible name", () => {
    expect(invitationPanel).toContain('aria-label={t("Uitnodiging intrekken die verloopt op " + expiresLabel, "Revoke invitation expiring " + expiresLabel)}');
  });

  it("gives each saved invitation draft a title-specific open action", () => {
    expect(invitationPanel).toContain('aria-label={t("Uitnodigingsconcept openen: " + draftTitle, "Open invitation draft: " + draftTitle)}');
    expect(invitationPanel).toContain('role="group" aria-label={t("Uitnodigingsconcept: " + draftTitle, "Invitation draft: " + draftTitle)}');
  });

  it("labels participant progress and withdrawal controls with the scene title", () => {
    expect(invitationPanel).toContain('aria-label={t("Voortgang van " + String(run.scene_snapshot.title ?? run.scene_key), "Progress for " + String(run.scene_snapshot.title ?? run.scene_key))}');
    expect(invitationPanel).toContain('aria-label={t("Toestemming intrekken voor " + String(run.scene_snapshot.title ?? run.scene_key), "Withdraw consent for " + String(run.scene_snapshot.title ?? run.scene_key))}');
  });
});
