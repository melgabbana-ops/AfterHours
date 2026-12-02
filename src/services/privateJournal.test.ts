import journalSource from "../AftercareJournal.tsx?raw";
// @ts-ignore Node built-ins are available in Vitest; the browser app does not import this test file.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  createPrivateJournalVault,
  deletePrivateJournalEntry,
  deletePrivateJournalVault,
  exportPrivateJournalBackup,
  hasPrivateJournalVault,
  importPrivateJournalBackup,
  loadPrivateJournalEntries,
  PRIVATE_JOURNAL_STORAGE_KEY,
  PRIVATE_JOURNAL_BACKUP_CONFLICT,
  privateJournalStorageForOwner,
  savePrivateJournalEntry,
  unlockPrivateJournalVault,
} from "./privateJournal";

const journalStyles = readFileSync(new URL("../private-journal.css", import.meta.url), "utf8");

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

describe("encrypted private journal vault", () => {
  it("auto-locks the local journal on inactivity or background and invalidates work on close", () => {
    expect(journalSource).toContain('import { bindVaultAutoLock, type VaultAutoLockReason } from "./vaultAutoLock";');
    expect(journalSource).toContain('import { flushSync } from "react-dom";');
    expect(journalSource).toContain('(reason) => flushSync(() => lock(reason)),');
    expect(journalSource).toContain('() => key !== null');
    expect(journalSource).toContain('(reason) => lock(reason)');
    expect(journalSource).toContain('useEffect(() => () => {');
    expect(journalSource).toContain('lockGeneration.current += 1;');
    expect(journalSource).toContain('"Journal automatisch vergrendeld na 5 minuten inactiviteit.');
    expect(journalSource).toContain('"Journal automatically locked after 5 minutes of inactivity.');
    expect(journalSource).toContain('"Journal automatisch vergrendeld toen de app naar de achtergrond ging.');
    expect(journalSource).toContain('if (!confirmDiscardDraft()) return; lock(); onClose();');
    expect(journalSource).toContain('setKey(null)');
    expect(journalSource).toContain('setPassphrase("")');
    expect(journalSource).toContain('setEntries([])');
    expect(journalSource).toContain('"De journal-kluis is vergrendeld."');
    expect(journalSource).toContain('aria-busy={busy}');
    expect(journalSource).toContain('className="ah-journal-delete" onClick={()=>void remove()} disabled={busy}');
  });
  it("keeps profile A and profile B independent even when each has an unlocked key", async () => {
    const backingStorage = memoryStorage();
    const profileA = privateJournalStorageForOwner("profile-a", backingStorage);
    const profileB = privateJournalStorageForOwner("profile-b", backingStorage);
    const keyA = await createPrivateJournalVault("wachtzin profiel A 2026", profileA);
    const keyB = await createPrivateJournalVault("wachtzin profiel B 2026", profileB);
    await savePrivateJournalEntry(keyA, { title: "A privé", body: "Alleen profiel A." }, undefined, profileA);
    await savePrivateJournalEntry(keyB, { title: "B privé", body: "Alleen profiel B." }, undefined, profileB);

    expect((await loadPrivateJournalEntries(keyA, profileA)).map(entry => entry.title)).toEqual(["A privé"]);
    expect((await loadPrivateJournalEntries(keyB, profileB)).map(entry => entry.title)).toEqual(["B privé"]);
    expect(backingStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBeNull();
  });

  it("isolates journal vaults by owner within the same browser storage", async () => {
    const backingStorage = memoryStorage();
    const aliceStorage = privateJournalStorageForOwner("account-alice", backingStorage);
    const bobStorage = privateJournalStorageForOwner("account-bob", backingStorage);
    const aliceKey = await createPrivateJournalVault("alice eigen wachtzin 2026", aliceStorage);
    await savePrivateJournalEntry(aliceKey, { title: "Alleen voor Alice", body: "Privé reflectie." }, undefined, aliceStorage);

    expect(hasPrivateJournalVault(aliceStorage)).toBe(true);
    expect(hasPrivateJournalVault(bobStorage)).toBe(false);
    expect(bobStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBeNull();
    await expect(loadPrivateJournalEntries(aliceKey, bobStorage)).rejects.toThrow("ontbreekt of is beschadigd");
    expect(backingStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBeNull();
  });

  it("encrypts entry text before it reaches browser storage and unlocks it again", async () => {
    const storage = memoryStorage();
    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    await savePrivateJournalEntry(key, { title: "Een rustige avond", body: "Ik voelde me gehoord en veilig." }, undefined, storage);
    const raw = storage.getItem(PRIVATE_JOURNAL_STORAGE_KEY) ?? "";
    expect(raw).not.toContain("Een rustige avond");
    expect(raw).not.toContain("Ik voelde me gehoord en veilig.");
    const unlocked = await unlockPrivateJournalVault("een lange unieke wachtzin", storage);
    const entries = await loadPrivateJournalEntries(unlocked, storage);
    expect(entries).toHaveLength(1);
    expect(entries[0].title).toBe("Een rustige avond");
    expect(entries[0].body).toBe("Ik voelde me gehoord en veilig.");
  });

  it("rejects an incorrect passphrase without revealing journal content", async () => {
    const storage = memoryStorage();
    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    await savePrivateJournalEntry(key, { title: "Privé", body: "Niet zichtbaar zonder sleutel." }, undefined, storage);
    await expect(unlockPrivateJournalVault("een totaal andere wachtzin", storage)).rejects.toThrow("Wachtzin onjuist");
  });

  it("exports ciphertext and merges a backup encrypted with a different passphrase", async () => {
    const currentStorage = memoryStorage();
    const backupStorage = memoryStorage();
    const currentKey = await createPrivateJournalVault("huidige unieke wachtzin", currentStorage);
    const backupKey = await createPrivateJournalVault("oude unieke backup wachtzin", backupStorage);
    await savePrivateJournalEntry(currentKey, { title: "Huidig", body: "Blijft behouden." }, undefined, currentStorage);
    await savePrivateJournalEntry(backupKey, { title: "Uit back-up", body: "Wordt samengevoegd." }, undefined, backupStorage);
    const backup = await exportPrivateJournalBackup(backupKey, backupStorage);
    expect(backup).not.toContain("Wordt samengevoegd.");
    await expect(importPrivateJournalBackup(currentKey, backup, "verkeerde backup wachtzin", currentStorage)).rejects.toThrow("vergrendeld");
    const imported = await importPrivateJournalBackup(currentKey, backup, "oude unieke backup wachtzin", currentStorage);
    expect(imported).toBe(1);
    const entries = await loadPrivateJournalEntries(currentKey, currentStorage);
    expect(entries.map(entry => entry.title).sort()).toEqual(["Huidig", "Uit back-up"]);
    const stored = currentStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY) ?? "";
    expect(stored).not.toContain("Blijft behouden.");
    expect(stored).not.toContain("Wordt samengevoegd.");
  });

  it("rejects a backup entry with different content at the same revision timestamp without changing the current vault", async () => {
    const currentStorage = memoryStorage();
    const backupStorage = memoryStorage();
    const passphrase = "gedeelde unieke journal wachtzin";
    const currentKey = await createPrivateJournalVault(passphrase, currentStorage);
    const original = await savePrivateJournalEntry(
      currentKey,
      { title: "Oorspronkelijk", body: "Startversie." },
      undefined,
      currentStorage,
      "2026-11-29T10:00:00.000Z",
    );
    backupStorage.setItem(PRIVATE_JOURNAL_STORAGE_KEY, currentStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY) ?? "");
    const backupKey = await unlockPrivateJournalVault(passphrase, backupStorage);
    const conflictTime = "2026-11-29T11:00:00.000Z";
    await savePrivateJournalEntry(
      currentKey,
      { title: "Huidige versie", body: "Deze tekst moet behouden blijven." },
      original.id,
      currentStorage,
      conflictTime,
      undefined,
      original.revision,
    );
    await savePrivateJournalEntry(
      backupKey,
      { title: "Back-upversie", body: "Andere tekst met dezelfde datum." },
      original.id,
      backupStorage,
      conflictTime,
      undefined,
      original.revision,
    );
    const backup = await exportPrivateJournalBackup(backupKey, backupStorage);
    const beforeImport = currentStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY);

    await expect(importPrivateJournalBackup(currentKey, backup, passphrase, currentStorage))
      .rejects.toThrow(PRIVATE_JOURNAL_BACKUP_CONFLICT);

    expect(currentStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBe(beforeImport);
    const entries = await loadPrivateJournalEntries(currentKey, currentStorage);
    expect(entries).toHaveLength(1);
    expect(entries[0].title).toBe("Huidige versie");
    expect(entries[0].body).toBe("Deze tekst moet behouden blijven.");
  });

  it("deduplicates identical backup entries with the same revision timestamp", async () => {
    const currentStorage = memoryStorage();
    const backupStorage = memoryStorage();
    const passphrase = "identieke journal backup wachtzin";
    const currentKey = await createPrivateJournalVault(passphrase, currentStorage);
    await savePrivateJournalEntry(
      currentKey,
      { title: "Gedeelde notitie", body: "Dezelfde inhoud in beide kopieën." },
      undefined,
      currentStorage,
      "2026-11-29T12:00:00.000Z",
    );
    backupStorage.setItem(PRIVATE_JOURNAL_STORAGE_KEY, currentStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY) ?? "");
    const backupKey = await unlockPrivateJournalVault(passphrase, backupStorage);
    const backup = await exportPrivateJournalBackup(backupKey, backupStorage);

    await expect(importPrivateJournalBackup(currentKey, backup, passphrase, currentStorage)).resolves.toBe(1);
    const entries = await loadPrivateJournalEntries(currentKey, currentStorage);
    expect(entries).toHaveLength(1);
    expect(entries[0].body).toBe("Dezelfde inhoud in beide kopieën.");
  });

  it("rejects a stale key even when the replacement vault has no entries", async () => {
    const originalStorage = memoryStorage();
    const replacementStorage = memoryStorage();
    const oldKey = await createPrivateJournalVault("eerste unieke wachtzin", originalStorage);
    await createPrivateJournalVault("tweede unieke wachtzin", replacementStorage);
    await expect(loadPrivateJournalEntries(oldKey, replacementStorage)).rejects.toThrow("vergrendeld");
    await expect(savePrivateJournalEntry(oldKey, { title: "Test", body: "Nooit opslaan" }, undefined, replacementStorage)).rejects.toThrow("vergrendeld");
    expect(replacementStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).not.toContain("Nooit opslaan");
  });

  it("preserves entry identity and creation date when editing, and deletes only the selected entry", async () => {
    const storage = memoryStorage();
    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    const first = await savePrivateJournalEntry(key, { title: "Eerste", body: "Tekst" }, undefined, storage, "2026-11-21T10:00:00.000Z");
    const edited = await savePrivateJournalEntry(key, { title: "Aangepast", body: "Nieuwe tekst" }, first.id, storage, "2026-11-21T11:00:00.000Z");
    expect(edited.id).toBe(first.id);
    expect(edited.createdAt).toBe(first.createdAt);
    expect(edited.updatedAt).toBe("2026-11-21T11:00:00.000Z");
    const second = await savePrivateJournalEntry(key, { title: "Tweede", body: "Nog een notitie" }, undefined, storage);
    expect(await deletePrivateJournalEntry(first.id, key, storage)).toBe(true);
    const entries = await loadPrivateJournalEntries(key, storage);
    expect(entries.map(entry => entry.id)).toEqual([second.id]);
  });

  it("requires the matching key before deleting and cancels deletion after lock", async () => {
    const storage = memoryStorage();
    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    const entry = await savePrivateJournalEntry(key, { title: "Behouden", body: "Alleen met de juiste sleutel verwijderen." }, undefined, storage);
    const otherStorage = memoryStorage();
    const wrongKey = await createPrivateJournalVault("een andere lange wachtzin", otherStorage);

    expect(await deletePrivateJournalEntry(entry.id, wrongKey, storage)).toBe(false);
    expect((await loadPrivateJournalEntries(key, storage)).map(item => item.id)).toEqual([entry.id]);
    expect(await deletePrivateJournalEntry(entry.id, key, storage, () => false)).toBe(false);
    expect((await loadPrivateJournalEntries(key, storage)).map(item => item.id)).toEqual([entry.id]);
  });

  it("preserves an existing empty or malformed storage value instead of replacing it with a new vault", async () => {
    const storage = memoryStorage();
    storage.setItem(PRIVATE_JOURNAL_STORAGE_KEY, "");
    await expect(createPrivateJournalVault("een lange unieke wachtzin", storage)).rejects.toThrow("Er bestaat al journal-opslag");
    expect(storage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBe("");

    await expect(unlockPrivateJournalVault("een lange unieke wachtzin", storage)).rejects.toThrow("ontbreekt of is beschadigd");
    expect(storage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBe("");
  });

  it("does not create or save a vault after the journal has been locked", async () => {
    const storage = memoryStorage();
    await expect(createPrivateJournalVault("een lange unieke wachtzin", storage, () => false)).rejects.toThrow("Journal vergrendeld");
    expect(storage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBeNull();

    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    await expect(savePrivateJournalEntry(
      key,
      { title: "Concept", body: "Mag niet worden opgeslagen na vergrendelen." },
      undefined,
      storage,
      "2026-11-21T12:00:00.000Z",
      () => false,
    )).rejects.toThrow("Journal vergrendeld");
    const entries = await loadPrivateJournalEntries(key, storage);
    expect(entries).toHaveLength(0);
  });

  it("rejects short passphrases and empty entries", async () => {
    const storage = memoryStorage();
    await expect(createPrivateJournalVault("kort", storage)).rejects.toThrow("minimaal 12");
    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    await expect(savePrivateJournalEntry(key, { title: " ", body: " " }, undefined, storage)).rejects.toThrow("Schrijf eerst");
    expect(hasPrivateJournalVault(storage)).toBe(true);
  });

  it("gives journal controls visible gold keyboard focus and 44px touch targets", () => {
    const focusTargets = [
      ".ah-journal-close:focus-visible",
      ".ah-journal-list-head button:focus-visible",
      ".ah-journal-list>button:focus-visible",
      ".ah-journal-primary:focus-visible",
      ".ah-journal-delete:focus-visible",
      ".ah-journal-backup-export:focus-visible",
      ".ah-journal-backup-import:focus-within",
      ".ah-journal-backup-import input:focus-visible",
      ".ah-journal-lock-row button:focus-visible",
      ".aftercare-history-note-toggle:focus-visible",
      ".ah-journal-unlock input:focus-visible",
      ".ah-journal-editor input:focus-visible",
      ".ah-journal-editor textarea:focus-visible",
      ".ah-journal-backup>input:focus-visible",
    ];
    for (const selector of focusTargets) expect(journalStyles).toContain(selector);
    expect(journalStyles).toContain("outline:2px solid #f0d49a");
    expect(journalStyles).toContain(".ah-journal-list-head button{width:44px;min-height:44px}");
    expect(journalStyles).toContain(".ah-journal-editor input{min-height:44px}");
  });

  it("reports blocked browser storage reads without attempting to initialize or overwrite a vault", async () => {
    let writes = 0;
    const blockedStorage = {
      getItem: () => { throw new Error("SecurityError"); },
      setItem: () => { writes += 1; },
      removeItem: () => undefined,
    };

    expect(hasPrivateJournalVault(blockedStorage)).toBe(false);
    await expect(createPrivateJournalVault("een lange unieke wachtzin", blockedStorage))
      .rejects.toThrow("Lokale opslag is niet toegankelijk");
    await expect(unlockPrivateJournalVault("een lange unieke wachtzin", blockedStorage))
      .rejects.toThrow("Lokale opslag is niet toegankelijk");
    expect(writes).toBe(0);
  });

  it("preserves the encrypted vault when browser storage rejects a write", async () => {
    const backingStorage = memoryStorage();
    const key = await createPrivateJournalVault("een lange unieke wachtzin", backingStorage);
    await savePrivateJournalEntry(key, { title: "Bestaande notitie", body: "Deze inhoud moet behouden blijven." }, undefined, backingStorage);
    const before = backingStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY);

    const quotaBlockedStorage = {
      getItem: (storageKey: string) => backingStorage.getItem(storageKey),
      setItem: () => { throw new Error("QuotaExceededError"); },
      removeItem: (storageKey: string) => backingStorage.removeItem(storageKey),
    };

    await expect(savePrivateJournalEntry(
      key,
      { title: "Nieuwe notitie", body: "Deze opslag wordt geweigerd." },
      undefined,
      quotaBlockedStorage,
    )).rejects.toThrow("Lokale opslag kan niet worden bijgewerkt");
    expect(backingStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBe(before);
    expect((await loadPrivateJournalEntries(key, backingStorage)).map(entry => entry.title)).toEqual(["Bestaande notitie"]);
  });


  it("serializes same-owner journal mutations with the browser Web Locks API", async () => {
    const backingStorage = memoryStorage();
    const ownerStorage = privateJournalStorageForOwner("shared-owner", backingStorage);
    const requestedNames: string[] = [];
    const pending = new Map<string, Promise<void>>();
    let active = 0;
    let maxActive = 0;

    vi.stubGlobal("navigator", {
      locks: {
        request: async (
          name: string,
          options: { mode: string },
          callback: () => Promise<unknown>,
        ) => {
          requestedNames.push(name);
          expect(options.mode).toBe("exclusive");
          const previous = pending.get(name) ?? Promise.resolve();
          let release!: () => void;
          const gate = new Promise<void>((resolve) => { release = resolve; });
          const tail = previous.then(() => gate);
          pending.set(name, tail);
          await previous;
          active += 1;
          maxActive = Math.max(maxActive, active);
          try {
            return await callback();
          } finally {
            active -= 1;
            release();
            if (pending.get(name) === tail) pending.delete(name);
          }
        },
      },
    });

    try {
      const results = await Promise.allSettled([
        createPrivateJournalVault("eerste wachtzin lang genoeg", ownerStorage),
        createPrivateJournalVault("tweede wachtzin lang genoeg", ownerStorage),
      ]);
      expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      const failure = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
      expect(failure?.reason).toBeInstanceOf(Error);
      expect((failure?.reason as Error).message).toContain("Er bestaat al journal-opslag");
      expect(requestedNames).toHaveLength(2);
      expect(requestedNames[0]).toBe(requestedNames[1]);
      expect(requestedNames[0]).toContain(encodeURIComponent("shared-owner"));
      expect(maxActive).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("requires the matching key and the owner's write lock before deleting a vault", async () => {
    const backingStorage = memoryStorage();
    const ownerStorage = privateJournalStorageForOwner("delete-owner", backingStorage);
    const key = await createPrivateJournalVault("eigen unieke journal wachtzin", ownerStorage);
    await savePrivateJournalEntry(key, { title: "Bewaren", body: "Alleen verwijderen na sleutelcontrole." }, undefined, ownerStorage);
    const wrongStorage = memoryStorage();
    const wrongKey = await createPrivateJournalVault("andere unieke wachtzin", wrongStorage);
    const lockCalls: Array<{ name: string; mode: string }> = [];

    vi.stubGlobal("navigator", {
      locks: {
        request: async (
          name: string,
          options: { mode: string },
          callback: () => Promise<unknown>,
        ) => {
          lockCalls.push({ name, mode: options.mode });
          return callback();
        },
      },
    });

    try {
      expect(await deletePrivateJournalVault(wrongKey, ownerStorage)).toBe(false);
      expect(hasPrivateJournalVault(ownerStorage)).toBe(true);
      expect(await deletePrivateJournalVault(key, ownerStorage, () => false)).toBe(false);
      expect(hasPrivateJournalVault(ownerStorage)).toBe(true);
      expect(await deletePrivateJournalVault(key, ownerStorage)).toBe(true);
      expect(hasPrivateJournalVault(ownerStorage)).toBe(false);
      expect(lockCalls).toHaveLength(3);
      expect(lockCalls.every((call) => call.name === `afterhours:private-journal-write:${PRIVATE_JOURNAL_STORAGE_KEY}:delete-owner`)).toBe(true);
      expect(lockCalls.every((call) => call.mode === "exclusive")).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not replace a vault created in another tab while deriving a new key", async () => {
    const targetStorage = memoryStorage();
    const otherTabStorage = memoryStorage();
    await createPrivateJournalVault("andere tab unieke wachtzin", otherTabStorage);
    const otherTabVault = otherTabStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY) ?? "";

    await expect(createPrivateJournalVault(
      "nieuwe tab unieke wachtzin",
      targetStorage,
      () => {
        targetStorage.setItem(PRIVATE_JOURNAL_STORAGE_KEY, otherTabVault);
        return true;
      },
    )).rejects.toThrow("gewijzigd in een ander tabblad");

    expect(targetStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBe(otherTabVault);
    expect(hasPrivateJournalVault(targetStorage)).toBe(true);
  });

  it("preserves a concurrent tab update instead of overwriting it during save", async () => {
    const storage = memoryStorage();
    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    await savePrivateJournalEntry(key, { title: "Bestaand", body: "Blijft behouden." }, undefined, storage);
    const before = storage.getItem(PRIVATE_JOURNAL_STORAGE_KEY) ?? "";
    const concurrentRaw = JSON.stringify({ ...JSON.parse(before), concurrentTabWrite: true });

    await expect(savePrivateJournalEntry(
      key,
      { title: "Nieuw", body: "Mag de andere tab niet overschrijven." },
      undefined,
      storage,
      "2026-11-29T15:00:00.000Z",
      () => {
        storage.setItem(PRIVATE_JOURNAL_STORAGE_KEY, concurrentRaw);
        return true;
      },
    )).rejects.toThrow("gewijzigd in een ander tabblad");

    expect(storage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBe(concurrentRaw);
    expect((await loadPrivateJournalEntries(key, storage)).map(entry => entry.title)).toEqual(["Bestaand"]);
  });

  it("does not overwrite concurrent journal changes while merging a backup", async () => {
    const currentStorage = memoryStorage();
    const backupStorage = memoryStorage();
    const currentKey = await createPrivateJournalVault("huidige unieke wachtzin", currentStorage);
    const backupKey = await createPrivateJournalVault("backup unieke wachtzin", backupStorage);
    await savePrivateJournalEntry(currentKey, { title: "Huidig", body: "Blijft behouden." }, undefined, currentStorage);
    await savePrivateJournalEntry(backupKey, { title: "Back-up", body: "Nog niet samenvoegen." }, undefined, backupStorage);
    const backup = await exportPrivateJournalBackup(backupKey, backupStorage);
    const before = currentStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY) ?? "";
    const concurrentRaw = JSON.stringify({ ...JSON.parse(before), concurrentTabWrite: true });

    await expect(importPrivateJournalBackup(
      currentKey,
      backup,
      "backup unieke wachtzin",
      currentStorage,
      () => {
        currentStorage.setItem(PRIVATE_JOURNAL_STORAGE_KEY, concurrentRaw);
        return true;
      },
    )).rejects.toThrow("gewijzigd in een ander tabblad");

    expect(currentStorage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBe(concurrentRaw);
    expect((await loadPrivateJournalEntries(currentKey, currentStorage)).map(entry => entry.title)).toEqual(["Huidig"]);
  });

  it("cancels a delete rather than removing entries after another tab changes the vault", async () => {
    const storage = memoryStorage();
    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    const entry = await savePrivateJournalEntry(key, { title: "Bewaren", body: "Niet verwijderen bij een gelijktijdige wijziging." }, undefined, storage);
    const before = storage.getItem(PRIVATE_JOURNAL_STORAGE_KEY) ?? "";
    const concurrentRaw = JSON.stringify({ ...JSON.parse(before), concurrentTabWrite: true });

    const deleted = await deletePrivateJournalEntry(
      entry.id,
      key,
      storage,
      () => {
        storage.setItem(PRIVATE_JOURNAL_STORAGE_KEY, concurrentRaw);
        return true;
      },
    );

    expect(deleted).toBe(false);
    expect(storage.getItem(PRIVATE_JOURNAL_STORAGE_KEY)).toBe(concurrentRaw);
    expect((await loadPrivateJournalEntries(key, storage)).map(item => item.id)).toEqual([entry.id]);
  });


  it("rejects stale edits from another tab even when both saves share the same timestamp", async () => {
    const storage = memoryStorage();
    const key = await createPrivateJournalVault("een lange unieke wachtzin", storage);
    const timestamp = "2026-11-29T16:30:00.000Z";
    const original = await savePrivateJournalEntry(
      key,
      { title: "Origineel", body: "Eerste versie." },
      undefined,
      storage,
      timestamp,
    );
    expect(original.revision).toBeTruthy();

    // Tab A saves after both tabs opened the same original revision.
    const tabA = await savePrivateJournalEntry(
      key,
      { title: "Tab A", body: "Nieuwste versie." },
      original.id,
      storage,
      timestamp,
      undefined,
      original.revision,
    );
    expect(tabA.revision).toBeTruthy();
    expect(tabA.revision).not.toBe(original.revision);

    // Tab B still holds the old revision. Matching timestamps must not let it overwrite Tab A.
    await expect(savePrivateJournalEntry(
      key,
      { title: "Tab B", body: "Verouderde tekst." },
      original.id,
      storage,
      timestamp,
      undefined,
      original.revision,
    )).rejects.toThrow("gewijzigd in een ander tabblad");

    const afterConflict = await loadPrivateJournalEntries(key, storage);
    expect(afterConflict).toHaveLength(1);
    expect(afterConflict[0].title).toBe("Tab A");
    expect(afterConflict[0].body).toBe("Nieuwste versie.");
    expect(afterConflict[0].revision).toBe(tabA.revision);

    // After reopening the latest revision, a subsequent save is accepted.
    const refreshed = await savePrivateJournalEntry(
      key,
      { title: "Tab B bijgewerkt", body: "Bewuste nieuwe versie." },
      original.id,
      storage,
      "2026-11-29T16:31:00.000Z",
      undefined,
      tabA.revision,
    );
    expect(refreshed.title).toBe("Tab B bijgewerkt");
    expect(refreshed.revision).not.toBe(tabA.revision);
    expect(journalSource).toContain("activeRevision.current = entry.revision ?? null;");
    expect(journalSource).toContain("activeRevision.current,");
  });

});
