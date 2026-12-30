export type SessionCompletionOwner = {
  userId: string | null;
  profileId: string;
  sessionId: string;
};

export function isSessionCompletionOwner(
  current: SessionCompletionOwner,
  expected: SessionCompletionOwner,
): boolean {
  return current.userId === expected.userId
    && current.profileId === expected.profileId
    && current.sessionId === expected.sessionId;
}
