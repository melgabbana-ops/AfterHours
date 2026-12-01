function parseInvitationTimestamp(value: string): number {
  if (typeof value !== "string" || value.trim() === "") return Number.NaN;
  return Date.parse(value.trim());
}

export type InvitationDisplayStatus = "pending" | "accepted" | "revoked" | "expired";

export function getInvitationDisplayStatus(
  invitation: { status: "pending" | "accepted" | "revoked" | "expired"; expires_at: string },
  now = Date.now(),
): InvitationDisplayStatus {
  if (invitation.status !== "pending") return invitation.status;
  const expiresAt = parseInvitationTimestamp(invitation.expires_at);
  // Fail closed: malformed timestamps must never leave a live-looking invite.
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return "expired";
  return "pending";
}

export function formatInvitationDateTime(value: string, locale: string, fallback: string): string {
  const timestamp = parseInvitationTimestamp(value);
  if (!Number.isFinite(timestamp)) return fallback;
  return new Date(timestamp).toLocaleString(locale);
}

export function formatInvitationDate(value: string, locale: string, fallback: string): string {
  const timestamp = parseInvitationTimestamp(value);
  if (!Number.isFinite(timestamp)) return fallback;
  return new Date(timestamp).toLocaleDateString(locale);
}
