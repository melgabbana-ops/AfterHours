import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  new URL("../src/CinematicWorld.tsx", import.meta.url),
  "utf8",
);

function extract(start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  return source.slice(startIndex, endIndex);
}

const ownerEffect = extract("useLayoutEffect(() => {\n    // Clear account-scoped data before the next owner's first browser paint.", "\n  const runMutationRef");
const mediaVaultSource = readFileSync(
  new URL("../src/MediaVault.tsx", import.meta.url),
  "utf8",
);
const mediaVaultAuth = mediaVaultSource.slice(
  mediaVaultSource.indexOf("return bindVaultAuthSession"),
  mediaVaultSource.indexOf("\n  }, [handleCaptureBackground, refresh]);", mediaVaultSource.indexOf("return bindVaultAuthSession")),
);

const mediaVaultDeleteStart = mediaVaultSource.indexOf("const removeItem = async");
const mediaVaultDelete = mediaVaultSource.slice(
  mediaVaultDeleteStart,
  mediaVaultSource.indexOf("\n\n  return (", mediaVaultDeleteStart),
);

const lockVault = extract("const lockVault = useCallback", "\n\n  useLayoutEffect");
const saveVault = extract("async function saveVaultNote()", "\n  async function unlockVault");
const unlockVault = extract("async function unlockVault(", "\n  async function deleteVaultNote");
const deleteVault = extract("async function deleteVaultNote(", "\n  async function saveDominion");
const saveDominion = extract("async function saveDominion()", "\n  async function saveSensory");
const saveSensory = extract("async function saveSensory()", "\n  async function");

describe("Black Vault owner and lock-session guards", () => {
  it("invalidates pending vault work when the account changes or the vault locks", () => {
    expect(ownerEffect).toContain("vaultSessionGenerationRef.current += 1;");
    expect(lockVault).toContain("vaultSessionGenerationRef.current += 1;");
  });

  it("clears the previous media account before refreshing a changed identity", () => {
    expect(mediaVaultAuth).toContain("hasVaultAuthIdentityChanged(authUserIdRef.current, userId)");
    expect(mediaVaultAuth).toContain('handleCaptureBackground("auth")');
    expect(mediaVaultAuth).toContain("identityChanged || event === \"SIGNED_IN\"");
    const identitySwitch = mediaVaultAuth.slice(
      mediaVaultAuth.indexOf("const identityChanged"),
      mediaVaultAuth.indexOf("authUserIdRef.current = userId"),
    );
    expect(identitySwitch).toContain('handleCaptureBackground("auth")');
  });

  it("does not reveal decrypted content after a lock or account change", () => {
    expect(unlockVault).toContain("const passphrase = vaultPassphrase;");
    expect(unlockVault).toContain("const vaultAttempt = ++vaultSessionGenerationRef.current;");
    expect(unlockVault.match(/if \(!isCurrentVaultAttempt\(\)\) return;/g)?.length).toBeGreaterThanOrEqual(3);
    expect(unlockVault).toContain("if (isCurrentVaultAttempt()) {");
    expect(unlockVault).toContain("if (isCurrentVaultAttempt()) setVaultPassphrase(\"\");");
  });

  it("does not save or publish stale encrypted-note UI state after the vault locks", () => {
    expect(saveVault).toContain("const passphrase = vaultPassphrase;");
    expect(saveVault).toContain("const vaultGeneration = vaultSessionGenerationRef.current;");
    expect(saveVault.match(/if \(!isVaultAttemptCurrent\(\)\) return;/g)?.length).toBe(2);
    expect(saveVault).toContain("if (isVaultAttemptCurrent()) {");
    expect(saveVault).toContain("if (isOwnerCurrent()) {");
  });

  it("arms inactivity locking while private assignment metadata is visible", () => {
    const autoLockBinding = mediaVaultSource.slice(
      mediaVaultSource.indexOf("useEffect(() => bindVaultAutoLock"),
      mediaVaultSource.indexOf("\n  ]);", mediaVaultSource.indexOf("useEffect(() => bindVaultAutoLock")),
    );
    expect(autoLockBinding).toContain("hasPrivateMetadata: Boolean(assignmentTitle || assignmentTask)");
    expect(autoLockBinding).toContain("hasSensitiveVaultContent({");
  });

  it("rebinds the inactivity guard when assignment metadata changes", () => {
    const effectStart = mediaVaultSource.indexOf("useEffect(() => bindVaultAutoLock");
    const effectEnd = mediaVaultSource.indexOf("\n  ]);", effectStart);
    const autoLockBinding = mediaVaultSource.slice(effectStart, effectEnd);
    const dependencyList = autoLockBinding.slice(autoLockBinding.lastIndexOf("), ["));
    expect(dependencyList).toContain("assignmentTitle");
    expect(dependencyList).toContain("assignmentTask");
  });

  it("hides assignment details while the private vault is in the background", () => {
    const backgroundHandler = mediaVaultSource.slice(
      mediaVaultSource.indexOf("const handleCaptureBackground = useCallback"),
      mediaVaultSource.indexOf("const handleCaptureForeground = useCallback"),
    );
    expect(mediaVaultSource).toContain("const [isVaultBackgrounded, setIsVaultBackgrounded] = useState(false);");
    expect(backgroundHandler).toContain('setIsVaultBackgrounded(reason === "background");');
    expect(mediaVaultSource).toContain("setIsVaultBackgrounded(false);");
    expect(mediaVaultSource).toContain("{isAuthenticated&&!isVaultLocked&&!isVaultBackgrounded&&assignmentTitle&&");
  });

  it("hides active signed links before a confirmed private-file deletion starts", () => {
    const confirmationIndex = mediaVaultDelete.indexOf("if (deletingPath !== path)");
    const clearLinkIndex = mediaVaultDelete.indexOf("clearSignedUrl();");
    const deleteRequestIndex = mediaVaultDelete.indexOf("await deletePrivateMedia(path);");
    expect(confirmationIndex).toBeGreaterThanOrEqual(0);
    expect(clearLinkIndex).toBeGreaterThan(confirmationIndex);
    expect(deleteRequestIndex).toBeGreaterThan(clearLinkIndex);
  });

  it("keeps vault deletion results scoped to the account that confirmed deletion", () => {
    expect(deleteVault).toContain("const ownerId = remoteProfileId;");
    expect(deleteVault).toContain("await deleteWorldRecord(\"vault\", key, ownerId);");
    expect(deleteVault).toContain("if (!isOwnerCurrent()) return;");
    expect(deleteVault).toContain("if (isOwnerCurrent()) {");
  });

  it.each([
    ["Dominion", saveDominion],
    ["Sensory Lab", saveSensory],
  ])("does not let stale %s saves overwrite another account's mutation status", (_name, handler) => {
    expect(handler).toContain("const attempt: WorldOwnerAttempt");
    expect(handler).toContain("if (isOwnerCurrent()) setMessage(");
    expect(handler).toContain("if (isOwnerCurrent()) setBusy(false);");
    expect(handler).toContain("if (isOwnerCurrent()) setError(");
  });
});
