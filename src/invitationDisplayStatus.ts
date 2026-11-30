export type InvitationDisplayStatus = "pending" | "accepted" | "revoked" | "expired";

export function getInvitationDisplayStatus(
  invitation: { status: "pending" | "accepted" | "revoked" | "expired"; expires_at: string },
  now = Date.now(),
): InvitationDisplayStatus {
  if (invitation.status !== "pending") return invitation.status;
  const expiresAt = Date.parse(invitation.expires_at);
  // Fail closed: malformed timestamps must never leave a live-looking invite.
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return "expired";
  return "pending";
}
