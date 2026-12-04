import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { bindVaultAutoLock } from "./vaultAutoLock";
import { createSensoryAudioAttemptGuard, shouldStopSensoryAudio } from "./sensoryAudioAttempt";
import { isExperienceStartAttemptCurrent } from "./experienceStartAttempt";
import { isExperiencePauseAttemptCurrent } from "./experiencePauseAttempt";
import { isExperienceResumeAttemptCurrent } from "./experienceResumeAttempt";
import { validateExperienceRunSnapshot } from "./experienceRunSnapshot";
import { getExperienceStartBlockReason, shouldAutoStopRecoverableExperienceRun, shouldShowExperienceEmergencyDock } from "./experienceAccess";
import { DIRECTOR_SCENE_LIMITS, getDirectorSceneDraftMetrics, validateDirectorSceneDraft } from "./directorSceneDraft";
import { getDirectorSceneStarterSteps, hasUnsavedDirectorSceneChanges } from "./directorSceneDraftState";
import { clearDirectorSceneDraft, loadDirectorSceneDraft, saveDirectorSceneDraft, type DirectorSceneDraftStorageStatus } from "./directorSceneDraftStorage";
import { createDirectorSceneDraftMemorySnapshot, restoreDirectorSceneDraftAfterLanguageChange, type DirectorSceneDraftMemorySnapshot } from "./directorSceneDraftMemory";
import { isWorldOwnerAttemptCurrent, runWorldOwnerDeletionSequence, type WorldOwnerAttempt } from "./worldOwnerAttempt";
import { isDominionProfileVisible } from "./dominionProfileAccess";
import DominionRoleSuggestions from "./DominionRoleSuggestions";
import DirectorSceneStepsEditor from "./DirectorSceneStepsEditor";
import { isRitualDeckVisible, shouldRevealRitualDraw } from "./ritualDeckAccess";
import { getRitualCustomCards, getRitualDrawHistory } from "./ritualDeckHistory";
import { pickRoulettePrompt, type RoulettePrompt } from "./rouletteOfDesire";
import { isInvitationOwnerAttemptCurrent } from "./invitationOwnerAttempt";
import { isInvitationAcceptanceAttemptCurrent } from "./invitationAcceptanceAttempt";
import { buildInvitationDraftUrl, consumeInvitationTokenFromUrl } from "./invitationUrl";
import { bindPrivatePreviewPrivacy } from "./invitationPreviewPrivacy";
import { formatInvitationDate, formatInvitationDateTime, getInvitationDisplayStatus } from "./invitationDisplayStatus";
import {
  enqueuePendingExperienceStop,
  getPendingExperienceStopSources,
  mergePendingExperienceStopSources,
  removePendingExperienceStop,
  type PendingExperienceStop,
  type PendingExperienceStopStorage,
} from "./pendingExperienceStop";
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clapperboard, Copy,
  Download, Eye, EyeOff, LockKeyhole, Mail, Music2, Pause,
  Play, Plus, Save, Share2, ShieldCheck, Sparkles, Square, Star, Trash2,
  UnlockKeyhole, Volume2, VolumeX
} from "lucide-react";
import {
  acceptExperienceInvitation, createExperienceInvitation, createExperienceRun, previewExperienceInvitation,
  deleteExperienceRun, deleteWorldRecord, ExperienceRunDeletionBlockedError, ExperienceRunResumeRollbackError, hasActiveExperienceRuns, loadExperienceInvitations,
  loadExperienceRunStatus, loadExperienceRuns, loadWorldRecords, resumeExperienceRun, revokeExperienceInvitation,
  saveWorldRecord, updateExperienceRun, withdrawExperienceConsent,
  type ExperienceInvitation, type ExperienceInvitationPreview, type ExperienceRun, type WorldModule, type WorldRecord
} from "./services/worldRecords";
import { getKinkTestReflectionLens, type KinkTestStyle } from "./kinkTest";
import "./cinematic-experience.css";

type Props = {
  language: "nl" | "en";
  remoteProfileId: string | null;
  consentActive: boolean;
  canStartExperience: boolean;
  reflectionStyles: readonly KinkTestStyle[];
  onBack: () => void;
  onRequestConsent: () => void;
  onSafetyPause: () => void;
  onSafetyResume: () => void;
  onSafetyStop: (message?: string) => void;
  onOpenGameLibrary: () => void;
  onOpenAftercare: () => void;
  onOpenSafetyPlan: () => void;
};
type Tab = "experience" | "director" | "vault" | "sensory" | "invitation" | "dominion" | "deck" | "club";
type Scene = { key: string; title: string; description: string; steps: string[]; custom: boolean };
type ScenePayload = { title: string; description: string; steps: string[]; language: "nl" | "en"; updatedAt: string };
type RecordMap = Record<WorldModule, WorldRecord[]>;
type CheckIn = "unset" | "green" | "yellow" | "red";

function pendingExperienceStopStorages(): PendingExperienceStopStorage[] {
  const storages: PendingExperienceStopStorage[] = [];
  try { storages.push(window.localStorage); } catch { /* Storage may be disabled. */ }
  try { storages.push(window.sessionStorage); } catch { /* Try the other browser store. */ }
  return storages;
}

function queuePendingExperienceStopForOwner(runId: string, ownerId: string): boolean {
  for (const storage of pendingExperienceStopStorages()) {
    if (enqueuePendingExperienceStop(storage, runId, ownerId)) return true;
  }
  return false;
}

function getPendingExperienceStopsForOwner(ownerId: string): PendingExperienceStop[] {
  const sources = pendingExperienceStopStorages().map((storage) =>
    getPendingExperienceStopSources(storage, ownerId)
  );
  // Prefer every recovered durable marker before any in-memory fallback.
  // Within durable storage, localStorage is enumerated before sessionStorage.
  return mergePendingExperienceStopSources([
    ...sources.map((source) => source.durable),
    ...sources.map((source) => source.volatile),
  ]);
}

function clearPendingExperienceStopForOwner(runId: string, ownerId: string): void {
  for (const storage of pendingExperienceStopStorages()) {
    removePendingExperienceStop(storage, runId, ownerId);
  }
}
type PathChoice = "unset" | "steady" | "gentle" | "deepen" | "skip";

const MODULES: WorldModule[] = ["director", "vault", "dominion", "sensory", "invitation", "ritual", "club"];
const EMPTY_RECORDS: RecordMap = { director: [], vault: [], dominion: [], sensory: [], invitation: [], ritual: [], club: [] };
const BUILTIN_SCENES = [
  {
    key: "builtin:velvet-arrival",
    title: "The Velvet Arrival",
    titleEn: "The Velvet Arrival",
    description: "Een bewuste entree waarin intentie, rollen en grenzen de toon zetten.",
    descriptionEn: "A deliberate entrance where intention, roles and boundaries set the tone.",
    steps: [
      "Neem samen een moment om aan te komen. Benoem wat je vandaag hoopt te ervaren en wat je nodig hebt om je veilig te voelen.",
      "Bespreek de rollen die jullie vrijwillig willen verkennen. Iedere rol blijft optioneel en kan direct worden aangepast.",
      "Kies één kleine, vooraf besproken handeling. Vraag opnieuw om een duidelijk ja voordat je verdergaat.",
      "Rond bewust af. Benoem wat prettig was, wat anders mag en welke aftercare nu welkom is."
    ],
    stepsEn: [
      "Take a moment to arrive together. Name what you hope to experience and what helps you feel safe.",
      "Discuss the roles you both want to explore voluntarily. Every role remains optional and can be changed immediately.",
      "Choose one small, previously discussed action. Ask for a clear yes again before continuing.",
      "Close deliberately. Share what felt good, what could change and what aftercare would help now."
    ]
  },
  {
    key: "builtin:trust-protocol",
    title: "The Trust Protocol",
    titleEn: "The Trust Protocol",
    description: "Een interactieve scène rond communicatie, regie en wederzijds vertrouwen.",
    descriptionEn: "An interactive scene about communication, agency and mutual trust.",
    steps: [
      "Spreek het verbale stopwoord en een non-verbaal stopsignaal af. Test of iedereen de signalen begrijpt.",
      "Benoem harde grenzen, zachte grenzen en onderwerpen die vandaag niet aan bod komen.",
      "Wissel de leiding af in een korte, niet-risicovolle opdracht. De ander mag passen of de opdracht aanpassen.",
      "Doe een check-in zonder aannames. Luister naar het antwoord en verander het plan wanneer iemand dat vraagt."
    ],
    stepsEn: [
      "Agree on a verbal safeword and a non-verbal stop signal. Check that everyone understands them.",
      "Name hard limits, soft limits and topics that are off the table today.",
      "Take turns leading a short, low-risk prompt. The other person may pass or adapt it.",
      "Check in without assumptions. Listen and change the plan whenever someone asks."
    ]
  },
  {
    key: "builtin:afterglow",
    title: "The Afterglow",
    titleEn: "The Afterglow",
    description: "Een zachte afsluiting met ruimte voor herstel, reflectie en verbinding.",
    descriptionEn: "A gentle closing with room for recovery, reflection and connection.",
    steps: [
      "Vertraag en beëindig de scène bewust. Vraag wat de ander op dit moment nodig heeft.",
      "Kies samen passende aftercare: water, rust, warmte, praten of juist even ruimte.",
      "Deel één ding dat goed voelde en één ding dat je een volgende keer anders wilt afstemmen."
    ],
    stepsEn: [
      "Slow down and deliberately end the scene. Ask what the other person needs right now.",
      "Choose aftercare together: water, rest, warmth, conversation or some quiet space.",
      "Share one thing that felt good and one thing you would like to discuss differently next time."
    ]
  }
] as const;

const RITUAL_CARDS = [
  { id: "r01", nl: "Welke afspraak geeft jou vandaag rust?", en: "Which agreement helps you feel at ease today?" },
  { id: "r02", nl: "Welk klein gebaar helpt je om vertrouwen te voelen?", en: "What small gesture helps you feel trust?" },
  { id: "r03", nl: "Hoe wil je dat een check-in klinkt?", en: "How would you like a check-in to sound?" },
  { id: "r04", nl: "Wat zou een fijne afsluiting voor jullie zijn?", en: "What would a good closing look like for you?" },
  { id: "r05", nl: "Welke grens wil je vandaag extra helder houden?", en: "Which boundary should be especially clear today?" },
  { id: "r06", nl: "Wat betekent aandacht voor jou in deze dynamiek?", en: "What does attentiveness mean in this dynamic?" },
  { id: "r07", nl: "Welke rol voelt vandaag passend, en waarom?", en: "Which role feels right today, and why?" },
  { id: "r08", nl: "Wat heb je nodig om zonder druk nee te kunnen zeggen?", en: "What helps you say no without pressure?" }
] as const;

const MILESTONES = [
  ["first-run", "First Midnight", "Eerste ervaring bewust afgerond", "First experience consciously completed"],
  ["scene-maker", "The Director", "Eigen scène ontworpen", "Created a personal scene"],
  ["vault-keeper", "Vault Keeper", "Eerste versleutelde notitie bewaard", "Saved the first encrypted note"],
  ["sound-signature", "Sound Signature", "Eigen soundscape ingesteld", "Configured a personal soundscape"],
  ["secret-sender", "Secret Sender", "Een uitnodiging aangemaakt", "Created an invitation"],
  ["dominion-profile", "Know Thyself", "Persoonlijk dynamiekprofiel ingevuld", "Completed a personal dynamics profile"],
  ["ritual-keeper", "Ritual Keeper", "Eerste reflectiekaart getrokken", "Drew the first reflection card"]
] as const;

function sceneFromRecord(record: WorldRecord): Scene | null {
  const payload = record.payload as Partial<ScenePayload>;
  if (typeof payload.title !== "string" || !Array.isArray(payload.steps)) return null;
  const title = payload.title.trim();
  if (!title) return null;
  const steps = payload.steps
    .filter((step): step is string => typeof step === "string" && step.trim().length > 0)
    .map((step) => step.trim())
    .slice(0, 40);
  if (!steps.length) return null;
  return {
    key: record.record_key,
    title,
    description: typeof payload.description === "string" ? payload.description.trim() : "",
    steps,
    custom: true
  };
}
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function base64ToBytes(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer as ArrayBuffer;
}
async function deriveVaultKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: toArrayBuffer(salt), iterations: 210000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export default function CinematicWorld({
  language, remoteProfileId, consentActive, canStartExperience, reflectionStyles,
  onBack, onRequestConsent, onSafetyPause, onSafetyResume, onSafetyStop,
  onOpenGameLibrary, onOpenAftercare, onOpenSafetyPlan
}: Props) {
  const t = (nl: string, en: string) => language === "nl" ? nl : en;
  const reflectionLens = getKinkTestReflectionLens(reflectionStyles, language);
  const sceneDraftOwnerKey = remoteProfileId ? `${remoteProfileId}:${language}` : null;
  const [tab, setTab] = useState<Tab>(() => consumeInvitationTokenFromUrl(window.location.href).hadInviteParameter ? "invitation" : "experience");
  const [records, setRecords] = useState<RecordMap>(EMPTY_RECORDS);
  const [runs, setRuns] = useState<ExperienceRun[]>([]);
  const [experienceInvites, setExperienceInvites] = useState<ExperienceInvitation[]>([]);
  const [selectedInviteRunId, setSelectedInviteRunId] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [incomingInviteToken, setIncomingInviteToken] = useState<string | null>(() => consumeInvitationTokenFromUrl(window.location.href).token);
  const incomingInviteTokenRef = useRef(incomingInviteToken);
  incomingInviteTokenRef.current = incomingInviteToken;
  const [invitePreview, setInvitePreview] = useState<ExperienceInvitationPreview | null>(null);
  const [invitePreviewLoading, setInvitePreviewLoading] = useState(false);
  const invitationPreviewBackgroundedRef = useRef(document.visibilityState !== "visible");
  const invitationPreviewGenerationRef = useRef(0);
  const [invitePreviewRefreshGeneration, setInvitePreviewRefreshGeneration] = useState(0);
  const [isInvitationPreviewBackgrounded, setIsInvitationPreviewBackgrounded] = useState(() => document.visibilityState !== "visible");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [startPending, setStartPending] = useState(false);
  const startPendingRef = useRef(false);
  const [stopPending, setStopPending] = useState(() => Boolean(remoteProfileId && getPendingExperienceStopsForOwner(remoteProfileId).length));
  const stopPendingRef = useRef(stopPending);
  const startAttemptRef = useRef(0);
  const worldOwnerGenerationRef = useRef(0);
  const [ritualDeckLoadedFor, setRitualDeckLoadedFor] = useState<string | null>(null);
  const vaultSessionGenerationRef = useRef(0);
  const startContextRef = useRef({ remoteProfileId, consentActive, canStartExperience });
  startContextRef.current = { remoteProfileId, consentActive, canStartExperience };
  useLayoutEffect(() => {
    // Clear account-scoped data before the next owner's first browser paint.
    worldOwnerGenerationRef.current += 1;
    vaultSessionGenerationRef.current += 1;
    setRecords(EMPTY_RECORDS);
    setRuns([]);
    setExperienceInvites([]);
    setInvitePreview(null);
    setInvitePreviewLoading(false);
    setInviteLink("");
    setSelectedInviteRunId("");
    setVaultPassphrase("");
    setVaultPlain(null);
    setVaultTitle("");
    setVaultDraft("");
    setVaultMessage("");
    setDomRole("");
    setDomAddress("");
    setDomHardLimits("");
    setDomSoftLimits("");
    setDomAftercare("");
    setDominionLoadedFor(null);
    setSceneDraftReadyFor(null);
    setSceneDraftStorageState("unavailable");
    setEditingSceneKey(null);
    setSceneTitle("");
    setSceneDescription("");
    setSceneSteps(getDirectorSceneStarterSteps(language));
    sceneDraftMemoryRef.current = null;
    setInviteTitle(t("Een uitnodiging na middernacht", "A Midnight Invitation"));
    setInviteMessage(t(
      "Ik nodig je uit om samen iets nieuws te verkennen. Alleen als dit voor jou goed voelt. We bespreken vooraf grenzen, signalen en aftercare.",
      "I invite you to explore something new together. Only if it feels right to you. We will discuss boundaries, signals and aftercare first."
    ));
    setSensoryTheme("ambient");
    setSensoryVolume(0.035);
    setSoundOn(false);
    setRitualDeckLoadedFor(null);
    setBusy(false);
    setError("");
    setMessage("");
    const ownerHasPendingStop = Boolean(remoteProfileId && getPendingExperienceStopsForOwner(remoteProfileId).length);
    stopPendingRef.current = ownerHasPendingStop;
    setStopPending(ownerHasPendingStop);
    deletingSceneRef.current = false;
    setDeletingSceneKey(null);
  }, [remoteProfileId]);
  const runMutationRef = useRef<Promise<unknown> | null>(null);
  const pendingRunRef = useRef<{ runId: string; ownerId: string; currentStep: number } | null>(null);
  const resumePendingRef = useRef(false);
  const resumeStopRequestedRef = useRef(false);
  const [resumePending, setResumePending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [runConsent, setRunConsent] = useState(false);
  const [selectedSceneKey, setSelectedSceneKey] = useState<string | null>(null);
  const [resumePrepared, setResumePrepared] = useState(false);
  const [stopSignal, setStopSignal] = useState("");
  const [checkIn, setCheckIn] = useState<CheckIn>("unset");
  const [pathChoice, setPathChoice] = useState<PathChoice>("unset");
  const [lastPathChoice, setLastPathChoice] = useState<PathChoice>("unset");
  const [interactionLog, setInteractionLog] = useState<Array<{ stepIndex: number; choice: string; at: string }>>([]);
  const [activeScene, setActiveScene] = useState<Scene | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [runStatus, setRunStatus] = useState<"active" | "paused" | "completed" | null>(null);
  const activeRunOwnerRef = useRef<string | null>(null);
  const previousRemoteOwnerRef = useRef(remoteProfileId);

  useLayoutEffect(() => {
    const previousOwner = previousRemoteOwnerRef.current;
    if (previousOwner && previousOwner !== remoteProfileId) {
      const pendingRun = pendingRunRef.current;
      const runId = runStatus === "active" ? activeRunId : pendingRun?.runId ?? null;
      const ownerId = pendingRun?.ownerId ?? activeRunOwnerRef.current ?? previousOwner;
      if (runId && ownerId) {
        startAttemptRef.current += 1;
        if (resumePendingRef.current) resumeStopRequestedRef.current = true;
        const queued = queuePendingExperienceStopForOwner(runId, ownerId);
        pendingRunRef.current = null;
        activeRunOwnerRef.current = null;
        setActiveRunId(null);
        setActiveScene(null);
        setRunStatus(null);
        setRunConsent(false);
        setResumePrepared(false);
        setSelectedSceneKey(null);
        setStopSignal("");
        setCheckIn("unset");
        setPathChoice("unset");
        const notice = queued
          ? t("De actieve scène is lokaal gestopt. De serverstop wordt bevestigd zodra je opnieuw aanmeldt bij het oorspronkelijke account.", "The active scene was stopped locally. The server stop will be confirmed when you sign back into the original account.")
          : t("De actieve scène is lokaal gestopt, maar de serverstop kon niet op dit apparaat worden vastgelegd. Meld je opnieuw aan bij het oorspronkelijke account en controleer de openstaande ervaring voordat je verdergaat.", "The active scene was stopped locally, but this device could not save the server-stop retry. Sign back into the original account and verify the unfinished experience before continuing.");
        stopPendingRef.current = !queued && startContextRef.current.remoteProfileId === ownerId;
        setStopPending(stopPendingRef.current);
        setMessage(notice);
        if (!queued) setError(notice);
        onSafetyStop(notice);
      } else {
        // Completed or otherwise inactive scene UI must not cross account boundaries.
        activeRunOwnerRef.current = null;
        setActiveRunId(null);
        setActiveScene(null);
        setRunStatus(null);
        setStepIndex(0);
        setRunConsent(false);
        setResumePrepared(false);
        setSelectedSceneKey(null);
        setStopSignal("");
        setCheckIn("unset");
        setPathChoice("unset");
        setLastPathChoice("unset");
        setInteractionLog([]);
      }
    }
    previousRemoteOwnerRef.current = remoteProfileId;
  }, [remoteProfileId, activeRunId, runStatus, stepIndex, onSafetyStop, language]);

  useEffect(() => {
    const handleAuthSessionEnded = () => {
      startAttemptRef.current += 1;
      if (resumePendingRef.current) resumeStopRequestedRef.current = true;
      const pendingRun = pendingRunRef.current;
      const runId = runStatus === "active" ? activeRunId : pendingRun?.runId ?? null;
      const ownerId = pendingRun?.ownerId ?? activeRunOwnerRef.current ?? remoteProfileId;
      let notice: string | undefined;
      if (runId && ownerId) {
        const queued = queuePendingExperienceStopForOwner(runId, ownerId);
        pendingRunRef.current = null;
        activeRunOwnerRef.current = null;
        setActiveRunId(null);
        setActiveScene(null);
        setRunStatus(null);
        setRunConsent(false);
        setResumePrepared(false);
        setSelectedSceneKey(null);
        setStopSignal("");
        setCheckIn("unset");
        setPathChoice("unset");
        notice = queued
          ? t("De actieve scène is direct lokaal gestopt. De serverstop wordt bevestigd zodra je opnieuw aanmeldt bij het oorspronkelijke account.", "The active scene was stopped locally. The server stop will be confirmed when you sign back into the original account.")
          : t("De actieve scène is direct lokaal gestopt, maar de serverstop kon niet op dit apparaat worden vastgelegd. Meld je opnieuw aan bij het oorspronkelijke account en controleer de openstaande ervaring voordat je verdergaat.", "The active scene was stopped locally, but this device could not save the server-stop retry. Sign back into the original account and verify the unfinished experience before continuing.");
        stopPendingRef.current = !queued;
        setStopPending(!queued);
        if (!queued) setError(notice);
        else setMessage(notice);
      }
      onSafetyStop(notice);
    };
    window.addEventListener("afterhours:auth-session-ended", handleAuthSessionEnded);
    return () => window.removeEventListener("afterhours:auth-session-ended", handleAuthSessionEnded);
  }, [activeRunId, runStatus, remoteProfileId, stepIndex, onSafetyStop, language]);
  const [editingSceneKey, setEditingSceneKey] = useState<string | null>(null);
  const [deletingSceneKey, setDeletingSceneKey] = useState<string | null>(null);
  const deletingSceneRef = useRef(false);
  const [sceneTitle, setSceneTitle] = useState("");
  const [sceneDescription, setSceneDescription] = useState("");
  const [sceneSteps, setSceneSteps] = useState("");
  const [sceneDraftStorageState, setSceneDraftStorageState] = useState<DirectorSceneDraftStorageStatus>("unavailable");
  const [sceneDraftReadyFor, setSceneDraftReadyFor] = useState<string | null>(null);
  const sceneDraftMemoryRef = useRef<DirectorSceneDraftMemorySnapshot | null>(null);
  const previousSceneDraftContextRef = useRef({ ownerId: remoteProfileId, language });
  useLayoutEffect(() => {
    const previousContext = previousSceneDraftContextRef.current;
    const previousOwnerKey = previousContext.ownerId
      ? `${previousContext.ownerId}:${previousContext.language}`
      : null;
    if (!remoteProfileId || previousContext.ownerId !== remoteProfileId || sceneDraftReadyFor !== previousOwnerKey) return;
    sceneDraftMemoryRef.current = createDirectorSceneDraftMemorySnapshot(remoteProfileId, previousContext.language, {
      title: sceneTitle,
      description: sceneDescription,
      stepsText: sceneSteps,
      editingSceneKey,
    });
  }, [remoteProfileId, language, sceneDraftReadyFor, sceneTitle, sceneDescription, sceneSteps, editingSceneKey]);
  const [vaultPassphrase, setVaultPassphrase] = useState("");
  const [vaultTitle, setVaultTitle] = useState("");
  const [vaultDraft, setVaultDraft] = useState("");
  const [vaultPlain, setVaultPlain] = useState<{ title: string; content: string } | null>(null);
  const [vaultMessage, setVaultMessage] = useState("");
  const vaultSensitiveRef = useRef(false);
  const vaultSensitive = Boolean(vaultPassphrase || vaultPlain || vaultTitle || vaultDraft);
  vaultSensitiveRef.current = vaultSensitive;
  const lockVault = useCallback((message?: string) => {
    vaultSessionGenerationRef.current += 1;
    setVaultPassphrase("");
    setVaultPlain(null);
    setVaultTitle("");
    setVaultDraft("");
    if (message) setVaultMessage(message);
  }, []);

  useLayoutEffect(() => {
    const consumed = consumeInvitationTokenFromUrl(window.location.href);
    if (consumed.hadInviteParameter) {
      window.history.replaceState(window.history.state, "", consumed.sanitizedUrl);
    }
  }, []);

  useEffect(() => bindVaultAutoLock(
    window,
    document,
    () => vaultSensitiveRef.current,
    (reason) => lockVault(
      reason === "idle"
        ? (language === "nl" ? "Kluis automatisch vergrendeld na inactiviteit." : "Vault automatically locked after inactivity.")
        : (language === "nl" ? "Kluis automatisch vergrendeld." : "Vault automatically locked."),
    ),
  ), [vaultSensitive, language, lockVault]);

  useEffect(() => {
    if (tab === "vault" || !vaultSensitive) return;
    lockVault(language === "nl" ? "Kluis vergrendeld bij verlaten van de kluis." : "Vault locked when leaving the vault.");
  }, [tab, vaultSensitive, language, lockVault]);
  const [dominionLoadedFor, setDominionLoadedFor] = useState<string | null>(null);
  const [domRole, setDomRole] = useState("");
  const [domAddress, setDomAddress] = useState("");
  const [domHardLimits, setDomHardLimits] = useState("");
  const [domSoftLimits, setDomSoftLimits] = useState("");
  const [domAftercare, setDomAftercare] = useState("");
  const [sensoryTheme, setSensoryTheme] = useState("ambient");
  const [sensoryVolume, setSensoryVolume] = useState(0.035);
  const [soundOn, setSoundOn] = useState(false);
  const audioContext = useRef<AudioContext | null>(null);
  const masterGain = useRef<GainNode | null>(null);
  const sensoryAudioGuardRef = useRef(createSensoryAudioAttemptGuard());
  const [inviteTitle, setInviteTitle] = useState(t("Een uitnodiging na middernacht", "A Midnight Invitation"));
  const [inviteMessage, setInviteMessage] = useState(t(
    "Ik nodig je uit om samen iets nieuws te verkennen. Alleen als dit voor jou goed voelt. We bespreken vooraf grenzen, signalen en aftercare.",
    "I invite you to explore something new together. Only if it feels right to you. We will discuss boundaries, signals and aftercare first."
  ));
  const [currentCard, setCurrentCard] = useState<{ title: string; text: string; id: string } | null>(null);
  const [roulettePrompt, setRoulettePrompt] = useState<RoulettePrompt | null>(null);
  const [customCardTitle, setCustomCardTitle] = useState("");
  const [customCardText, setCustomCardText] = useState("");

  useLayoutEffect(() => {
    setCurrentCard(null);
    setRoulettePrompt(null);
    setCustomCardTitle("");
    setCustomCardText("");
  }, [remoteProfileId]);

  const scenes = useMemo<Scene[]>(() => {
    const builtIns: Scene[] = BUILTIN_SCENES.map((scene) => ({
      key: scene.key,
      title: language === "nl" ? scene.title : scene.titleEn,
      description: language === "nl" ? scene.description : scene.descriptionEn,
      steps: language === "nl" ? [...scene.steps] : [...scene.stepsEn],
      custom: false
    }));
    const custom = records.director.map(sceneFromRecord).filter((scene): scene is Scene => Boolean(scene));
    return [...custom, ...builtIns];
  }, [records.director, language]);
  const vaultRecords = records.vault;
  const ritualDeckVisible = isRitualDeckVisible(remoteProfileId, ritualDeckLoadedFor);
  const ritualRecords = ritualDeckVisible ? records.ritual : [];
  const visibleCurrentCard = ritualDeckVisible ? currentCard : null;
  const customRitualCards = getRitualCustomCards(ritualRecords);
  const ritualDrawHistory = getRitualDrawHistory(ritualRecords);
  const recoverableRun = runs.find((run) => run.user_id === remoteProfileId && (run.status === "active" || run.status === "paused")) ?? null;
  const hasPendingServerStop = stopPending || Boolean(remoteProfileId && getPendingExperienceStopsForOwner(remoteProfileId).length);
  const invitableRuns = runs.filter((run) => run.user_id === remoteProfileId && run.status === "paused");
  const joinedRuns = runs.filter((run) => run.user_id !== remoteProfileId && (run.status === "active" || run.status === "paused"));
  const selectedScene = scenes.find((scene) => scene.key === selectedSceneKey) ?? null;
  const editingScene = scenes.find((scene) => scene.key === editingSceneKey) ?? null;
  const sceneDraftDirty = hasUnsavedDirectorSceneChanges(
    { title: sceneTitle, description: sceneDescription, stepsText: sceneSteps },
    editingScene
      ? { title: editingScene.title, description: editingScene.description, stepsText: editingScene.steps.join("\n") }
      : null,
    editingSceneKey !== null
  );
  const sceneDraftMetrics = getDirectorSceneDraftMetrics({
    title: sceneTitle,
    description: sceneDescription,
    stepsText: sceneSteps,
  });

  async function refreshData(userId = remoteProfileId, isCurrent?: () => boolean) {
    if (!userId) return;
    const attempt: WorldOwnerAttempt = { ownerId: userId, generation: worldOwnerGenerationRef.current };
    const canApply = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    ) && (!isCurrent || isCurrent());
    const [director, vault, dominion, sensory, invitation, ritual, club, history, invites] = await Promise.all([
      loadWorldRecords("director", userId),
      loadWorldRecords("vault", userId),
      loadWorldRecords("dominion", userId),
      loadWorldRecords("sensory", userId),
      loadWorldRecords("invitation", userId),
      loadWorldRecords("ritual", userId),
      loadWorldRecords("club", userId),
      loadExperienceRuns(userId),
      loadExperienceInvitations(userId)
    ]);
    if (!canApply()) return;
    setRecords({ director, vault, dominion, sensory, invitation, ritual, club });
    setRitualDeckLoadedFor(userId);
    setRuns(history);
    setExperienceInvites(invites);
  }

  useEffect(() => {
    let active = true;
    const previousSceneDraftContext = previousSceneDraftContextRef.current;
    const memoryDraft = remoteProfileId && previousSceneDraftContext.ownerId === remoteProfileId
      ? restoreDirectorSceneDraftAfterLanguageChange(
        sceneDraftMemoryRef.current,
        remoteProfileId,
        previousSceneDraftContext.language,
        language,
      )
      : null;
    if (!remoteProfileId || previousSceneDraftContext.ownerId !== remoteProfileId) {
      // Never carry an in-memory draft across account changes.
      sceneDraftMemoryRef.current = null;
    }
    previousSceneDraftContextRef.current = { ownerId: remoteProfileId, language };
    setLoading(true);
    setError("");
    setSceneDraftReadyFor(null);
    const sceneDraftLoad = remoteProfileId
      ? loadDirectorSceneDraft(remoteProfileId)
      : { status: "unavailable" as const };
    const draftToRestore = memoryDraft
      ?? (sceneDraftLoad.status === "restored" ? sceneDraftLoad.draft : null);
    const draftStorageStatus: DirectorSceneDraftStorageStatus =
      memoryDraft && (sceneDraftLoad.status === "invalid" || sceneDraftLoad.status === "unavailable")
        ? "unavailable"
        : sceneDraftLoad.status;
    setSceneDraftStorageState(draftStorageStatus);
    setSceneDraftReadyFor(sceneDraftOwnerKey);
    setRecords(EMPTY_RECORDS);
    setRitualDeckLoadedFor(null);
    setRuns([]);
    setExperienceInvites([]);
    setInviteLink("");
    setSelectedInviteRunId("");
    setVaultPlain(null);
    setVaultPassphrase("");
    setVaultDraft("");
    setVaultTitle("");
    setDomRole("");
    setDomAddress("");
    setDomHardLimits("");
    setDomSoftLimits("");
    setDomAftercare("");
    setDominionLoadedFor(null);
    setRunConsent(false);
    setSelectedSceneKey(null);
    setResumePrepared(false);
    setStopSignal("");
    setCheckIn("unset");
    setPathChoice("unset");
    setLastPathChoice("unset");
    setInteractionLog([]);
    setActiveRunId(null);
    setActiveScene(null);
    setRunStatus(null);
    setEditingSceneKey(draftToRestore?.editingSceneKey ?? null);
    setDeletingSceneKey(null);
    setSceneTitle(draftToRestore?.title ?? "");
    setSceneDescription(draftToRestore?.description ?? "");
    setSceneSteps(draftToRestore?.stepsText ?? getDirectorSceneStarterSteps(language));
    setInviteTitle(t("Een uitnodiging na middernacht", "A Midnight Invitation"));
    setInviteMessage(t("Ik nodig je uit om samen iets nieuws te verkennen. Alleen als dit voor jou goed voelt. We bespreken vooraf grenzen, signalen en aftercare.", "I invite you to explore something new together. Only if it feels right to you. We will discuss boundaries, signals and aftercare first."));
    setCustomCardTitle("");
    setCustomCardText("");
    setCurrentCard(null);
    setVaultMessage("");
    setMessage(memoryDraft && (sceneDraftLoad.status === "invalid" || sceneDraftLoad.status === "unavailable")
      ? t(
        "Je scèneconcept is tijdens het wisselen van taal in deze app-sessie behouden. Tijdelijke browseropslag is niet beschikbaar.",
        "Your scene draft was preserved in this app session while changing language. Temporary browser storage is unavailable."
      )
      : draftToRestore
        ? t("Je onvoltooide scèneconcept is hersteld uit deze browsersessie.", "Your unfinished scene draft was restored from this browser session.")
        : sceneDraftLoad.status === "invalid"
          ? t("Een eerder scèneconcept kon niet veilig worden gelezen. Het is bewaard en niet overschreven. Sla je scène op of kies bewust voor een nieuw concept.", "A previous scene draft could not be read safely. It has been preserved and not overwritten. Save your scene or deliberately choose a new draft.")
          : "");
    sensoryAudioGuardRef.current.invalidate();
    const previousAudioContext = audioContext.current;
    audioContext.current = null;
    masterGain.current = null;
    setSoundOn(false);
    if (previousAudioContext) void previousAudioContext.close().catch(() => {});
    if (!remoteProfileId) {
      setLoading(false);
      setError(t("Meld je aan om deze privéruimtes veilig aan je AFTER HOURS-account te koppelen.", "Sign in to securely connect these private spaces to your AFTER HOURS account."));
      return () => { active = false; };
    }
    const load = async () => {
      try {
        const [director, vault, dominion, sensory, invitation, ritual, club, history, invites] = await Promise.all([
          loadWorldRecords("director", remoteProfileId),
          loadWorldRecords("vault", remoteProfileId),
          loadWorldRecords("dominion", remoteProfileId),
          loadWorldRecords("sensory", remoteProfileId),
          loadWorldRecords("invitation", remoteProfileId),
          loadWorldRecords("ritual", remoteProfileId),
          loadWorldRecords("club", remoteProfileId),
          loadExperienceRuns(remoteProfileId),
          loadExperienceInvitations(remoteProfileId)
        ]);
        if (!active) return;
        const pendingStops = getPendingExperienceStopsForOwner(remoteProfileId);
        const stoppedRunIds = new Set<string>();
        let pendingStopFailed = false;
        if (pendingStops.length) {
          stopPendingRef.current = true;
          setStopPending(true);
          setMessage(t(
            "Een eerdere STOP wacht op serverbevestiging. Nieuwe scènes blijven geblokkeerd terwijl de serverstatus wordt gecontroleerd.",
            "A previous STOP is awaiting server confirmation. New scenes remain blocked while the server state is checked."
          ));
          for (const pending of pendingStops) {
            if (!active) return;
            const knownRun = history.find((run) => run.id === pending.runId);
            if (knownRun && ["ready", "completed", "stopped"].includes(knownRun.status)) {
              clearPendingExperienceStopForOwner(pending.runId, remoteProfileId);
              if (knownRun.status === "stopped") stoppedRunIds.add(pending.runId);
              continue;
            }
            try {
              await withdrawExperienceConsent(pending.runId, remoteProfileId);
              stoppedRunIds.add(pending.runId);
              clearPendingExperienceStopForOwner(pending.runId, remoteProfileId);
            } catch {
              try {
                await updateExperienceRun({
                  runId: pending.runId,
                  expectedUserId: remoteProfileId,
                  status: "stopped",
                  currentStep: 0
                });
                stoppedRunIds.add(pending.runId);
                clearPendingExperienceStopForOwner(pending.runId, remoteProfileId);
              } catch {
                try {
                  const latestRun = await loadExperienceRunStatus(pending.runId, remoteProfileId);
                  if (latestRun && ["ready", "completed", "stopped"].includes(latestRun.status)) {
                    clearPendingExperienceStopForOwner(pending.runId, remoteProfileId);
                    if (latestRun.status === "stopped") stoppedRunIds.add(pending.runId);
                  } else {
                    pendingStopFailed = true;
                  }
                } catch {
                  pendingStopFailed = true;
                }
              }
            }
          }
          if (!active) return;
          stopPendingRef.current = pendingStopFailed;
          setStopPending(pendingStopFailed);
          if (pendingStopFailed) {
            setMessage("");
            setError(t("Een eerdere STOP is lokaal bewaard, maar de server heeft de stop nog niet bevestigd. Start geen nieuwe scène; controleer je verbinding en probeer opnieuw.", "A previous STOP is saved locally, but the server has not confirmed it. Do not start a new scene; check your connection and try again."));
          } else {
            setMessage(t("De eerdere STOP is op de server bevestigd. Er wordt niets automatisch hervat.", "The earlier STOP is confirmed by the server. Nothing will resume automatically."));
          }
        }
        const dominionProfile = dominion.find((record) => record.record_key === "profile");
        const dominionPayload = dominionProfile?.payload;
        setDomRole(typeof dominionPayload?.role === "string" ? dominionPayload.role : "");
        setDomAddress(typeof dominionPayload?.address === "string" ? dominionPayload.address : "");
        setDomHardLimits(typeof dominionPayload?.hardLimits === "string" ? dominionPayload.hardLimits : "");
        setDomSoftLimits(typeof dominionPayload?.softLimits === "string" ? dominionPayload.softLimits : "");
        setDomAftercare(typeof dominionPayload?.aftercare === "string" ? dominionPayload.aftercare : "");
        setDominionLoadedFor(remoteProfileId);
        setRecords({ director, vault, dominion, sensory, invitation, ritual, club });
        setRitualDeckLoadedFor(remoteProfileId);
        setRuns(history.map((run) => stoppedRunIds.has(run.id) ? { ...run, status: "stopped" as const } : run));
        setExperienceInvites(invites);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : t("Privégegevens konden niet worden geladen.", "Private data could not be loaded."));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [remoteProfileId, language]);

  useEffect(() => {
    if (!remoteProfileId || !sceneDraftOwnerKey || sceneDraftReadyFor !== sceneDraftOwnerKey) return;
    if (sceneDraftStorageState === "invalid") return;

    if (!sceneDraftDirty) {
      if (sceneDraftStorageState === "restored" || sceneDraftStorageState === "saved") {
        setSceneDraftStorageState(clearDirectorSceneDraft(remoteProfileId) ? "empty" : "unavailable");
      }
      return;
    }

    const saved = saveDirectorSceneDraft(remoteProfileId, {
      title: sceneTitle,
      description: sceneDescription,
      stepsText: sceneSteps,
      editingSceneKey,
    });
    setSceneDraftStorageState(saved ? "saved" : "unavailable");
  }, [remoteProfileId, sceneDraftOwnerKey, sceneDraftReadyFor, sceneDraftStorageState, sceneDraftDirty, sceneTitle, sceneDescription, sceneSteps, editingSceneKey]);

  useLayoutEffect(() => {
    // Close the render-to-effect race: hide before the browser can paint a
    // private invitation preview if the page backgrounded during mounting.
    if (document.visibilityState !== "visible") setIsInvitationPreviewBackgrounded(true);
    return bindPrivatePreviewPrivacy(
      window,
      document,
      () => {
        // Invalidate every preview request before clearing sensitive state.
        invitationPreviewGenerationRef.current += 1;
        flushSync(() => {
        invitationPreviewBackgroundedRef.current = true;
        setIsInvitationPreviewBackgrounded(true);
        // Remove private preview content from React state as soon as the page
        // leaves the foreground, not merely from the rendered DOM.
        setInvitePreview(null);
        setInvitePreviewLoading(false);
        });
      },
      () => {
        invitationPreviewBackgroundedRef.current = false;
        setIsInvitationPreviewBackgrounded(false);
        // A preview cleared while hidden must be fetched again after return.
        if (incomingInviteTokenRef.current) {
          setInvitePreviewRefreshGeneration((generation) => generation + 1);
        }
      },
    );
  }, []);

  useEffect(() => {
    let active = true;
    if (!incomingInviteToken || !remoteProfileId || invitationPreviewBackgroundedRef.current) {
      setInvitePreview(null);
      setInvitePreviewLoading(false);
      return () => { active = false; };
    }
    const previewAttempt = {
      ownerId: remoteProfileId,
      generation: worldOwnerGenerationRef.current,
      token: incomingInviteToken,
      previewGeneration: invitationPreviewGenerationRef.current,
    };
    const isPreviewCurrent = () => active
      && !invitationPreviewBackgroundedRef.current
      && isInvitationAcceptanceAttemptCurrent(
        previewAttempt,
        startContextRef.current.remoteProfileId,
        worldOwnerGenerationRef.current,
        incomingInviteTokenRef.current,
        invitationPreviewGenerationRef.current,
      );
    const loadPreview = async () => {
      setInvitePreviewLoading(true);
      setInvitePreview(null);
      try {
        if (!/^[a-f0-9]{64}$/i.test(incomingInviteToken)) throw new Error(t("Deze uitnodigingslink is ongeldig.", "This invitation link is invalid."));
        const tokenBytes = new Uint8Array(incomingInviteToken.match(/.{1,2}/g)!.map((byte) => Number.parseInt(byte, 16)));
        const digest = await crypto.subtle.digest("SHA-256", tokenBytes);
        const tokenHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
        // Closing the invitation or changing accounts while hashing must prevent
        // the preview RPC from being sent with a token the user has dismissed.
        if (!isPreviewCurrent()) return;
        const preview = await previewExperienceInvitation(tokenHash, remoteProfileId);
        if (isPreviewCurrent()) setInvitePreview(preview);
      } catch (cause) {
        if (isPreviewCurrent()) setError(cause instanceof Error ? cause.message : t("De uitnodiging kan niet worden bekeken.", "The invitation could not be previewed."));
      } finally {
        if (isPreviewCurrent()) setInvitePreviewLoading(false);
      }
    };
    void loadPreview();
    return () => { active = false; };
  }, [incomingInviteToken, remoteProfileId, invitePreviewRefreshGeneration]);

  useEffect(() => {
    const profile = records.dominion.find((record) => record.record_key === "profile");
    const payload = profile?.payload;
    setDomRole(typeof payload?.role === "string" ? payload.role : "");
    setDomAddress(typeof payload?.address === "string" ? payload.address : "");
    setDomHardLimits(typeof payload?.hardLimits === "string" ? payload.hardLimits : "");
    setDomSoftLimits(typeof payload?.softLimits === "string" ? payload.softLimits : "");
    setDomAftercare(typeof payload?.aftercare === "string" ? payload.aftercare : "");
  }, [records.dominion]);

  useEffect(() => {
    const preferences = records.sensory.find((record) => record.record_key === "preferences");
    if (!preferences) return;
    setSensoryTheme(preferences.payload.theme === "rain" || preferences.payload.theme === "noir" ? String(preferences.payload.theme) : "ambient");
    const volume = Number(preferences.payload.volume);
    if (Number.isFinite(volume)) setSensoryVolume(Math.max(0.005, Math.min(0.12, volume)));
  }, [records.sensory]);

  useEffect(() => {
    if (!consentActive) {
      // Invalidate a start that is still waiting for its server response.
      startAttemptRef.current += 1;
      if (resumePendingRef.current) void stopScene(true);
      else if (runStatus === "active" && activeRunId) void stopScene(true);
    }
  }, [consentActive, runStatus, activeRunId]);

  useEffect(() => {
    if (!recoverableRun || !shouldAutoStopRecoverableExperienceRun({
      consentActive,
      stopPending,
      recoverableRunId: recoverableRun.id,
      recoverableRunStatus: recoverableRun.status === "active" || recoverableRun.status === "paused" ? recoverableRun.status : null,
    })) return;
    void stopRecoverableRun(recoverableRun);
  }, [consentActive, stopPending, recoverableRun?.id, recoverableRun?.status, remoteProfileId]);

  useEffect(() => () => {
    sensoryAudioGuardRef.current.invalidate();
    const context = audioContext.current;
    audioContext.current = null;
    masterGain.current = null;
    if (context) void context.close().catch(() => {});
  }, []);

  async function persist(module: WorldModule, key: string, payload: Record<string, unknown>, milestone?: string) {
    const ownerId = remoteProfileId;
    if (!ownerId) throw new Error(t("Meld je eerst aan om veilig op te slaan.", "Sign in first to save securely."));
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    const saved = await saveWorldRecord(module, key, payload, ownerId);
    if (!isOwnerCurrent()) return saved;
    setRecords((current) => ({
      ...current,
      [module]: [saved, ...current[module].filter((record) => record.record_key !== key)]
    }));
    if (milestone) {
      const definition = MILESTONES.find((item) => item[0] === milestone);
      if (definition) {
        if (!isOwnerCurrent()) return saved;
        const recordKey = "milestone:" + milestone;
        const badge = await saveWorldRecord("club", recordKey, {
          title: language === "nl" ? definition[2] : definition[3],
          unlockedAt: new Date().toISOString()
        }, ownerId);
        if (!isOwnerCurrent()) return saved;
        setRecords((current) => ({
          ...current,
          club: [badge, ...current.club.filter((record) => record.record_key !== recordKey)]
        }));
      }
    }
    return saved;
  }

  function requestStartAccess() {
    const pendingServerStop = stopPending || stopPendingRef.current
      || Boolean(remoteProfileId && getPendingExperienceStopsForOwner(remoteProfileId).length);
    const blockReason = getExperienceStartBlockReason({
      stopPending: pendingServerStop,
      consentActive,
      canStartExperience,
    });
    if (blockReason === "stop-pending") {
      setMessage(t(
        "Een eerdere STOP wacht op serverbevestiging. Start geen nieuwe scène voordat deze is bevestigd.",
        "A previous STOP is awaiting server confirmation. Do not start another scene until it is confirmed."
      ));
      return false;
    }
    if (blockReason) {
      onRequestConsent();
      setMessage(t("Controleer eerst je account en de algemene consentstatus.", "Review your account and app consent status first."));
      return false;
    }
    if (!runConsent || stopSignal.trim().length < 2) {
      setMessage(t("Bevestig je toestemming voor deze specifieke scène en vul je afgesproken stopsignaal in.", "Confirm consent for this specific scene and enter your agreed stop signal."));
      return false;
    }
    return true;
  }

  async function startScene(scene: Scene) {
    if (startPendingRef.current) return;
    setError("");
    setMessage("");
    if (!requestStartAccess()) return;
    if (!remoteProfileId) { onRequestConsent(); return; }
    const attempt = { id: ++startAttemptRef.current, ownerId: remoteProfileId };
    startPendingRef.current = true;
    setStartPending(true);
    setBusy(true);
    try {
      const snapshot = { sceneKey: scene.key, title: scene.title, description: scene.description, steps: scene.steps };
      const runId = await createExperienceRun({
        sceneKey: scene.key,
        sceneSnapshot: snapshot,
        totalSteps: scene.steps.length,
        expectedUserId: attempt.ownerId
      });

      // Consent, account state, navigation or STOP may change while the
      // database request is in flight. Never resurrect a cancelled scene.
      if (!isExperienceStartAttemptCurrent(attempt, {
        currentAttemptId: startAttemptRef.current,
        currentOwnerId: startContextRef.current.remoteProfileId,
        consentActive: startContextRef.current.consentActive,
        canStartExperience: startContextRef.current.canStartExperience,
        stopPending: stopPendingRef.current
      })) {
        try {
          await withdrawExperienceConsent(runId, attempt.ownerId);
        } catch {
          // Keep a fallback for installations where the withdrawal RPC is
          // temporarily unavailable. updateExperienceRun also confirms the
          // stopped row and revokes the owner's consent.
          try {
            await updateExperienceRun({
              runId,
              expectedUserId: attempt.ownerId,
              status: "stopped",
              currentStep: 0
            });
          } catch {
            const queued = queuePendingExperienceStopForOwner(runId, attempt.ownerId);
            const shouldBlockOwner = startContextRef.current.remoteProfileId === attempt.ownerId;
            stopPendingRef.current = shouldBlockOwner;
            setStopPending(shouldBlockOwner);
            setError(queued
              ? t("De start is geannuleerd. De serverstop is lokaal opgeslagen en wordt opnieuw bevestigd zodra je bij het oorspronkelijke account bent aangemeld.", "The start was cancelled. The server stop is saved locally and will be retried when you sign into the original account.")
              : t("De start is geannuleerd, maar de serverstop kon niet worden bevestigd of lokaal worden opgeslagen. Meld je opnieuw aan bij het oorspronkelijke account en controleer de openstaande ervaring.", "The start was cancelled, but the server stop could not be confirmed or saved locally. Sign back into the original account and verify the unfinished experience."));
            return;
          }
        }
        clearPendingExperienceStopForOwner(runId, attempt.ownerId);
        setMessage(t(
          "De start is geannuleerd omdat toestemming, account of STOP-status veranderde. De serverstop is bevestigd.",
          "The start was cancelled because consent, account, or STOP state changed. The server stop is confirmed."
        ));
        return;
      }

      activeRunOwnerRef.current = attempt.ownerId;
      setActiveScene(scene);
      setActiveRunId(runId);
      setStepIndex(0);
      setRunStatus("active");
      setCheckIn("unset");
      setPathChoice("unset");
      setLastPathChoice("unset");
      setInteractionLog([]);
      setRunConsent(false);
      setSelectedSceneKey(null);
      setResumePrepared(false);
      setStopSignal("");
      await refreshData();
      setMessage(t("Je scène is gestart. Je toestemming is voor deze run vastgelegd.", "Your scene has started. Your consent for this run has been recorded."));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("De scène kon niet veilig worden gestart.", "The scene could not be started safely."));
    } finally {
      startPendingRef.current = false;
      setStartPending(false);
      setBusy(false);
    }
  }

  async function resumeScene(run: ExperienceRun) {
    if (resumePendingRef.current) return;
    setError("");
    setMessage("");
    if (!requestStartAccess()) return;
    const ownerId = remoteProfileId;
    if (!ownerId) { onRequestConsent(); return; }
    const resumeValidation = validateExperienceRunSnapshot({
      sceneKey: run.scene_key,
      sceneSnapshot: run.scene_snapshot,
      currentStep: run.current_step,
      totalSteps: run.total_steps
    });
    if (!resumeValidation.ok) {
      const messages = {
        "invalid-snapshot": [
          "De opgeslagen scène bevat ongeldige gegevens en kan niet veilig worden hervat.",
          "The saved scene contains invalid data and cannot be resumed safely."
        ],
        "invalid-step-count": [
          "Het aantal opgeslagen scènefases klopt niet. De scène blijft gepauzeerd.",
          "The saved scene step count does not match. The scene remains paused."
        ],
        "invalid-progress": [
          "De opgeslagen voortgang is ongeldig. De scène blijft gepauzeerd.",
          "The saved progress is invalid. The scene remains paused."
        ]
      } as const;
      const [nl, en] = messages[resumeValidation.reason];
      setError(t(nl, en));
      return;
    }
    const { scene, currentStep } = resumeValidation.value;

    const attempt = { id: ++startAttemptRef.current, ownerId, runId: run.id };
    pendingRunRef.current = { runId: run.id, ownerId, currentStep: run.current_step };
    resumePendingRef.current = true;
    resumeStopRequestedRef.current = false;
    setResumePending(true);
    setBusy(true);
    try {
      await resumeExperienceRun({ runId: run.id, expectedUserId: ownerId, currentStep: run.current_step });

      // A resume can finish after STOP, consent withdrawal, account switching or
      // navigation. Never expose a scene whose original safety context is stale.
      if (!isExperienceResumeAttemptCurrent(attempt, {
        currentAttemptId: startAttemptRef.current,
        currentOwnerId: startContextRef.current.remoteProfileId,
        consentActive: startContextRef.current.consentActive,
        canStartExperience: startContextRef.current.canStartExperience,
        stopPending: stopPendingRef.current,
        pendingRunId: pendingRunRef.current?.runId ?? null
      })) {
        // If STOP already owns this run, its in-flight atomic withdrawal is
        // responsible for the server state. Otherwise cancel this late resume.
        if (!resumeStopRequestedRef.current) {
          stopPendingRef.current = true;
          setStopPending(true);
          let serverConfirmed = false;
          try {
            await withdrawExperienceConsent(run.id, ownerId);
            serverConfirmed = true;
          } catch {
            try {
              await updateExperienceRun({
                runId: run.id,
                expectedUserId: ownerId,
                status: "stopped",
                currentStep: run.current_step
              });
              serverConfirmed = true;
            } catch {
              try {
                const latestRun = await loadExperienceRunStatus(run.id, ownerId);
                serverConfirmed = latestRun?.status === "stopped";
              } catch {
                // Keep the client fail-closed when the server state cannot be verified.
              }
            }
          }

          if (serverConfirmed) {
            clearPendingExperienceStopForOwner(run.id, ownerId);
            stopPendingRef.current = false;
            setStopPending(false);
            try { await refreshData(ownerId); } catch { /* STOP must not depend on history refresh. */ }
            setMessage(t(
              "Hervatten is geannuleerd omdat account, toestemming, navigatie of STOP veranderde. De serverstop is bevestigd.",
              "Resume was cancelled because account, consent, navigation or STOP changed. The server stop is confirmed."
            ));
          } else {
            const queued = queuePendingExperienceStopForOwner(run.id, ownerId);
            const shouldBlockOwner = startContextRef.current.remoteProfileId === ownerId;
            stopPendingRef.current = shouldBlockOwner;
            setStopPending(shouldBlockOwner);
            setError(queued
              ? t("Hervatten is geannuleerd. De serverstop is lokaal opgeslagen en wordt opnieuw bevestigd bij het oorspronkelijke account.", "Resume was cancelled. The server stop is saved locally and will be retried under the original account.")
              : t("Hervatten is geannuleerd, maar de serverstop kon niet worden bevestigd of lokaal worden opgeslagen. Meld je opnieuw aan bij het oorspronkelijke account en controleer de openstaande ervaring.", "Resume was cancelled, but the server stop could not be confirmed or saved locally. Sign back into the original account and verify the unfinished experience."));
          }
        }
        return;
      }

      pendingRunRef.current = null;
      resumePendingRef.current = false;
      setResumePending(false);
      activeRunOwnerRef.current = ownerId;
      setActiveScene(scene);
      setActiveRunId(run.id);
      setStepIndex(currentStep);
      setRunStatus("active");
      setCheckIn("unset");
      setPathChoice("unset");
      setInteractionLog(run.interaction_log ?? []);
      setLastPathChoice((run.interaction_log?.[run.interaction_log.length - 1]?.choice as PathChoice) ?? "unset");
      setRunConsent(false);
      setResumePrepared(false);
      setSelectedSceneKey(null);
      setStopSignal("");
      await refreshData();
      onSafetyResume();
      setMessage(t("De scène is hervat na een nieuwe consentbevestiging.", "The scene resumed after fresh consent confirmation."));
    } catch (cause) {
      if (!resumeStopRequestedRef.current) {
        if (cause instanceof ExperienceRunResumeRollbackError) {
          const queued = queuePendingExperienceStopForOwner(run.id, ownerId);
          const shouldBlockOwner = startContextRef.current.remoteProfileId === ownerId;
          stopPendingRef.current = shouldBlockOwner;
          setStopPending(shouldBlockOwner);
          setError(queued
            ? t("De scène blijft gepauzeerd. De intrekking is lokaal opgeslagen en wordt opnieuw bevestigd; start geen nieuwe scène voordat de status is gecontroleerd.", "The scene remains paused. Revocation is saved locally and will be retried; do not start another scene until the state is verified.")
            : t("De scène blijft gepauzeerd, maar de serverintrekking kon niet worden bevestigd of lokaal worden opgeslagen. Start niet opnieuw; meld je opnieuw aan bij het oorspronkelijke account en controleer de status.", "The scene remains paused, but server revocation could not be confirmed or saved locally. Do not restart; sign back into the original account and verify the state."));
        } else {
          setError(cause instanceof Error ? cause.message : t("Hervatten is niet gelukt.", "Could not resume the scene."));
        }
      }
    } finally {
      if (pendingRunRef.current?.runId === run.id && pendingRunRef.current.ownerId === ownerId) {
        pendingRunRef.current = null;
      }
      resumePendingRef.current = false;
      setResumePending(false);
      setBusy(false);
    }
  }

  async function pauseScene() {
    if (!activeRunId || !remoteProfileId || stopPendingRef.current || stopPending) return;
    const attempt = { id: startAttemptRef.current, ownerId: remoteProfileId, runId: activeRunId };
    const isCurrentPause = () => isExperiencePauseAttemptCurrent(attempt, {
      currentAttemptId: startAttemptRef.current,
      currentOwnerId: startContextRef.current.remoteProfileId,
      consentActive: startContextRef.current.consentActive,
      canStartExperience: startContextRef.current.canStartExperience,
      stopPending: stopPendingRef.current,
      currentRunId: activeRunId
    });
    setBusy(true);
    const mutation = updateExperienceRun({
      runId: attempt.runId,
      expectedUserId: attempt.ownerId,
      status: "paused",
      currentStep: stepIndex
    });
    runMutationRef.current = mutation;
    try {
      await mutation;
      if (!isCurrentPause()) return;
      setRuns((current) => current.map((run) => run.id === attempt.runId
        ? { ...run, status: "paused" as const, current_step: stepIndex }
        : run
      ));
      setCheckIn("unset");
      setPathChoice("unset");
      setRunConsent(false);
      setResumePrepared(false);
      setStopSignal("");
      onSafetyPause();
      activeRunOwnerRef.current = null;
      setActiveRunId(null);
      setActiveScene(null);
      setRunStatus(null);
      setMessage(t("Gepauzeerd en veilig opgeslagen. Je kunt hervatten vanuit Openstaande ervaring, met een nieuwe check-in en consent.", "Paused and safely saved. You can resume from Unfinished experience with a fresh check-in and consent."));
      try {
        await refreshData(attempt.ownerId, isCurrentPause);
        if (!isCurrentPause()) return;
      } catch {
        if (!isCurrentPause()) return;
        setMessage(t("De scène is lokaal afgesloten en blijft gepauzeerd. Controleer je verbinding voordat je hervat.", "The scene is closed locally and remains paused. Check your connection before resuming."));
      }
    } catch {
      if (!isCurrentPause()) return;
      // A failed pause can leave the run paused while its consent write failed.
      // Revoke this run's consent and stop it atomically instead of only stopping the app timer.
      await stopScene();
      if (!stopPendingRef.current) {
        setMessage(t(
          "De pauze kon niet veilig worden bevestigd. De scène is daarom gestopt. Bevestig opnieuw consent voordat je opnieuw begint.",
          "The pause could not be safely confirmed. The scene has been stopped. Confirm consent again before starting another scene."
        ));
      }
    } finally {
      if (runMutationRef.current === mutation) runMutationRef.current = null;
      setBusy(false);
    }
  }

  async function stopScene(fromConsentChange = false) {
    if (stopPendingRef.current) return;
    startAttemptRef.current += 1;
    stopPendingRef.current = true;
    setStopPending(true);
    setError("");

    const pendingRun = pendingRunRef.current;
    if (resumePendingRef.current && pendingRun) resumeStopRequestedRef.current = true;
    const activeSceneRun = Boolean(
      activeRunId && activeScene && (runStatus === "active" || runStatus === "paused"),
    );
    const runId = activeSceneRun ? activeRunId : pendingRun?.runId ?? activeRunId ?? null;
    const userId = pendingRun?.ownerId ?? activeRunOwnerRef.current ?? remoteProfileId;
    const currentStep = activeSceneRun ? stepIndex : pendingRun?.currentStep ?? stepIndex;
    if (runId && userId) pendingRunRef.current = { runId, ownerId: userId, currentStep };
    activeRunOwnerRef.current = null;
    let serverConfirmed = !runId;

    // STOP is local and immediate. Dispatch the atomic withdrawal RPC without
    // waiting for an in-flight mutation. The database row lock serializes STOP
    // with progress/pause writes, and those writes require status = 'active':
    // if STOP wins the lock, stale writes fail; if a write wins, STOP follows
    // it and remains the final state.
    setRunStatus(null);
    setActiveRunId(null);
    setActiveScene(null);
    setRunConsent(false);
    setResumePrepared(false);
    setSelectedSceneKey(null);
    setStopSignal("");
    setCheckIn("unset");
    setPathChoice("unset");
    onSafetyStop();
    if (!fromConsentChange) {
      setMessage(t("STOP is direct uitgevoerd. De serverstatus wordt bevestigd.", "STOP has been applied immediately. Confirming the server state."));
    }

    try {
      if (runId && userId) {
        try {
          // The existing RPC locks the run and revokes consent in the same
          // transaction as stopping it.
          await withdrawExperienceConsent(runId, userId);
          serverConfirmed = true;
        } catch {
          // Keep a guarded fallback for accounts whose consent row was already
          // revoked by a prior safety transition.
          try {
            await updateExperienceRun({
              runId,
              expectedUserId: userId,
              status: "stopped",
              currentStep
            });
            serverConfirmed = true;
          } catch {
            // The local scene is already stopped. Keep a retry marker for the original owner.
          }
        }

        if (serverConfirmed) {
          clearPendingExperienceStopForOwner(runId, userId);
          setRuns((current) => current.map((run) => run.id === runId ? { ...run, status: "stopped" as const } : run));
        } else {
          const queued = queuePendingExperienceStopForOwner(runId, userId);
          setError(queued
            ? t("STOP is direct uitgevoerd. De serverbevestiging is nog niet binnen; de herhaling is opgeslagen voor het oorspronkelijke account. Blijf gestopt.", "STOP was applied immediately. Server confirmation is still pending; a retry is saved for the original account. Stay stopped.")
            : t("STOP is direct uitgevoerd, maar de server kon de stop niet bevestigen en de herhaling kon niet lokaal worden opgeslagen. Meld je opnieuw aan bij het oorspronkelijke account en controleer de openstaande ervaring.", "STOP was applied immediately, but the server could not confirm it and the retry could not be saved locally. Sign back into the original account and verify the unfinished experience."));
        }
        try {
          await refreshData(userId);
        } catch {
          // The local scene is already stopped; stale history must not block STOP.
        }
      } else if (runId) {
        setError(t("STOP is lokaal uitgevoerd, maar de oorspronkelijke accounteigenaar kon niet worden vastgesteld. Meld je opnieuw aan bij het oorspronkelijke account en controleer de openstaande ervaring.", "STOP was applied locally, but the original account owner could not be identified. Sign back into the original account and verify the unfinished experience."));
      }
      if (!fromConsentChange && serverConfirmed) {
        setMessage(t("De scène is gestopt. Er wordt niets automatisch hervat.", "The scene has stopped. Nothing will resume automatically."));
      }
    } finally {
      if (pendingRunRef.current?.runId === runId && pendingRunRef.current?.ownerId === userId) pendingRunRef.current = null;
      if (startContextRef.current.remoteProfileId === userId || !startContextRef.current.remoteProfileId) {
        stopPendingRef.current = !serverConfirmed;
        setStopPending(!serverConfirmed);
      }
    }
  }

  async function stopRecoverableRun(run: ExperienceRun) {
    if (!remoteProfileId || run.user_id !== remoteProfileId || stopPendingRef.current) return;
    pendingRunRef.current = { runId: run.id, ownerId: remoteProfileId, currentStep: run.current_step };
    await stopScene();
  }

  async function completeScene(finalInteractionLog = interactionLog) {
    if (!activeRunId || !activeScene || !remoteProfileId || stopPendingRef.current || stopPending) return;
    setBusy(true);
    const mutation = updateExperienceRun({
      runId: activeRunId,
      expectedUserId: remoteProfileId,
      status: "completed",
      currentStep: activeScene.steps.length,
      completed: true,
      interactionLog: finalInteractionLog
    });
    runMutationRef.current = mutation;
    try {
      await mutation;
      if (stopPendingRef.current) return;
      activeRunOwnerRef.current = null;
      setInteractionLog(finalInteractionLog);
      setPathChoice("unset");
      const firstCompletion = runs.filter((run) => run.status === "completed").length === 0;
      setRunStatus("completed");
      setCheckIn("unset");
      if (firstCompletion) {
        const definition = MILESTONES[0];
        await persist("club", "milestone:" + definition[0], {
          title: language === "nl" ? definition[2] : definition[3],
          unlockedAt: new Date().toISOString()
        });
      }
      await refreshData();
      setMessage(t("Ervaring afgerond. De aftercarefase staat nu centraal.", "Experience complete. Aftercare is now the focus."));
    } catch (cause) {
      if (!stopPendingRef.current) {
        setError(cause instanceof Error ? cause.message : t("Afronden kon niet worden opgeslagen.", "Could not save completion."));
      }
    } finally {
      if (runMutationRef.current === mutation) runMutationRef.current = null;
      setBusy(false);
    }
  }

  async function advanceStep() {
    if (!activeScene || !activeRunId || !remoteProfileId || runStatus !== "active" || stopPendingRef.current || stopPending) return;
    if (checkIn === "red") { await stopScene(); return; }
    if (checkIn === "yellow") { await pauseScene(); return; }
    if (checkIn !== "green") {
      setMessage(t("Kies eerst groen, geel of rood bij je check-in.", "Choose green, yellow or red at your check-in first."));
      return;
    }
    if (pathChoice === "unset") {
      setMessage(t("Kies eerst hoe je deze fase wilt vervolgen.", "Choose how you want to continue this step first."));
      return;
    }
    const nextLog = [...interactionLog, { stepIndex, choice: pathChoice, at: new Date().toISOString() }];
    if (stepIndex >= activeScene.steps.length - 1) {
      await completeScene(nextLog);
      return;
    }
    setBusy(true);
    const next = stepIndex + 1;
    const mutation = updateExperienceRun({
      runId: activeRunId,
      expectedUserId: remoteProfileId,
      status: "active",
      currentStep: next,
      interactionLog: nextLog
    });
    runMutationRef.current = mutation;
    try {
      await mutation;
      if (stopPendingRef.current) return;
      setInteractionLog(nextLog);
      setLastPathChoice(pathChoice);
      setPathChoice("unset");
      setStepIndex(next);
      setCheckIn("unset");
      await refreshData();
    } catch (cause) {
      if (!stopPendingRef.current) {
        // Fail closed if another participant withdrew consent or the server state changed.
        setRunStatus(null);
        setActiveRunId(null);
        setActiveScene(null);
        setRunConsent(false);
        setCheckIn("unset");
        setPathChoice("unset");
        onSafetyStop();
        setError(cause instanceof Error ? cause.message : t("De voortgang kon niet worden opgeslagen. De ervaring is uit voorzorg gestopt.", "Progress could not be saved. The experience was stopped as a precaution."));
      }
    } finally {
      if (runMutationRef.current === mutation) runMutationRef.current = null;
      setBusy(false);
    }
  }

  async function handleBack() {
    // A verified session draft can leave with the user; unreadable or unsaved drafts still require confirmation.
    if (!confirmDiscardSceneDraft("leave")) return;
    if (sceneDraftStorageState === "invalid") clearStoredDirectorSceneDraft();
    // Leaving while a start or resume request is pending must cancel its eventual UI commit.
    startAttemptRef.current += 1;
    if (resumePendingRef.current) await stopScene(true);
    else if (runStatus === "active") await pauseScene();
    setVaultPassphrase("");
    setVaultPlain(null);
    if (audioContext.current) {
      await audioContext.current.close();
      audioContext.current = null;
      masterGain.current = null;
      setSoundOn(false);
    }
    onBack();
  }

  async function saveDirectorScene() {
    setError("");
    const validation = validateDirectorSceneDraft({
      title: sceneTitle,
      description: sceneDescription,
      stepsText: sceneSteps
    });
    if (!validation.ok) {
      const messages = {
        "title-required": ["Geef je scène een naam.", "Give your scene a title."],
        "title-too-long": ["De scenenaam mag maximaal 80 tekens bevatten.", "The scene title can contain up to 80 characters."],
        "description-too-long": ["De sfeer en intentie mogen maximaal 500 tekens bevatten.", "The atmosphere and intention can contain up to 500 characters."],
        "steps-text-too-long": ["De scènefases bevatten te veel tekst. Houd het totaal onder 5.000 tekens.", "The scene steps contain too much text. Keep the total under 5,000 characters."],
        "steps-required": ["Voeg minimaal één scènefase toe.", "Add at least one scene step."],
        "too-many-steps": ["Een scène mag maximaal 40 niet-lege fases bevatten. Er is niets opgeslagen.", "A scene can contain at most 40 non-empty steps. Nothing was saved."]
      } as const;
      const [nl, en] = messages[validation.reason];
      setMessage(t(nl, en));
      return;
    }
    const { title, description, steps } = validation.value;
    const ownerId = remoteProfileId;
    if (!ownerId) {
      setError(t("Meld je eerst aan om een scène veilig op te slaan.", "Sign in first to save a scene securely."));
      return;
    }
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    setBusy(true);
    try {
      const key = editingSceneKey ?? ("scene:" + crypto.randomUUID());
      await persist("director", key, {
        title,
        description,
        steps,
        language,
        updatedAt: new Date().toISOString()
      }, "scene-maker");
      if (!isOwnerCurrent()) return;
      const draftCleared = clearStoredDirectorSceneDraft(ownerId);
      setEditingSceneKey(key);
      setMessage(draftCleared
        ? t("Scène opgeslagen. Je vindt hem nu direct terug in The Experience Engine.", "Scene saved. You can now find it directly in The Experience Engine.")
        : t("Scène opgeslagen, maar de tijdelijke conceptkopie kon niet worden verwijderd.", "Scene saved, but the temporary draft copy could not be cleared."));
    } catch (cause) {
      if (isOwnerCurrent()) {
        setError(cause instanceof Error ? cause.message : t("Scène opslaan is niet gelukt.", "Could not save scene."));
      }
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  function prepareScene(scene: Scene) {
    setSelectedSceneKey(scene.key);
    setResumePrepared(false);
    setRunConsent(false);
    setStopSignal("");
    setError("");
    setMessage(t("Bevestig de scène-consent onderaan voordat je start.", "Confirm scene consent below before starting."));
    setTab("experience");
  }

  function confirmDiscardSceneDraft(action: "replace" | "leave" = "replace") {
    if (!sceneDraftDirty && sceneDraftStorageState !== "invalid") return true;
    if (action === "leave" && (sceneDraftStorageState === "saved" || sceneDraftStorageState === "restored")) return true;
    const hasSessionDraft = sceneDraftStorageState === "saved" || sceneDraftStorageState === "restored";
    return window.confirm(sceneDraftStorageState === "invalid"
      ? t(
        "Een eerder concept kon niet worden gelezen. Wil je dit onleesbare tijdelijke concept bewust verwijderen en doorgaan?",
        "A previous draft could not be read. Do you want to deliberately remove that unreadable temporary draft and continue?"
      )
      : hasSessionDraft
        ? t(
          "Je hebt een tijdelijk bewaard scèneconcept. Wil je dit concept vervangen of weggooien?",
          "You have a temporarily saved scene draft. Do you want to replace or discard it?"
        )
        : t(
          "Je hebt niet-opgeslagen wijzigingen. Wil je deze wijzigingen weggooien?",
          "You have unsaved changes. Discard them?"
        ));
  }

  function clearStoredDirectorSceneDraft(ownerId = remoteProfileId) {
    const cleared = ownerId ? clearDirectorSceneDraft(ownerId) : true;
    setSceneDraftStorageState(cleared ? "empty" : "unavailable");
    return cleared;
  }

  function startNewScene() {
    if (!confirmDiscardSceneDraft()) return;
    const draftCleared = clearStoredDirectorSceneDraft();
    setEditingSceneKey(null);
    setSceneTitle("");
    setSceneDescription("");
    setSceneSteps("");
    setError("");
    setMessage(draftCleared ? "" : t("Het nieuwe concept is gestart, maar de oude tijdelijke kopie kon niet worden verwijderd.", "The new draft was started, but the previous temporary copy could not be cleared."));
  }

  function editScene(scene: Scene) {
    if (!confirmDiscardSceneDraft()) return;
    const draftCleared = clearStoredDirectorSceneDraft();
    setEditingSceneKey(scene.key);
    setSceneTitle(scene.title);
    setSceneDescription(scene.description);
    setSceneSteps(scene.steps.join("\n"));
    if (!draftCleared) setMessage(t("De scène is geopend, maar de vorige tijdelijke conceptkopie kon niet worden verwijderd.", "The scene was opened, but the previous temporary draft copy could not be cleared."));
    setTab("director");
  }

  async function removeScene(key: string) {
    const ownerId = remoteProfileId;
    if (!ownerId || deletingSceneRef.current) return;
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    const removesCurrentDraft = editingSceneKey === key;
    const confirmation = removesCurrentDraft && sceneDraftDirty
      ? (sceneDraftStorageState === "saved" || sceneDraftStorageState === "restored")
        ? t(
          "Deze scène definitief verwijderen en ook het tijdelijke concept weggooien?",
          "Permanently delete this scene and discard the temporary draft too?"
        )
        : t(
          "Deze scène definitief verwijderen en ook je niet-opgeslagen wijzigingen weggooien?",
          "Permanently delete this scene and discard your unsaved changes?"
        )
      : t("Deze eigen scène definitief verwijderen?", "Permanently delete this personal scene?");
    if (!window.confirm(confirmation)) return;

    deletingSceneRef.current = true;
    setDeletingSceneKey(key);
    setError("");
    try {
      await deleteWorldRecord("director", key, ownerId);
      if (!isOwnerCurrent()) return;
      setRecords((current) => ({ ...current, director: current.director.filter((record) => record.record_key !== key) }));
      if (removesCurrentDraft) {
        clearStoredDirectorSceneDraft(ownerId);
        setEditingSceneKey(null);
        setSceneTitle("");
        setSceneDescription("");
        setSceneSteps("");
      }
      setMessage(t("Scène verwijderd.", "Scene deleted."));
    } catch (cause) {
      if (isOwnerCurrent()) {
        setError(cause instanceof Error ? cause.message : t("Verwijderen is niet gelukt.", "Could not delete scene."));
      }
    } finally {
      if (isOwnerCurrent()) {
        deletingSceneRef.current = false;
        setDeletingSceneKey(null);
      }
    }
  }

  async function saveVaultNote() {
    setError("");
    const ownerId = remoteProfileId;
    if (!ownerId) { setVaultPassphrase(""); setError(t("Meld je aan om de versleutelde kluis te gebruiken.", "Sign in to use the encrypted vault.")); return; }
    const ownerAttempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      ownerAttempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    const vaultGeneration = vaultSessionGenerationRef.current;
    const isVaultAttemptCurrent = () => isOwnerCurrent() && vaultSessionGenerationRef.current === vaultGeneration;
    const passphrase = vaultPassphrase;
    const title = vaultTitle.trim();
    const content = vaultDraft;
    if (passphrase.length < 10 || !title || !content.trim()) {
      setVaultPassphrase("");
      setVaultMessage(t("Gebruik minimaal 10 tekens als wachtzin en vul titel en notitie in.", "Use a passphrase of at least 10 characters and enter a title and note."));
      return;
    }
    setBusy(true);
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveVaultKey(passphrase, salt);
      const plaintext = new TextEncoder().encode(JSON.stringify({ title, content }));
      const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
      if (!isVaultAttemptCurrent()) return;
      const recordKey = "vault:" + crypto.randomUUID();
      await persist("vault", recordKey, {
        version: 1,
        algorithm: "AES-256-GCM",
        kdf: "PBKDF2-SHA256-210000",
        salt: bytesToBase64(salt),
        iv: bytesToBase64(iv),
        ciphertext: bytesToBase64(new Uint8Array(encrypted))
      }, "vault-keeper");
      if (!isVaultAttemptCurrent()) return;
      setVaultTitle("");
      setVaultDraft("");
      setVaultPlain(null);
      setVaultMessage(t("Versleuteld opgeslagen. De server heeft alleen ciphertext ontvangen.", "Encrypted and saved. The server received ciphertext only."));
    } catch (cause) {
      if (isVaultAttemptCurrent()) {
        setVaultMessage(cause instanceof Error ? cause.message : t("Versleutelen of opslaan is niet gelukt.", "Encryption or saving failed."));
      }
    } finally {
      if (isOwnerCurrent()) {
        setVaultPassphrase("");
        setBusy(false);
      }
    }
  }

  async function unlockVault(record: WorldRecord | undefined) {
    const ownerId = remoteProfileId;
    if (!ownerId) { setVaultPassphrase(""); setVaultMessage(t("Meld je aan om de versleutelde kluis te gebruiken.", "Sign in to use the encrypted vault.")); return; }
    if (!record) { setVaultPassphrase(""); setVaultMessage(t("Er is nog geen versleutelde notitie.", "There is no encrypted note yet.")); return; }
    const passphrase = vaultPassphrase;
    if (passphrase.length < 10) { setVaultPassphrase(""); setVaultMessage(t("Vul eerst je wachtzin in.", "Enter your passphrase first.")); return; }
    const ownerAttempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const vaultAttempt = ++vaultSessionGenerationRef.current;
    const isCurrentVaultAttempt = () => isWorldOwnerAttemptCurrent(
      ownerAttempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    ) && vaultSessionGenerationRef.current === vaultAttempt;
    try {
      const payload = record.payload as { salt?: string; iv?: string; ciphertext?: string };
      if (!payload.salt || !payload.iv || !payload.ciphertext) throw new Error("Invalid encrypted vault item.");
      const key = await deriveVaultKey(passphrase, base64ToBytes(payload.salt));
      if (!isCurrentVaultAttempt()) return;
      const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: toArrayBuffer(base64ToBytes(payload.iv)) },
        key,
        toArrayBuffer(base64ToBytes(payload.ciphertext))
      );
      if (!isCurrentVaultAttempt()) return;
      const parsed = JSON.parse(new TextDecoder().decode(plaintext)) as { title?: string; content?: string };
      if (!isCurrentVaultAttempt()) return;
      setVaultPlain({ title: String(parsed.title ?? ""), content: String(parsed.content ?? "") });
      setVaultMessage(t("Notitie alleen in deze open sessie ontsleuteld.", "Note decrypted in this open session only."));
    } catch {
      if (isCurrentVaultAttempt()) {
        setVaultPlain(null);
        setVaultMessage(t("Ontgrendelen mislukt. Controleer je wachtzin.", "Could not unlock. Check your passphrase."));
      }
    } finally {
      if (isCurrentVaultAttempt()) setVaultPassphrase("");
    }
  }

  async function deleteVaultNote(key: string) {
    const ownerId = remoteProfileId;
    if (!ownerId || !window.confirm(t("Deze versleutelde notitie definitief verwijderen?", "Permanently delete this encrypted note?"))) return;
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    try {
      await deleteWorldRecord("vault", key, ownerId);
      if (!isOwnerCurrent()) return;
      setRecords((current) => ({ ...current, vault: current.vault.filter((record) => record.record_key !== key) }));
      lockVault(t("Versleutelde notitie verwijderd en kluis vergrendeld.", "Encrypted note deleted and vault locked."));
    } catch (cause) {
      if (isOwnerCurrent()) {
        setVaultMessage(cause instanceof Error ? cause.message : t("Verwijderen is niet gelukt.", "Could not delete note."));
      }
    }
  }

  async function saveDominion() {
    const ownerId = remoteProfileId;
    if (!ownerId) { setError(t("Meld je aan om je dynamiekprofiel veilig op te slaan.", "Sign in to save your dynamics profile securely.")); return; }
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(attempt, startContextRef.current.remoteProfileId, worldOwnerGenerationRef.current);
    setBusy(true);
    try {
      await persist("dominion", "profile", {
        role: domRole.trim(),
        address: domAddress.trim(),
        hardLimits: domHardLimits.trim(),
        softLimits: domSoftLimits.trim(),
        aftercare: domAftercare.trim(),
        updatedAt: new Date().toISOString()
      }, "dominion-profile");
      if (isOwnerCurrent()) setMessage(t("Je dynamiekprofiel is privé opgeslagen.", "Your dynamics profile has been saved privately."));
    } catch (cause) {
      if (isOwnerCurrent()) setError(cause instanceof Error ? cause.message : t("Profiel opslaan is niet gelukt.", "Could not save profile."));
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  async function saveSensory() {
    const ownerId = remoteProfileId;
    if (!ownerId) { setError(t("Meld je aan om je soundscape veilig op te slaan.", "Sign in to save your soundscape securely.")); return; }
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(attempt, startContextRef.current.remoteProfileId, worldOwnerGenerationRef.current);
    setBusy(true);
    try {
      await persist("sensory", "preferences", { theme: sensoryTheme, volume: sensoryVolume, updatedAt: new Date().toISOString() }, "sound-signature");
      if (isOwnerCurrent()) setMessage(t("Je soundscape-instellingen zijn opgeslagen.", "Your soundscape settings have been saved."));
    } catch (cause) {
      if (isOwnerCurrent()) setError(cause instanceof Error ? cause.message : t("Soundscape opslaan is niet gelukt.", "Could not save soundscape."));
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  async function startAmbient() {
    if (audioContext.current) return;
    const guard = sensoryAudioGuardRef.current;
    const attemptId = guard.begin();
    if (attemptId === null) return;

    let context: AudioContext | null = null;
    try {
      context = new AudioContext();
      audioContext.current = context;
      const master = context.createGain();
      const filter = context.createBiquadFilter();
      const low = context.createOscillator();
      const high = context.createOscillator();
      const pulse = context.createOscillator();
      const pulseGain = context.createGain();
      const baseFrequency = sensoryTheme === "rain" ? 72 : sensoryTheme === "noir" ? 48 : 56;
      low.type = "sine";
      low.frequency.value = baseFrequency;
      high.type = "triangle";
      high.frequency.value = baseFrequency * 1.51;
      high.detune.value = -9;
      pulse.type = "sine";
      pulse.frequency.value = 0.13;
      pulseGain.gain.value = sensoryVolume * 0.18;
      master.gain.value = sensoryVolume;
      filter.type = "lowpass";
      filter.frequency.value = sensoryTheme === "rain" ? 480 : 310;
      low.connect(filter);
      high.connect(filter);
      filter.connect(master);
      pulse.connect(pulseGain);
      pulseGain.connect(master.gain);
      master.connect(context.destination);
      low.start();
      high.start();
      pulse.start();
      await context.resume();

      // STOP, account changes, and component teardown invalidate this attempt.
      // A late resume must never resurrect an audio context that was closed.
      if (!guard.isCurrent(attemptId) || audioContext.current !== context) {
        if (audioContext.current === context) audioContext.current = null;
        if (masterGain.current?.context === context) masterGain.current = null;
        if (context.state !== "closed") await context.close().catch(() => {});
        return;
      }

      masterGain.current = master;
      setSoundOn(true);
    } catch {
      const isCurrent = guard.isCurrent(attemptId);
      if (context && audioContext.current === context) audioContext.current = null;
      if (context && masterGain.current?.context === context) masterGain.current = null;
      if (isCurrent) {
        setSoundOn(false);
        setError(t("Je browser kon de soundscape niet starten. Controleer audio-instellingen.", "Your browser could not start the soundscape. Check audio settings."));
      }
      if (context && context.state !== "closed") await context.close().catch(() => {});
    } finally {
      guard.finish(attemptId);
    }
  }

  async function stopAmbient() {
    sensoryAudioGuardRef.current.invalidate();
    const context = audioContext.current;
    audioContext.current = null;
    masterGain.current = null;
    setSoundOn(false);
    if (context && context.state !== "closed") {
      try {
        await context.close();
      } catch {
        // The context may already have been closed by a concurrent STOP.
      }
    }
  }

  useEffect(() => {
    const stopOutsideSensorySpace = () => {
      if (shouldStopSensoryAudio(tab, document.visibilityState === "visible")) {
        void stopAmbient();
      }
    };

    stopOutsideSensorySpace();
    document.addEventListener("visibilitychange", stopOutsideSensorySpace);
    return () => document.removeEventListener("visibilitychange", stopOutsideSensorySpace);
  }, [tab]);

  function updateVolume(value: number) {
    setSensoryVolume(value);
    if (masterGain.current) masterGain.current.gain.setTargetAtTime(value, masterGain.current.context.currentTime, 0.2);
  }

  async function createRunInvitation(runId: string) {
    if (stopPendingRef.current || stopPending) {
      setError(t(
        "STOP wordt nog door de server bevestigd. Maak pas een nieuwe uitnodiging nadat de status is gecontroleerd.",
        "STOP is still awaiting server confirmation. Create a new invitation only after the state has been checked."
      ));
      return;
    }
    const ownerId = remoteProfileId;
    if (!ownerId) return;
    const attempt: WorldOwnerAttempt & { safetyGeneration: number } = { ownerId, generation: worldOwnerGenerationRef.current, safetyGeneration: startAttemptRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    const isActionCurrent = () => isInvitationOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current,
      startAttemptRef.current,
      stopPendingRef.current || stopPending
    );
    const run = runs.find((item) => item.id === runId && item.user_id === ownerId);
    if (!run || run.status !== "paused") {
      setError(t("Pauzeer eerst je eigen ervaring. De scène blijft gepauzeerd totdat iedereen de uitnodiging heeft bekeken en geaccepteerd.", "Pause your own experience first. The scene must remain paused until everyone has reviewed and accepted the invitation."));
      return;
    }
    setBusy(true);
    setError("");
    setInviteLink("");
    let invitationId: string | null = null;
    const revokeCreatedInvitation = async () => {
      if (!invitationId) return;
      try {
        await revokeExperienceInvitation(invitationId, ownerId);
      } catch {
        // The raw token is never exposed when the owner or STOP context is stale.
      }
      if (isOwnerCurrent()) setInviteLink("");
    };
    try {
      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = Array.from(tokenBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      const digest = await crypto.subtle.digest("SHA-256", tokenBytes);
      const tokenHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      // STOP or an account switch can happen while the one-time token is hashed.
      if (!isActionCurrent()) {
        if (isOwnerCurrent()) {
          setError(t(
            "STOP wordt nog door de server bevestigd. De uitnodiging is niet aangemaakt.",
            "STOP is still awaiting server confirmation. The invitation was not created."
          ));
        }
        return;
      }
      const invitation = await createExperienceInvitation({ runId, tokenHash, expectedUserId: ownerId });
      invitationId = invitation.id;
      if (!isActionCurrent()) {
        await revokeCreatedInvitation();
        return;
      }
      const url = new URL(window.location.href);
      url.searchParams.set("screen", "cinematic");
      url.searchParams.delete("invite");
      // Keep bearer tokens in the fragment: browsers do not send it to the server or in Referer headers.
      url.hash = new URLSearchParams({ invite: token }).toString();
      setInviteLink(url.toString());
      await refreshData(ownerId, isActionCurrent);
      if (!isActionCurrent()) {
        await revokeCreatedInvitation();
        return;
      }
      const canShare = typeof navigator.share === "function";
      const canCopy = typeof navigator.clipboard?.writeText === "function";
      let copiedToClipboard = false;
      try {
        if (canShare) {
          await navigator.share({ title: t("AFTER HOURS · uitnodiging", "AFTER HOURS · invitation"), text: t("Je bent uitgenodigd om deel te nemen. Je kiest zelf of je accepteert. Inloggen is vereist.", "You are invited to participate. You choose whether to accept. Sign-in is required."), url: url.toString() });
        } else if (canCopy) {
          await navigator.clipboard.writeText(url.toString());
          copiedToClipboard = true;
        }
      } catch (cause) {
        if (!(cause instanceof Error && cause.name === "AbortError")) throw cause;
        if (isActionCurrent()) setMessage(t("Delen geannuleerd. De link blijft hieronder beschikbaar.", "Sharing cancelled. The link remains available below."));
      }
      if (!isActionCurrent()) {
        await revokeCreatedInvitation();
        return;
      }
      if (copiedToClipboard) {
        setMessage(t("Veilige uitnodigingslink gekopieerd. De link verloopt over zeven dagen.", "Secure invitation link copied. It expires in seven days."));
      } else if (!canShare) {
        setMessage(t("Uitnodigingslink aangemaakt. Kopieer de link hieronder.", "Invitation link created. Copy the link below."));
      }
    } catch (cause) {
      if (isActionCurrent()) {
        setError(cause instanceof Error ? cause.message : t("Uitnodiging kon niet worden aangemaakt.", "Could not create invitation."));
      }
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  function dismissIncomingInvitation() {
    // Invalidate an acceptance that is still hashing or waiting on the server.
    incomingInviteTokenRef.current = null;
    setIncomingInviteToken(null);
    setInvitePreview(null);
    setInvitePreviewLoading(false);
    // Remove the one-time bearer token from the active history entry as well.
    const sanitizedUrl = consumeInvitationTokenFromUrl(window.location.href).sanitizedUrl;
    window.history.replaceState(window.history.state, "", sanitizedUrl);
    setError("");
    setMessage(t("Uitnodiging gesloten. Er is geen toestemming gegeven en niets geaccepteerd.", "Invitation closed. No consent was given and nothing was accepted."));
  }

  async function copyRunInvitationLink() {
    if (!inviteLink) return;
    try {
      if (typeof navigator.clipboard?.writeText !== "function") {
        throw new Error("clipboard-unavailable");
      }
      await navigator.clipboard.writeText(inviteLink);
      setError("");
      setMessage(t("Uitnodigingslink gekopieerd.", "Invitation link copied."));
    } catch {
      setError(t(
        "Kopiëren is niet gelukt. Houd de link ingedrukt om hem handmatig te kopiëren.",
        "Copying failed. Press and hold the link to copy it manually."
      ));
    }
  }

  async function acceptIncomingInvitation() {
    const ownerId = remoteProfileId;
    const token = incomingInviteToken;
    if (!ownerId || !token || !invitePreview) return;

    const attempt = { ownerId, generation: worldOwnerGenerationRef.current, token };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    const isAttemptCurrent = () => isInvitationAcceptanceAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current,
      incomingInviteTokenRef.current
    );

    setBusy(true);
    setError("");
    let acceptedByServer = false;
    try {
      const tokenBytes = new Uint8Array(token.match(/.{1,2}/g)?.map((byte) => Number.parseInt(byte, 16)) ?? []);
      if (!/^[a-f0-9]{64}$/i.test(token) || tokenBytes.length !== 32) {
        throw new Error(t("Deze uitnodigingslink is ongeldig.", "This invitation link is invalid."));
      }
      const digest = await crypto.subtle.digest("SHA-256", tokenBytes);
      const tokenHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");

      // Dismissal, token replacement, account switching, or a new view generation
      // cancels acceptance before the consent RPC is sent.
      if (!isAttemptCurrent()) return;

      const accepted = await acceptExperienceInvitation(tokenHash, ownerId);
      acceptedByServer = true;

      // The server may finish after the user dismisses the invite or switches
      // accounts. Roll back that late consent under its original owner; if the
      // account is unavailable, persist a STOP retry for that owner.
      if (!isAttemptCurrent()) {
        try {
          await withdrawExperienceConsent(accepted.run_id, ownerId);
          if (isOwnerCurrent() && incomingInviteTokenRef.current === null) {
            setMessage(t(
              "De uitnodiging is niet geaccepteerd omdat de uitnodiging of accountstatus veranderde. De toestemming is ingetrokken.",
              "The invitation was not accepted because the invitation or account state changed. Consent was withdrawn."
            ));
          }
        } catch {
          const queued = queuePendingExperienceStopForOwner(accepted.run_id, ownerId);
          if (isOwnerCurrent()) {
            stopPendingRef.current = true;
            setStopPending(true);
            setError(queued
              ? t("De late uitnodigingsacceptatie wordt nog veilig ingetrokken. Start geen nieuwe scène totdat STOP is bevestigd.", "The late invitation acceptance is awaiting safe withdrawal. Do not start a new scene until STOP is confirmed.")
              : t("De late uitnodigingsacceptatie kon niet worden ingetrokken of lokaal bewaard. Start geen nieuwe scène en meld je opnieuw aan om de status te controleren.", "The late invitation acceptance could not be withdrawn or saved locally. Do not start a new scene; sign in again to verify its status."));
          }
        }
        return;
      }

      incomingInviteTokenRef.current = null;
      setIncomingInviteToken(null);
      setInvitePreview(null);
      const sanitizedUrl = consumeInvitationTokenFromUrl(window.location.href).sanitizedUrl;
      window.history.replaceState(window.history.state, "", sanitizedUrl);
      await refreshData(ownerId, isOwnerCurrent);
      if (!isOwnerCurrent()) return;
      setMessage(t("Uitnodiging geaccepteerd. Je eigen toestemming is vastgelegd. De eigenaar kan de ervaring nu hervatten; als jij later je toestemming intrekt, stopt de ervaring voor iedereen.", "Invitation accepted. Your own consent has been recorded. The host can now resume; if you later withdraw your consent, the experience stops for everyone."));
      setTab("invitation");
    } catch (cause) {
      if (isOwnerCurrent() && (acceptedByServer || isAttemptCurrent())) {
        setError(cause instanceof Error ? cause.message : t("Uitnodiging accepteren is niet gelukt.", "Could not accept invitation."));
      }
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  async function withdrawSharedConsent(runId: string) {
    const ownerId = remoteProfileId;
    if (!ownerId) return;
    if (!window.confirm(t("Je toestemming intrekken? De gedeelde ervaring wordt direct voor iedereen gestopt.", "Withdraw your consent? The shared experience will immediately stop for everyone."))) return;
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    if (!isOwnerCurrent()) return;
    setBusy(true);
    try {
      await withdrawExperienceConsent(runId, ownerId);
      if (!isOwnerCurrent()) return;
      await refreshData(ownerId, isOwnerCurrent);
      if (!isOwnerCurrent()) return;
      setMessage(t("Je toestemming is ingetrokken. De gedeelde ervaring is gestopt.", "Your consent has been withdrawn. The shared experience has stopped."));
      onSafetyStop();
    } catch (cause) {
      if (isOwnerCurrent()) setError(cause instanceof Error ? cause.message : t("Toestemming intrekken is niet gelukt.", "Could not withdraw consent."));
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  async function revokeInvite(invite: ExperienceInvitation) {
    const ownerId = remoteProfileId;
    if (!ownerId || getInvitationDisplayStatus(invite) !== "pending") return;
    if (!window.confirm(t("Deze uitnodigingslink direct ongeldig maken?", "Revoke this invitation link immediately?"))) return;
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    setBusy(true);
    try {
      await revokeExperienceInvitation(invite.id, ownerId);
      if (!isOwnerCurrent()) return;
      await refreshData(ownerId, isOwnerCurrent);
      if (!isOwnerCurrent()) return;
      setMessage(t("Uitnodigingslink ingetrokken.", "Invitation link revoked."));
    } catch (cause) {
      if (isOwnerCurrent()) {
        setError(cause instanceof Error ? cause.message : t("Uitnodiging intrekken is niet gelukt.", "Could not revoke invitation."));
      }
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  async function createInvitation(shareAfterSave = false) {
    const ownerId = remoteProfileId;
    if (!ownerId) {
      setError(t("Meld je aan om een uitnodiging veilig op te slaan.", "Sign in to save an invitation securely."));
      return;
    }
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    setBusy(true);
    setError("");
    try {
      const key = "invitation:" + crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const url = new URL(buildInvitationDraftUrl(window.location.href));
      const body = inviteTitle.trim() + "\n\n" + inviteMessage.trim() + "\n\n" + url.toString();
      await persist("invitation", key, { title: inviteTitle.trim(), message: inviteMessage.trim(), createdAt, shareStatus: "draft" }, "secret-sender");
      if (!isOwnerCurrent()) return;
      if (shareAfterSave) {
        // Never open a share sheet for a draft after its owner has changed.
        if (!isOwnerCurrent()) return;
        const canShare = typeof navigator.share === "function";
        const canCopy = typeof navigator.clipboard?.writeText === "function";
        if (canShare) {
          await navigator.share({ title: inviteTitle.trim(), text: body, url: url.toString() });
        } else if (canCopy) {
          await navigator.clipboard.writeText(body);
        }
        if (!isOwnerCurrent()) return;
        await persist("invitation", key, { title: inviteTitle.trim(), message: inviteMessage.trim(), createdAt, sharedAt: new Date().toISOString(), shareStatus: "shared" });
        if (!isOwnerCurrent()) return;
        if (!canShare && canCopy) {
          setMessage(t("Uitnodiging opgeslagen en gekopieerd. Je kunt hem nu zelf versturen.", "Invitation saved and copied. You can send it yourself."));
        } else if (!canShare) {
          setMessage(t("Uitnodiging opgeslagen. Kopieer de tekst handmatig om hem te delen.", "Invitation saved. Copy the text manually to share it."));
        }
      } else {
        if (isOwnerCurrent()) setMessage(t("Uitnodiging als concept opgeslagen.", "Invitation saved as a draft."));
      }
    } catch (cause) {
      if (!isOwnerCurrent()) return;
      if (cause instanceof Error && cause.name === "AbortError") {
        setMessage(t("Delen geannuleerd. Je concept blijft bewaard.", "Sharing cancelled. Your draft remains saved."));
      } else {
        setError(cause instanceof Error ? cause.message : t("Uitnodiging opslaan is niet gelukt.", "Could not save invitation."));
      }
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  async function drawSpecificRitualCard(card: { id: string; title: string; text: string }) {
    const ownerId = remoteProfileId;
    if (!ownerId || !isRitualDeckVisible(ownerId, ritualDeckLoadedFor)) return;
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    setBusy(true);
    try {
      await persist("ritual", "draw:" + crypto.randomUUID(), {
        cardId: card.id,
        title: card.title,
        text: card.text,
        drawnAt: new Date().toISOString()
      }, "ritual-keeper");
      if (!shouldRevealRitualDraw(isOwnerCurrent(), true)) return;
      setCurrentCard(card);
    } catch (cause) {
      if (isOwnerCurrent()) setError(cause instanceof Error ? cause.message : t("Kaart getrokken, maar de geschiedenis kon niet worden opgeslagen.", "Card drawn, but history could not be saved."));
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  async function drawRitualCard() {
    const cards = [
      ...RITUAL_CARDS.map((card) => ({
        id: card.id,
        title: t("Reflectiekaart", "Reflection card"),
        text: language === "nl" ? card.nl : card.en
      })),
      ...customRitualCards
    ];
    if (!cards.length) return;
    let selected = cards[Math.floor(Math.random() * cards.length)];
    if (cards.length > 1 && selected.id === currentCard?.id) {
      selected = cards[(cards.findIndex((card) => card.id === selected.id) + 1) % cards.length];
    }
    await drawSpecificRitualCard(selected);
  }


  async function spinRouletteOfDesire() {
    const ownerId = remoteProfileId;
    if (!ownerId || !isRitualDeckVisible(ownerId, ritualDeckLoadedFor) || busy) return;
    const prompt = pickRoulettePrompt(roulettePrompt?.id ?? null);
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await persist("ritual", "draw:" + crypto.randomUUID(), {
        cardId: "roulette:" + prompt.id,
        title: t("Roulette of Desire · " + prompt.category, "Roulette of Desire · " + prompt.categoryEn),
        text: language === "nl" ? prompt.nl : prompt.en,
        kind: "roulette",
        drawnAt: new Date().toISOString()
      }, "ritual-keeper");
      if (!shouldRevealRitualDraw(isOwnerCurrent(), true)) return;
      setRoulettePrompt(prompt);
    } catch (cause) {
      if (isOwnerCurrent()) setError(cause instanceof Error ? cause.message : t("De roulette-uitkomst kon niet privé worden opgeslagen.", "The roulette result could not be saved privately."));
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  function passRoulettePrompt() {
    setRoulettePrompt(null);
    setMessage(t("Beurt overgeslagen. Geen punten, straf of uitleg nodig.", "Turn skipped. No points, penalty, or explanation needed."));
  }

  function stopRoulette() {
    setRoulettePrompt(null);
    setMessage(t("Roulette gestopt. Je hoeft niets af te maken.", "Roulette stopped. You do not have to finish anything."));
  }

  async function removeRitualRecord(key: string) {
    const ownerId = remoteProfileId;
    const isDraw = key.startsWith("draw:");
    if (
      !ownerId ||
      (!isDraw && !key.startsWith("card:")) ||
      !isRitualDeckVisible(ownerId, ritualDeckLoadedFor) ||
      !window.confirm(isDraw
        ? t("Deze trekking uit je privégeschiedenis verwijderen?", "Delete this draw from your private history?")
        : t("Deze eigen reflectiekaart verwijderen?", "Delete this custom reflection card?"))
    ) return;
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    setBusy(true);
    try {
      await deleteWorldRecord("ritual", key, ownerId);
      if (!isOwnerCurrent()) return;
      setRecords((current) => ({ ...current, ritual: current.ritual.filter((record) => record.record_key !== key) }));
      if (currentCard?.id === key) setCurrentCard(null);
      setMessage(isDraw
        ? t("Trekking verwijderd uit je privégeschiedenis.", "Draw removed from your private history.")
        : t("Eigen kaart verwijderd.", "Custom card deleted."));
    } catch (cause) {
      if (isOwnerCurrent()) setError(cause instanceof Error ? cause.message : t("Verwijderen is niet gelukt.", "Could not delete item."));
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  async function saveCustomRitualCard() {
    const ownerId = remoteProfileId;
    const title = customCardTitle.trim();
    const text = customCardText.trim();
    if (!ownerId || !isRitualDeckVisible(ownerId, ritualDeckLoadedFor) || !title || !text) return;
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const isOwnerCurrent = () => isWorldOwnerAttemptCurrent(
      attempt,
      startContextRef.current.remoteProfileId,
      worldOwnerGenerationRef.current
    );
    setBusy(true);
    try {
      await persist("ritual", "card:" + crypto.randomUUID(), {
        title,
        text,
        language,
        createdAt: new Date().toISOString()
      });
      if (!isOwnerCurrent()) return;
      setCustomCardTitle("");
      setCustomCardText("");
      setMessage(t("Je eigen reflectiekaart is toegevoegd aan Ritual Deck.", "Your custom reflection card was added to Ritual Deck."));
    } catch (cause) {
      if (isOwnerCurrent()) setError(cause instanceof Error ? cause.message : t("Kaart opslaan is niet gelukt.", "Could not save card."));
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  function exportBackup() {
    const backup = {
      product: "AFTER HOURS",
      exportedAt: new Date().toISOString(),
      note: "Vault records contain ciphertext only. Keep this backup in a trusted location.",
      records,
      experienceRuns: runs
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "after-hours-private-world-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revoke after the browser has had a chance to start the download.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function deleteAllWorldData() {
    const ownerId = remoteProfileId;
    if (!ownerId || !window.confirm(t("Alle scènes, kluisnotities, profielen, uitnodigingen, rituelen en ervaringsgeschiedenis definitief verwijderen?", "Permanently delete all scenes, vault notes, profiles, invitations, rituals and experience history?"))) return;
    const attempt: WorldOwnerAttempt = { ownerId, generation: worldOwnerGenerationRef.current };
    const getCurrentContext = () => ({
      ownerId: startContextRef.current.remoteProfileId,
      generation: worldOwnerGenerationRef.current
    });
    const isOwnerCurrent = () => {
      const current = getCurrentContext();
      return isWorldOwnerAttemptCurrent(attempt, current.ownerId, current.generation);
    };
    const wasRunning = runStatus === "active" || runStatus === "paused";
    setBusy(true);
    try {
      // Do not continue a destructive account operation after sign-out or account switching.
      if (!isOwnerCurrent()) return;
      if (await hasActiveExperienceRuns(ownerId)) {
        if (isOwnerCurrent()) {
          setError(t(
            "Stop eerst alle actieve of gepauzeerde ervaringen. Er is niets verwijderd.",
            "Stop all active or paused experiences first. Nothing has been deleted."
          ));
        }
        return;
      }
      if (!isOwnerCurrent()) return;

      // Delete owned runs first. Shared participant runs are visible through consent-based RLS
      // but are not owned by this account and must never be included in this deletion.
      const deletionOperations: Array<() => Promise<unknown>> = [];
      for (const run of runs) {
        if (run.user_id === ownerId) {
          deletionOperations.push(() => deleteExperienceRun(run.id, ownerId));
        }
      }
      for (const module of MODULES) {
        for (const record of records[module]) {
          deletionOperations.push(() => deleteWorldRecord(module, record.record_key, ownerId));
        }
      }

      // Re-check the owner and generation before and after every destructive request.
      // An in-flight request cannot be cancelled, but no subsequent deletion is started
      // after the private-world view changes account or generation.
      const completed = await runWorldOwnerDeletionSequence(attempt, getCurrentContext, deletionOperations);
      if (!completed || !isOwnerCurrent()) return;

      setRecords(EMPTY_RECORDS);
      setRuns([]);
      setVaultPlain(null);
      setActiveRunId(null);
      setActiveScene(null);
      setRunStatus(null);
      setMessage(t("Alle AFTER HOURS World-gegevens zijn verwijderd.", "All AFTER HOURS World data has been deleted."));
      if (wasRunning) onSafetyStop();
    } catch (cause) {
      if (!isOwnerCurrent()) return;
      if (cause instanceof ExperienceRunDeletionBlockedError) {
        setError(t(
          "Een ervaring is inmiddels actief of gepauzeerd. Stop deze eerst en controleer je resterende gegevens voordat je opnieuw verwijdert.",
          "An experience is now active or paused. Stop it first and review the remaining data before trying again."
        ));
      } else {
        setError(cause instanceof Error ? cause.message : t("Niet alle gegevens konden worden verwijderd. Probeer opnieuw.", "Not all data could be deleted. Try again."));
      }
      try {
        await refreshData(ownerId, isOwnerCurrent);
      } catch {
        // Keep the current account's error visible if refreshing the partial result also fails.
      }
    } finally {
      if (isOwnerCurrent()) setBusy(false);
    }
  }

  const tabItems: { id: Tab; label: string; icon: typeof Sparkles }[] = [
    { id: "experience", label: "Experience Engine", icon: Play },
    { id: "director", label: "Director's Room", icon: Clapperboard },
    { id: "vault", label: "Black Vault", icon: LockKeyhole },
    { id: "sensory", label: "Sensory Lab", icon: Music2 },
    { id: "invitation", label: "Secret Invitation", icon: Mail },
    { id: "dominion", label: "Dominion", icon: ShieldCheck },
    { id: "deck", label: "Ritual Deck", icon: Star },
    { id: "club", label: "Midnight Club", icon: Sparkles }
  ];
  const completedRuns = runs.filter((run) => run.status === "completed").length;
  const sceneCount = records.director.filter((record) => record.record_key.startsWith("scene:")).length;
  const ritualDrawCount = ritualRecords.filter((record) => record.record_key.startsWith("draw:")).length;
  const interactionCount = runs.reduce((total, run) => total + (run.interaction_log?.length ?? 0), 0);
  const unlocked = new Set(records.club.filter((record) => record.record_key.startsWith("milestone:")).map((record) => record.record_key.slice("milestone:".length)));
  const memberLevel = Math.max(1, Math.floor((completedRuns + sceneCount + ritualDrawCount) / 3) + 1);
  const activeEmergencyRun = Boolean(
    activeRunId && activeScene && (runStatus === "active" || runStatus === "paused"),
  );
  const showEmergencyDock = shouldShowExperienceEmergencyDock({
    startPending,
    activeRunId,
    activeScenePresent: Boolean(activeScene),
    runStatus,
    recoverableRunId: recoverableRun?.id ?? null,
    recoverableRunStatus: recoverableRun?.status === "active" || recoverableRun?.status === "paused" ? recoverableRun.status : null,
  });
  const emergencyRunStatus = activeEmergencyRun ? runStatus : recoverableRun?.status ?? null;

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = tabItems.findIndex((item) => item.id === tab);
    const targetIndex = event.key === "ArrowRight" ? (currentIndex + 1) % tabItems.length
      : event.key === "ArrowLeft" ? (currentIndex - 1 + tabItems.length) % tabItems.length
      : event.key === "Home" ? 0
      : event.key === "End" ? tabItems.length - 1
      : -1;
    if (targetIndex < 0) return;
    event.preventDefault();
    const nextTab = tabItems[targetIndex].id;
    setTab(nextTab);
    window.requestAnimationFrame(() => document.getElementById("cw-tab-" + nextTab)?.focus());
  };

  return (
    <>
    <main className="cw-world" data-tab={tab}>
      <div className="cw-world-backdrop" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}visuals/ah-cinematic-hero.svg`} alt="" decoding="async" /></div>
      <header className="cw-header">
        <button type="button" onClick={() => void handleBack()} aria-label={t("Terug", "Back")}><ArrowLeft /></button>
        <span>AFTER HOURS · PRIVATE WORLD</span>
        <span className="cw-live"><i /> {loading ? t("SYNCHRONISEERT", "SYNCING") : remoteProfileId ? "PRIVATE" : "ACCOUNT REQUIRED"}</span>
      </header>

      <section className="cw-hero">
        <div className="cw-hero-emblem"><Sparkles /></div>
        <span className="cw-kicker">A WORLD AFTER DARK</span>
        <h1>The Midnight Experience</h1>
        <p>{t(
          "Geen losse tools. Eén persoonlijke wereld waarin scènes, rituelen, privacy en aftercare samenkomen. Jij houdt altijd de regie.",
          "Not a set of separate tools. One personal world where scenes, rituals, privacy and aftercare work together. You always stay in control."
        )}</p>
      </section>

      <div className="cw-tabs" role="tablist" aria-label={t("AFTER HOURS privédomein", "AFTER HOURS private world")}>
        {tabItems.map((item) => {
          const Icon = item.icon;
          return (
            <button type="button" role="tab" id={`cw-tab-${item.id}`} aria-controls="cw-active-panel" aria-selected={tab === item.id} tabIndex={tab === item.id ? 0 : -1} className={tab === item.id ? "active" : ""} key={item.id} onKeyDown={handleTabKeyDown} onClick={() => { setTab(item.id); setMessage(""); setError(""); }}>
              <Icon size={14} />{item.label}
            </button>
          );
        })}
      </div>

      {hasPendingServerStop && !error && !message && <div className="cw-alert" role="status" aria-live="polite"><ShieldCheck size={16} /><span>{t("Een eerdere STOP wacht op serverbevestiging. Nieuwe scènes blijven geblokkeerd totdat de serverstatus is gecontroleerd.", "A previous STOP is awaiting server confirmation. New scenes remain blocked until the server state is verified.")}</span></div>}
      {error && <div className="cw-alert" role="alert"><ShieldCheck size={16} /><span>{error}</span></div>}
      {message && <div className="cw-feedback" role="status" aria-live="polite"><CheckCircle2 size={15} />{message}</div>}
      {loading && <div className="cw-loading" role="status" aria-live="polite">{t("Je privéwereld wordt veilig geladen…", "Loading your private world securely…")}</div>}
      {!remoteProfileId && <div className="cw-account-gate"><LockKeyhole /><div><strong>{t("Persoonlijke opslag vereist", "Personal storage required")}</strong><p>{t("Je kunt de wereld bekijken, maar opslaan, hervatten en privégegevens openen vereist een ingelogd AFTER HOURS-account.", "You can explore the world, but saving, resuming and opening private data requires a signed-in AFTER HOURS account.")}</p></div><button type="button" onClick={onRequestConsent}>{t("Account controleren", "Check account")}</button></div>}

      {tab === "experience" && (
        <section id="cw-active-panel" role="tabpanel" aria-labelledby={`cw-tab-${tab}`} tabIndex={0} className="cw-section cw-section--experience">
          <div className="cw-section-heading"><span className="cw-kicker">THE HEART OF AFTER HOURS</span><h2><Sparkles /> The Experience Engine</h2><p>{t("Kies een bestaande scène of speel je eigen ontwerp uit The Director's Room. Elke stap wordt bewaard, elke hervatting vraagt opnieuw om consent.", "Choose a built-in scene or run your own creation from The Director's Room. Every step is saved, and every resume requires fresh consent.")}</p></div>

          {reflectionLens && (
            <aside className="cw-reflection-lens" aria-labelledby="cw-reflection-lens-title">
              <span className="cw-kicker">{t("VRIJWILLIGE REFLECTIE", "OPTIONAL REFLECTION")}</span>
              <h3 id="cw-reflection-lens-title">{reflectionLens.title}</h3>
              <div className="cw-reflection-lens-styles">
                {reflectionLens.styleLabels.map((label) => <span key={label}>{label}</span>)}
              </div>
              <p>{reflectionLens.note}</p>
              <details className="cw-reflection-lens-details">
                <summary>{t("Open reflectievragen", "Open reflection prompts")} · {reflectionLens.reflectionPrompts.length}</summary>
                <ol className="cw-reflection-lens-prompts">
                  {reflectionLens.reflectionPrompts.map((item) => (
                    <li key={item.style}>
                      <strong>{item.styleLabel}</strong>
                      <p>{item.prompt}</p>
                    </li>
                  ))}
                </ol>
              </details>
            </aside>
          )}

          {recoverableRun && !activeRunId && (
            <div className="cw-resume-card">
              <div>
                <span className="cw-kicker">{t("OPENSTAANDE ERVARING", "UNFINISHED EXPERIENCE")}</span>
                <h3>{String(recoverableRun.scene_snapshot.title ?? recoverableRun.scene_key)}</h3>
                <p>{t("Laatst opgeslagen bij fase", "Last saved at step")} {recoverableRun.current_step + 1} / {recoverableRun.total_steps}. {t("Er wordt niets automatisch hervat.", "Nothing resumes automatically.")}</p>
                {recoverableRun.status === "active" && <p role="alert">{t("Deze ervaring stond nog actief toen de app werd verlaten. Hervat niet automatisch; stop deze run eerst om veilig verder te gaan.", "This experience was still active when the app was left. It will not resume automatically; stop this run before continuing safely.")}</p>}
              </div>
              <div className="cw-card-actions">
                {recoverableRun.status === "paused" && <button type="button" className="cw-primary" onClick={() => { setResumePrepared(true); setSelectedSceneKey(null); setRunConsent(false); setStopSignal(""); setMessage(t("Bevestig opnieuw consent en je stopsignaal voordat je hervat.", "Confirm consent and your stop signal again before resuming.")); }} disabled={busy || stopPending}>{t("Voorbereiden", "Prepare")}</button>}
                <button type="button" className="cw-danger" onClick={() => void stopRecoverableRun(recoverableRun)} disabled={stopPending} aria-label={t("Openstaande ervaring onmiddellijk stoppen", "Stop unfinished experience immediately")}><Square size={14} /> STOP</button>
              </div>
              {resumePrepared && recoverableRun.status === "paused" && <div className="cw-run-gate"><label><input type="checkbox" checked={runConsent} onChange={(event) => setRunConsent(event.target.checked)} />{t("Ik stem nu opnieuw vrijwillig in met deze specifieke scène.", "I freely consent again to this specific scene.")}</label><input value={stopSignal} onChange={(event) => setStopSignal(event.target.value)} placeholder={t("Afgesproken stopsignaal", "Agreed stop signal")} aria-label={t("Afgesproken stopsignaal", "Agreed stop signal")} autoComplete="off" maxLength={32} /><button type="button" className="cw-primary" disabled={!runConsent || stopSignal.trim().length < 2 || busy || stopPending || !canStartExperience || !consentActive} onClick={() => void resumeScene(recoverableRun)}>{t("Hervat met nieuwe consent", "Resume with fresh consent")}</button></div>}
              {resumePending && <p className="cw-inline-message" role="status" aria-live="polite">{t("Hervatten wordt veilig bevestigd. STOP blijft beschikbaar.", "Resume is being verified safely. STOP remains available.")}</p>}
            </div>
          )}

          {activeScene && runStatus && (
            <div className="cw-active-scene">
              <div className="cw-scene-art"><span className="cw-kicker">{t("LIVE SCÈNE", "LIVE SCENE")} · {String(stepIndex + 1).padStart(2, "0")} / {String(activeScene.steps.length).padStart(2, "0")}</span><h3>{activeScene.title}</h3><p>{activeScene.description}</p></div>
              {runStatus === "completed" ? (
                <div className="cw-aftercare"><CheckCircle2 /><h3>{t("De ervaring is afgerond", "Experience complete")}</h3><p>{t("Neem rustig de tijd. Vraag wat prettig voelt: water, warmte, praten, stilte of ruimte. Een korte check-in en aftercare horen bij de ervaring.", "Take your time. Ask what feels right: water, warmth, conversation, quiet or space. A check-in and aftercare are part of the experience.")}</p><div className="cw-card-actions"><button type="button" className="cw-primary" onClick={onOpenAftercare}>{t("Open AFTERCARE", "Open AFTERCARE")}</button><button type="button" onClick={() => { setActiveScene(null); setActiveRunId(null); setRunStatus(null); setTab("club"); }}>{t("Midnight Club", "Midnight Club")}</button></div></div>
              ) : runStatus === "paused" ? (
                <div className="cw-aftercare cw-paused-state" role="status" aria-live="polite">
                  <Pause />
                  <h3>{t("Deze ervaring is gepauzeerd", "This experience is paused")}</h3>
                  <p>{t("Er zijn geen verdere stappen beschikbaar zolang de pauze actief is. Controleer je verbinding en hervat pas nadat de pauzestatus is bevestigd en opnieuw toestemming is gegeven.", "No further steps are available while the pause is active. Check your connection, and resume only after the paused status is confirmed and fresh consent is given.")}</p>
                  <button type="button" className="cw-stop" onClick={() => void stopScene()} aria-label={t("Ervaring onmiddellijk stoppen", "Stop experience immediately")}><Square size={14} /> STOP</button>
                </div>
              ) : (
                <>
                  <div className="cw-step-progress"><span style={{ width: (((stepIndex + 1) / activeScene.steps.length) * 100) + "%" }} /></div>
                  {lastPathChoice !== "unset" && <div className="cw-choice-note">{lastPathChoice === "gentle" ? t("Je koos voor een rustiger tempo.", "You chose a gentler pace.") : lastPathChoice === "deepen" ? t("Je koos voor extra verdieping en reflectie.", "You chose deeper reflection.") : lastPathChoice === "skip" ? t("De vorige fase is bewust overgeslagen.", "The previous step was consciously skipped.") : t("Je koos ervoor het afgesproken tempo aan te houden.", "You chose to keep the agreed pace.")}</div>}
                  <div className="cw-step-card"><span className="cw-kicker">{t("FASE", "STEP")} {stepIndex + 1}</span><p>{activeScene.steps[stepIndex]}</p></div>
                  <div className="cw-checkin" role="group" aria-label={t("Veiligheidscheck-in", "Safety check-in")}><strong>{t("Hoe voelt dit voor jou?", "How does this feel for you?")}</strong><div>
                    <button type="button" className={checkIn === "green" ? "selected green" : "green"} aria-pressed={checkIn === "green"} onClick={() => setCheckIn("green")}>{t("Groen · Verder", "Green · Continue")}</button>
                    <button type="button" className={checkIn === "yellow" ? "selected yellow" : "yellow"} aria-pressed={checkIn === "yellow"} onClick={() => { setCheckIn("yellow"); void pauseScene(); }}>{t("Geel · Pauze", "Yellow · Pause")}</button>
                    <button type="button" className={checkIn === "red" ? "selected red" : "red"} aria-pressed={checkIn === "red"} onClick={() => { setCheckIn("red"); void stopScene(); }}>{t("Rood · Stop", "Red · Stop")}</button>
                  </div><small>{t("Je stopsignaal is alleen in deze sessie nodig en wordt niet opgeslagen.", "Your stop signal is only needed in this session and is never stored.")}</small></div>
                  <div className="cw-choice-panel" role="group" aria-label={t("Kies het gewenste tempo of vervolg", "Choose your preferred pace or next step")}><strong>{t("Kies je volgende pad", "Choose your next path")}</strong><div>
                    <button type="button" className={pathChoice === "steady" ? "selected" : ""} aria-pressed={pathChoice === "steady"} onClick={() => setPathChoice("steady")}>{t("Aangehouden tempo", "Keep this pace")}</button>
                    <button type="button" className={pathChoice === "gentle" ? "selected" : ""} aria-pressed={pathChoice === "gentle"} onClick={() => setPathChoice("gentle")}>{t("Zachter en rustiger", "Softer and slower")}</button>
                    <button type="button" className={pathChoice === "deepen" ? "selected" : ""} aria-pressed={pathChoice === "deepen"} onClick={() => setPathChoice("deepen")}>{t("Meer verdieping", "Explore deeper")}</button>
                    <button type="button" className={pathChoice === "skip" ? "selected" : ""} aria-pressed={pathChoice === "skip"} onClick={() => setPathChoice("skip")}>{t("Deze fase overslaan", "Skip this step")}</button>
                  </div><small>{t("Je keuze wordt bij deze ervaring bewaard en bepaalt de toon van de volgende fase.", "Your choice is saved with this experience and shapes the tone of the next step.")}</small></div>
                  <div className="cw-run-actions">
                    <button type="button" onClick={() => void pauseScene()} disabled={busy}><Pause size={15} />{t("Pauzeren", "Pause")}</button>
                    <button type="button" className="cw-primary" onClick={() => void advanceStep()} disabled={busy || checkIn !== "green" || pathChoice === "unset"}>{stepIndex === activeScene.steps.length - 1 ? t("Afronden", "Complete") : t("Volgende fase", "Next step")}<ArrowRight size={15} /></button>
                    <button type="button" className="cw-stop" onClick={() => void stopScene()} aria-label={t("Ervaring onmiddellijk stoppen", "Stop experience immediately")}><Square size={14} /> STOP</button>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="cw-engine-integrations"><button type="button" onClick={onOpenGameLibrary}><BookOpen size={15} />{t("Open bestaande AFTER HOURS-spellen en opdrachten", "Open existing AFTER HOURS games and prompts")}</button><button type="button" onClick={() => soundOn ? void stopAmbient() : void startAmbient()}><Music2 size={15} />{soundOn ? t("Soundscape uitschakelen", "Turn soundscape off") : t("Start de AFTER HOURS-soundscape", "Start the AFTER HOURS soundscape")}</button><button type="button" onClick={onOpenSafetyPlan}><ShieldCheck size={15} />{t("Open veiligheidsplan", "Open safety plan")}</button></div>
          <div className="cw-scene-grid">
            {scenes.map((scene) => (
              <article className="cw-scene-card" key={scene.key}>
                <div className="cw-scene-card-top"><span className="cw-kicker">{scene.custom ? t("EIGEN SCÈNE", "YOUR SCENE") : t("AFTER HOURS ORIGINAL", "AFTER HOURS ORIGINAL")}</span><span>{String(scene.steps.length).padStart(2, "0")} {t("FASES", "STEPS")}</span></div>
                <h3>{scene.title}</h3><p>{scene.description}</p>
                <div className="cw-card-actions"><button type="button" className="cw-primary" onClick={() => prepareScene(scene)} disabled={busy || stopPending}>{t("Selecteer scène", "Select scene")}</button>{scene.custom && <button type="button" onClick={() => editScene(scene)} aria-label={t("Scène bewerken", "Edit scene")}><Clapperboard size={15} /></button>}</div>
                {scene.custom && <button type="button" className="cw-text-button" onClick={() => void removeScene(scene.key)}>{t("Scène verwijderen", "Delete scene")}</button>}
                
              </article>
            ))}
          </div>
          {selectedScene && !resumePrepared && !activeRunId && <div className="cw-selected-scene-gate"><div><span className="cw-kicker">{t("GEREED OM TE STARTEN", "READY TO BEGIN")}</span><h3>{selectedScene.title}</h3><p>{t("Lees de fases door, bespreek grenzen en bevestig opnieuw toestemming voor deze specifieke scène.", "Review the steps, discuss boundaries and confirm fresh consent for this specific scene.")}</p></div><div className="cw-run-gate"><label><input type="checkbox" checked={runConsent} onChange={(event) => setRunConsent(event.target.checked)} />{t("Ik bevestig mijn eigen vrijwillige deelname aan deze specifieke scène. Andere deelnemers moeten zelf afzonderlijk instemmen.", "I confirm my own voluntary participation in this specific scene. Other participants must consent separately themselves.")}</label><input value={stopSignal} onChange={(event) => setStopSignal(event.target.value)} placeholder={t("Afgesproken stopsignaal", "Agreed stop signal")} aria-label={t("Afgesproken stopsignaal", "Agreed stop signal")} autoComplete="off" maxLength={32} /><button type="button" className="cw-primary" disabled={!runConsent || stopSignal.trim().length < 2 || busy || stopPending || !canStartExperience || !consentActive} onClick={() => void startScene(selectedScene)}><Play size={15} />{t("Start deze ervaring", "Start this experience")}</button></div></div>}
          {!canStartExperience && consentActive && <div className="cw-consent-gate"><ShieldCheck /><div><strong>{t("Accountstatus niet bevestigd", "Account status not verified")}</strong><p>{t("De app kan je account- of serverstatus nog niet bevestigen. Er start niets totdat dit is gecontroleerd.", "The app cannot verify your account or server status yet. Nothing starts until this is checked.")}</p></div><button type="button" onClick={onRequestConsent}>{t("Account opnieuw controleren", "Recheck account")}</button></div>}
          {!consentActive && <div className="cw-consent-gate"><ShieldCheck /><div><strong>{t("Algemene consent vereist", "App consent required")}</strong><p>{t("De Experience Engine start alleen wanneer je algemene AFTER HOURS-consent actief is én je per scène opnieuw toestemming geeft.", "The Experience Engine starts only when your general AFTER HOURS consent is active and you give fresh consent for each scene.")}</p></div><button type="button" onClick={onRequestConsent}>{t("Consent bekijken", "Review consent")}</button></div>}
        </section>
      )}

      {tab === "director" && (
        <section id="cw-active-panel" role="tabpanel" aria-labelledby={`cw-tab-${tab}`} tabIndex={0} className="cw-section cw-section--director">
          <div className="cw-section-heading"><span className="cw-kicker">DESIGN YOUR SCENE</span><h2><Clapperboard /> The Director's Room</h2><p>{t("Ontwerp een scène met eigen fases. Zodra je opslaat, verschijnt die direct in The Experience Engine.", "Design a scene with your own steps. Once saved, it appears directly in The Experience Engine.")}</p></div>
          <div className="cw-form-panel">
            {sceneDraftDirty && <p className="cw-inline-message">{t("Je hebt een scèneconcept dat nog niet op je account is opgeslagen.", "You have a scene draft that has not yet been saved to your account.")}</p>}
            {sceneDraftDirty && sceneDraftStorageState === "saved" && <p className="cw-inline-message" role="status">{t("Concept tijdelijk bewaard in deze browsersessie op dit apparaat. Niet versleuteld; gebruik Black Vault voor vertrouwelijke notities.", "Draft temporarily saved in this browser session on this device. Not encrypted; use Black Vault for confidential notes.")}</p>}
            {sceneDraftDirty && sceneDraftStorageState === "restored" && <p className="cw-inline-message" role="status">{t("Onvoltooid concept hersteld uit deze browsersessie.", "Unfinished draft restored from this browser session.")}</p>}
            {sceneDraftDirty && sceneDraftStorageState === "unavailable" && <p className="cw-inline-message" role="alert">{t("Het concept kon niet tijdelijk worden bewaard. Sla de scène op voordat je deze ruimte verlaat.", "The draft could not be saved temporarily. Save the scene before leaving this space.")}</p>}
            {sceneDraftStorageState === "invalid" && <p className="cw-inline-message" role="alert">{t("Een eerder concept kon niet veilig worden gelezen en is niet overschreven. Sla je scène op of kies bewust voor een nieuw concept.", "A previous draft could not be read safely and has not been overwritten. Save your scene or deliberately choose a new draft.")}</p>}
            <label>{t("Naam van de scène", "Scene title")}<input id="director-scene-title" aria-describedby="director-scene-title-count" value={sceneTitle} onChange={(event) => setSceneTitle(event.target.value)} maxLength={DIRECTOR_SCENE_LIMITS.title} placeholder={t("Bijvoorbeeld: The Golden Hour", "For example: The Golden Hour")} /></label>
            <small id="director-scene-title-count" className="cw-field-count" aria-live="polite" aria-atomic="true" data-near-limit={sceneDraftMetrics.titleCharacters >= Math.ceil(DIRECTOR_SCENE_LIMITS.title * 0.9)}>
              {sceneDraftMetrics.titleCharacters} / {DIRECTOR_SCENE_LIMITS.title} {t("tekens", "characters")}
            </small>
            <label>{t("Sfeer en intentie", "Atmosphere and intention")}<textarea id="director-scene-description" aria-describedby="director-scene-description-count" value={sceneDescription} onChange={(event) => setSceneDescription(event.target.value)} rows={3} maxLength={DIRECTOR_SCENE_LIMITS.description} /></label>
            <small id="director-scene-description-count" className="cw-field-count" aria-live="polite" aria-atomic="true" data-near-limit={sceneDraftMetrics.descriptionCharacters >= Math.ceil(DIRECTOR_SCENE_LIMITS.description * 0.9)}>
              {sceneDraftMetrics.descriptionCharacters} / {DIRECTOR_SCENE_LIMITS.description} {t("tekens", "characters")}
            </small>
            <DirectorSceneStepsEditor value={sceneSteps} onChange={setSceneSteps} language={language} />
            <small id="director-scene-step-count" aria-live="polite" aria-atomic="true" className="cw-step-count" data-over-limit={sceneDraftMetrics.stepCount > DIRECTOR_SCENE_LIMITS.steps} data-near-limit={sceneDraftMetrics.stepsTextCharacters >= Math.ceil(DIRECTOR_SCENE_LIMITS.stepsText * 0.9)}>
              {sceneDraftMetrics.stepCount} / {DIRECTOR_SCENE_LIMITS.steps} {t("fases ingevuld", "steps entered")} · {sceneDraftMetrics.stepsTextCharacters} / {DIRECTOR_SCENE_LIMITS.stepsText} {t("tekens", "characters")}
            </small>
            <div className="cw-card-actions"><button type="button" className="cw-primary" onClick={() => void saveDirectorScene()} disabled={busy || !remoteProfileId || deletingSceneKey !== null}><Save size={15} />{editingSceneKey ? t("Wijzigingen opslaan", "Save changes") : t("Scène opslaan", "Save scene")}</button><button type="button" onClick={startNewScene} disabled={deletingSceneKey !== null}>{t("Nieuwe scène", "New scene")}</button></div>
          </div>
          <div className="cw-saved-list"><h3>{t("Jouw scènes", "Your scenes")} <span>{sceneCount}</span></h3>{scenes.filter((scene) => scene.custom).length ? scenes.filter((scene) => scene.custom).map((scene) => <div className="cw-saved-row" key={scene.key} role="group" aria-label={t("Scène: " + scene.title, "Scene: " + scene.title)}><div><strong>{scene.title}</strong><small>{scene.steps.length} {t("fases · direct speelbaar", "steps · ready to run")}</small></div><button type="button" onClick={() => editScene(scene)} disabled={deletingSceneKey !== null} aria-label={t("Scène bewerken: " + scene.title, "Edit scene: " + scene.title)}>{t("Bewerken", "Edit")}</button><button type="button" onClick={() => prepareScene(scene)} disabled={busy || stopPending} aria-label={t("Scène starten: " + scene.title, "Run scene: " + scene.title)}>{t("Start", "Run")}</button><button type="button" className="cw-text-button" onClick={() => void removeScene(scene.key)} disabled={deletingSceneKey !== null} aria-label={t("Scène verwijderen: " + scene.title, "Delete scene: " + scene.title)}><Trash2 size={14} />{deletingSceneKey === scene.key ? t("Bezig…", "Deleting…") : t("Verwijderen", "Delete")}</button></div>) : <p>{t("Je hebt nog geen eigen scènes. Maak hierboven je eerste ontwerp.", "You have no custom scenes yet. Create your first design above.")}</p>}</div>
        </section>
      )}

      {tab === "vault" && (
        <section id="cw-active-panel" role="tabpanel" aria-labelledby={`cw-tab-${tab}`} tabIndex={0} className="cw-section cw-section--vault">
          <div className="cw-section-heading"><span className="cw-kicker">PRIVATE BY DESIGN</span><h2><LockKeyhole /> The Black Vault</h2><p>{t("Je notities worden op je toestel versleuteld vóór ze naar Supabase gaan. De server bewaart alleen AES-GCM-ciphertext. Je wachtzin wordt nooit verstuurd of opgeslagen.", "Your notes are encrypted on your device before they reach Supabase. The server stores AES-GCM ciphertext only. Your passphrase is never sent or stored.")}</p></div>
          <div className="cw-form-panel">
            <label>{t("Kluiswachtzin (minimaal 10 tekens)", "Vault passphrase (at least 10 characters)")}<input type="password" autoComplete="new-password" value={vaultPassphrase} onChange={(event) => setVaultPassphrase(event.target.value)} /></label>
            <label>{t("Titel van je notitie", "Note title")}<input value={vaultTitle} onChange={(event) => setVaultTitle(event.target.value)} maxLength={80} /></label>
            <label>{t("Privénotitie", "Private note")}<textarea rows={5} value={vaultDraft} onChange={(event) => setVaultDraft(event.target.value)} maxLength={12000} /></label>
            <button type="button" className="cw-primary" disabled={busy || !remoteProfileId || vaultPassphrase.length < 10 || !vaultTitle.trim() || !vaultDraft.trim()} onClick={() => void saveVaultNote()}><LockKeyhole size={15} />{t("Versleutelen en opslaan", "Encrypt and save")}</button>
            {vaultMessage && <p className="cw-inline-message" role="status">{vaultMessage}</p>}
          </div>
          <div className="cw-saved-list"><h3>{t("Versleutelde notities", "Encrypted notes")} <span>{vaultRecords.length}</span></h3>
            {vaultRecords.length ? vaultRecords.map((record) => {
              const savedAt = new Date(record.updated_at).toLocaleString(language === "nl" ? "nl-NL" : "en-GB");
              return (
                <div className="cw-saved-row" key={record.record_key} role="group" aria-label={t("Versleutelde notitie opgeslagen op " + savedAt, "Encrypted note saved on " + savedAt)}>
                  <div><strong>{t("Privénotitie", "Private note")}</strong><small><time dateTime={record.updated_at}>{savedAt}</time></small></div>
                  <button type="button" onClick={() => void unlockVault(record)} aria-label={t("Notitie ontgrendelen, opgeslagen op " + savedAt, "Unlock note saved on " + savedAt)}><UnlockKeyhole size={14} />{t("Open", "Unlock")}</button>
                  <button type="button" onClick={() => void deleteVaultNote(record.record_key)} aria-label={t("Versleutelde notitie verwijderen, opgeslagen op " + savedAt, "Delete encrypted note saved on " + savedAt)}><Trash2 size={14} /></button>
                </div>
              );
            }) : <p className="cw-empty-state">{t("De kluis is nog leeg. Je eerste versleutelde notitie verschijnt hier.", "The vault is empty. Your first encrypted note will appear here.")}</p>}
          </div>
          {vaultPlain && <div className="cw-decrypted"><div><Eye size={15} /><strong>{vaultPlain.title}</strong><button type="button" onClick={() => lockVault(t("Kluis vergrendeld.", "Vault locked."))}><EyeOff size={14} />{t("Vergrendelen", "Lock")}</button></div><p>{vaultPlain.content}</p></div>}
          <p className="cw-privacy-note">{t("Belangrijk: zonder je wachtzin is ontsleutelen niet mogelijk. Bewaar een eigen back-up op een vertrouwde plek.", "Important: without your passphrase, decryption is impossible. Keep your own backup in a trusted place.")}</p>
        </section>
      )}

      {tab === "sensory" && (
        <section id="cw-active-panel" role="tabpanel" aria-labelledby={`cw-tab-${tab}`} tabIndex={0} className="cw-section cw-section--sensory">
          <div className="cw-section-heading"><span className="cw-kicker">THE AFTER HOURS SIGNATURE</span><h2><Music2 /> The Sensory Lab</h2><p>{t("Een originele, zachte soundscape die in de browser wordt opgebouwd. Geen externe muziekstream en geen extra betaalde dienst.", "An original, gentle soundscape generated in your browser. No external music stream and no paid service.")}</p></div>
          <div className="cw-form-panel">
            <label>{t("Sfeer", "Atmosphere")}<select value={sensoryTheme} onChange={(event) => setSensoryTheme(event.target.value)}><option value="ambient">{t("Ambient · zachte klankruimte", "Ambient · soft soundscape")}</option><option value="rain">{t("Nocturne · zachte regen", "Nocturne · soft rain")}</option><option value="noir">{t("Noir · diepe resonantie", "Noir · deep resonance")}</option></select></label>
            <label>{t("Volume", "Volume")} <strong>{Math.round(sensoryVolume * 100)}%</strong><input type="range" min="0.005" max="0.12" step="0.005" value={sensoryVolume} aria-label={t("Volume van de soundscape", "Soundscape volume")} aria-valuetext={t(`${Math.round(sensoryVolume * 100)} procent`, `${Math.round(sensoryVolume * 100)} percent`)} onChange={(event) => updateVolume(Number(event.target.value))} /></label>
            <div className="cw-card-actions"><button type="button" className="cw-primary" aria-label={t("Soundscape in- of uitschakelen", "Toggle soundscape")} aria-pressed={soundOn} onClick={() => soundOn ? void stopAmbient() : void startAmbient()}>{soundOn ? <VolumeX size={15} /> : <Volume2 size={15} />}{soundOn ? t("Soundscape uit", "Turn soundscape off") : t("Luister naar de soundscape", "Play the soundscape")}</button><button type="button" onClick={() => void saveSensory()} disabled={busy || !remoteProfileId}><Save size={15} />{t("Instellingen bewaren", "Save settings")}</button></div>
            <p className="cw-privacy-note">{t("Audio start alleen na je tik. Houd het volume comfortabel. De soundscape stopt wanneer je deze ruimte verlaat.", "Audio starts only after your tap. Keep the volume comfortable. The soundscape stops when you leave this space.")}</p>
          </div>
        </section>
      )}

      {tab === "invitation" && (
        <section id="cw-active-panel" role="tabpanel" aria-labelledby={`cw-tab-${tab}`} tabIndex={0} className="cw-section cw-section--invitation">
          <div className="cw-section-heading"><span className="cw-kicker">A MOMENT TO REMEMBER</span><h2><Mail /> The Secret Invitation</h2><p>{t("Pauzeer eerst je ervaring. Deel daarna een beveiligde uitnodigingslink. De ontvanger bekijkt de volledige scène en geeft zelf expliciet toestemming voordat jij hervat.", "Pause your experience first. Then share a secure invitation link. The recipient reviews the full scene and explicitly consents before you resume.")}</p></div>
          {incomingInviteToken && (
            <div className="cw-form-panel cw-invite-accept">
              <span className="cw-kicker">{t("PERSOONLIJKE UITNODIGING", "PERSONAL INVITATION")}</span>
              <h3>{t("Je bent uitgenodigd", "You are invited")}</h3>
              <p>{t("Bekijk eerst de exacte inhoud. Door te accepteren leg je alleen jouw eigen toestemming vast. Je kunt later altijd stoppen of je toestemming intrekken.", "Review the exact contents first. Accepting records only your own consent. You can always stop later or withdraw consent.")}</p>
              {!remoteProfileId ? <p>{t("Log in op je eigen AFTER HOURS-account om de scène te bekijken en eventueel te accepteren.", "Sign in to your own AFTER HOURS account to preview and optionally accept the scene.")}</p> : null}
              {invitePreviewLoading && <p role="status" aria-live="polite">{t("Scène veilig ophalen…", "Loading scene securely…")}</p>}
              {invitePreview && (isInvitationPreviewBackgrounded
                ? <p className="cw-privacy-note" role="status" aria-live="polite">{t("Uitnodigingsinhoud verborgen zolang de app niet actief is.", "Invitation contents hidden while the app is inactive.")}</p>
                : <div className="cw-invite-preview"><strong>{invitePreview.title}</strong>{invitePreview.description && <p>{invitePreview.description}</p>}<ol>{invitePreview.steps.slice(0, 12).map((step, index) => <li key={index}>{step}</li>)}</ol><small>{t("Uitnodiging verloopt", "Invitation expires")} {formatInvitationDateTime(invitePreview.expires_at, language === "nl" ? "nl-NL" : "en-GB", t("onbekend", "unknown"))}</small></div>
              )}
              <div className="cw-controls">
                <button type="button" className="cw-primary" disabled={busy || !remoteProfileId || !invitePreview || invitePreviewLoading || isInvitationPreviewBackgrounded} onClick={() => void acceptIncomingInvitation()}><CheckCircle2 size={15} />{t("Ik accepteer en geef mijn eigen toestemming", "Accept and give my own consent")}</button>
                <button type="button" disabled={busy} onClick={dismissIncomingInvitation}>{t("Niet nu, uitnodiging sluiten", "Not now, close invitation")}</button>
              </div>
            </div>
          )}
          <div className="cw-form-panel">
            <h3>{t("Deel een ervaring", "Invite someone to an experience")}</h3>
            <p>{t("Alleen gepauzeerde ervaringen kunnen worden uitgenodigd. De link is maximaal zeven dagen geldig, kan één keer worden geaccepteerd en bevat geen wachtwoord of persoonsgegevens.", "Only paused experiences can be invited. The link is valid for up to seven days, can be accepted once and contains no password or personal data.")}</p>
            <label>{t("Ervaring", "Experience")}<select value={selectedInviteRunId} onChange={(event) => setSelectedInviteRunId(event.target.value)}><option value="">{t("Kies een gepauzeerde ervaring", "Choose a paused experience")}</option>{invitableRuns.map((run) => <option key={run.id} value={run.id}>{String(run.scene_snapshot.title ?? run.scene_key)} · {t("Gepauzeerd", "Paused")}</option>)}</select></label>
            <button type="button" className="cw-primary" disabled={busy || stopPending || !remoteProfileId || !selectedInviteRunId} onClick={() => void createRunInvitation(selectedInviteRunId)}><Share2 size={15} />{t("Maak veilige uitnodigingslink", "Create secure invitation link")}</button>
            {inviteLink && <div className="cw-invite-link"><label>{t("Jouw eenmalige uitnodigingslink", "Your one-time invitation link")}<input readOnly value={inviteLink} /></label><button type="button" disabled={busy || !inviteLink} onClick={() => void copyRunInvitationLink()}><Copy size={15} />{t("Kopieer link", "Copy link")}</button></div>}
          </div>
          {joinedRuns.length > 0 && <div className="cw-saved-list"><h3>{t("Ervaringen waarvoor jij toestemming gaf", "Experiences you consented to")} <span>{joinedRuns.length}</span></h3>{joinedRuns.map((run) => {
            const totalSteps = Math.max(1, run.total_steps);
            const completedSteps = Math.min(totalSteps, Math.max(0, run.current_step + 1));
            const progress = Math.round((completedSteps / totalSteps) * 100);
            return (
              <div className="cw-saved-row cw-participant-row" key={run.id} role="group" aria-label={t("Gedeelde ervaring: " + String(run.scene_snapshot.title ?? run.scene_key), "Shared experience: " + String(run.scene_snapshot.title ?? run.scene_key))}>
                <div>
                  <strong>{String(run.scene_snapshot.title ?? run.scene_key)}</strong>
                  <small>{t("Je neemt deel als gast ·", "You are a participant ·")} {run.status === "active" ? t("Actief", "Active") : t("Gepauzeerd", "Paused")}</small>
                  <div className="cw-participant-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label={t("Voortgang van " + String(run.scene_snapshot.title ?? run.scene_key), "Progress for " + String(run.scene_snapshot.title ?? run.scene_key))}>
                    <span style={{ width: progress + "%" }} />
                  </div>
                  <small>{t("Fase", "Step")} {completedSteps} / {totalSteps} · {progress}%</small>
                </div>
                <button type="button" className="cw-danger" disabled={busy} aria-label={t("Toestemming intrekken voor " + String(run.scene_snapshot.title ?? run.scene_key), "Withdraw consent for " + String(run.scene_snapshot.title ?? run.scene_key))} onClick={() => void withdrawSharedConsent(run.id)}>{t("Toestemming intrekken en stoppen", "Withdraw consent and stop")}</button>
              </div>
            );
          })}</div>}
          <div className="cw-saved-list"><h3>{t("Uitnodigingen en toestemmingen", "Invitations and consent")} <span>{experienceInvites.length}</span></h3>{experienceInvites.length ? experienceInvites.map((invite) => {
            const status = getInvitationDisplayStatus(invite);
            const statusLabel = status === "accepted" ? t("Toestemming ontvangen", "Consent received")
              : status === "revoked" ? t("Ingetrokken", "Revoked")
                : status === "expired" ? t("Verlopen", "Expired")
                  : t("Wacht op acceptatie", "Awaiting acceptance");
            const locale = language === "nl" ? "nl-NL" : "en-GB";
            const expiresLabel = formatInvitationDateTime(invite.expires_at, locale, t("onbekend", "unknown"));
            const acceptedLabel = invite.accepted_at
              ? " · " + t("Geaccepteerd", "Accepted") + " " + formatInvitationDateTime(invite.accepted_at, locale, t("onbekend", "unknown"))
              : "";
            return (
              <div className="cw-saved-row" key={invite.id} role="group" aria-label={t("Uitnodiging: " + statusLabel, "Invitation: " + statusLabel)}>
                <div>
                  <strong>{statusLabel}</strong>
                  <small>{t("Geldig tot", "Expires")} {expiresLabel}{acceptedLabel}</small>
                </div>
                {status === "pending" ? (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={t("Uitnodiging intrekken die verloopt op " + expiresLabel, "Revoke invitation expiring " + expiresLabel)}
                    onClick={() => void revokeInvite(invite)}
                  >{t("Intrekken", "Revoke")}</button>
                ) : null}
              </div>
            );
          }) : <p className="cw-empty-state">{t("Er zijn nog geen uitnodigingen. Een nieuwe uitnodiging blijft altijd vrijwillig en tijdelijk.", "There are no invitations yet. Every invitation remains voluntary and time-limited.")}</p>}</div>
          <div className="cw-saved-list"><h3>{t("Eerdere uitnodigingsconcepten", "Previous invitation drafts")} <span>{records.invitation.length}</span></h3>{records.invitation.length ? records.invitation.map((record) => {
            const draftTitle = String(record.payload.title ?? t("Uitnodiging", "Invitation"));
            const draftDate = formatInvitationDate(record.updated_at, language === "nl" ? "nl-NL" : "en-GB", t("onbekend", "unknown"));
            return (
              <div className="cw-saved-row" key={record.record_key} role="group" aria-label={t("Uitnodigingsconcept: " + draftTitle, "Invitation draft: " + draftTitle)}>
                <div>
                  <strong>{draftTitle}</strong>
                  <small>{record.payload.shareStatus === "shared" ? t("Gedeeld", "Shared") : t("Concept", "Draft")} · {draftDate}</small>
                </div>
                <button
                  type="button"
                  aria-label={t("Uitnodigingsconcept openen: " + draftTitle, "Open invitation draft: " + draftTitle)}
                  onClick={() => { setInviteTitle(String(record.payload.title ?? "")); setInviteMessage(String(record.payload.message ?? "")); }}
                >{t("Open", "Open")}</button>
              </div>
            );
          }) : <p className="cw-empty-state">{t("Nog geen uitnodigingsconcepten bewaard.", "No invitation drafts have been saved yet.")}</p>}</div>
        </section>
      )}

      {tab === "dominion" && (
        <section id="cw-active-panel" role="tabpanel" aria-labelledby={`cw-tab-${tab}`} tabIndex={0} className="cw-section cw-section--dominion">
          <div className="cw-section-heading"><span className="cw-kicker">KNOW YOUR DYNAMIC</span><h2><ShieldCheck /> The Dominion</h2><p>{t("Een persoonlijk dynamiekprofiel als hulpmiddel voor gesprekken en afstemming. Dit profiel is nooit toestemming voor een toekomstige handeling.", "A personal dynamics profile to support conversations and alignment. This profile is never consent for a future action.")}</p></div>
          {isDominionProfileVisible(remoteProfileId, dominionLoadedFor) ? (
            <>
              <div className="cw-form-panel">
                <label>{t("Voorkeursrol of dynamiek", "Preferred role or dynamic")}<input value={domRole} onChange={(event) => setDomRole(event.target.value)} maxLength={100} /></label>
                <DominionRoleSuggestions language={language} value={domRole} onChange={setDomRole} />
                <label>{t("Aanspreekvorm of titel", "Preferred form of address or title")}<input value={domAddress} onChange={(event) => setDomAddress(event.target.value)} maxLength={100} /></label>
                <label>{t("Harde grenzen · niet onderhandelbaar", "Hard limits · non-negotiable")}<textarea rows={3} value={domHardLimits} onChange={(event) => setDomHardLimits(event.target.value)} maxLength={2500} /></label>
                <label>{t("Zachte grenzen · eerst bespreken", "Soft limits · discuss first")}<textarea rows={3} value={domSoftLimits} onChange={(event) => setDomSoftLimits(event.target.value)} maxLength={2500} /></label>
                <label>{t("Aftercare die bij jou past", "Aftercare that works for you")}<textarea rows={3} value={domAftercare} onChange={(event) => setDomAftercare(event.target.value)} maxLength={1800} /></label>
                <button type="button" className="cw-primary" onClick={() => void saveDominion()} disabled={busy || !remoteProfileId}><Save size={15} />{t("Profiel privé opslaan", "Save private profile")}</button>
              </div>
              <p className="cw-privacy-note">{t("Je kunt dit profiel op ieder moment aanpassen of verwijderen. Iedere scène vraagt opnieuw om expliciete, actuele toestemming.", "You can edit or delete this profile at any time. Every scene still requires fresh, explicit consent.")}</p>
            </>
          ) : (
            <div className="cw-form-panel" role="status" aria-live="polite">
              <p>{!remoteProfileId
                ? t("Meld je aan om je privéprofiel te bekijken.", "Sign in to view your private profile.")
                : loading
                  ? t("Je privéprofiel wordt veilig geladen…", "Your private profile is loading securely…")
                  : t("Je privéprofiel kon niet worden geladen. Open de module opnieuw om het opnieuw te proberen.", "Your private profile could not be loaded. Reopen the module to try again.")}</p>
            </div>
          )}

        </section>
      )}

      {tab === "deck" && (
        <section id="cw-active-panel" role="tabpanel" aria-labelledby={`cw-tab-${tab}`} tabIndex={0} className="cw-section cw-section--deck">
          <div className="cw-section-heading"><span className="cw-kicker">CONTENT THAT GROWS WITH YOU</span><h2><Star /> The Ritual Deck</h2><p>{t("Reflectiekaarten voor verbinding, grenzen en aftercare. Voeg je eigen kaarten toe; iedere trekking wordt in je privégeschiedenis bewaard.", "Reflection cards for connection, boundaries and aftercare. Add your own cards; every draw is saved to your private history.")}</p></div>
          <div className="cw-ritual-card" aria-live="polite" aria-atomic="true">{visibleCurrentCard ? <><span className="cw-kicker">{t("JOUW KAART", "YOUR CARD")}</span><strong>{visibleCurrentCard.title}</strong><p>{visibleCurrentCard.text}</p></> : <><span className="cw-kicker">THE RITUAL DECK</span><p>{t("Trek een kaart om een nieuw gesprek te openen.", "Draw a card to open a new conversation.")}</p></>}<button type="button" className="cw-primary" onClick={() => void drawRitualCard()} disabled={busy || !remoteProfileId || !ritualDeckVisible}><Sparkles size={15} />{t("Trek een kaart", "Draw a card")}</button></div>
          <div className="cw-form-panel cw-roulette-panel">
            <div className="cw-section-heading"><span className="cw-kicker">A GAME OF CHOICE</span><h3><Sparkles /> Roulette of Desire</h3><p>{t("Laat een vraag of fantasieprompt verschijnen. Het is een uitnodiging tot gesprek, nooit een opdracht. Alles blijft vrijwillig.", "Reveal a question or fantasy prompt. It is an invitation to talk, never an instruction. Everything stays voluntary.")}</p></div>
            <div className="cw-roulette-result" aria-live="polite" aria-atomic="true">
              {roulettePrompt ? (
                <>
                  <span className="cw-kicker">{language === "nl" ? roulettePrompt.category : roulettePrompt.categoryEn}</span>
                  <strong>{language === "nl" ? roulettePrompt.title : roulettePrompt.titleEn}</strong>
                  <p>{language === "nl" ? roulettePrompt.nl : roulettePrompt.en}</p>
                </>
              ) : (
                <p>{t("De roulette staat stil. Draai wanneer jullie er allebei zin in hebben.", "The roulette is waiting. Spin when you both feel like it.")}</p>
              )}
            </div>
            <div className="cw-card-actions">
              <button type="button" className="cw-primary" onClick={() => void spinRouletteOfDesire()} disabled={busy || !remoteProfileId || !ritualDeckVisible}><Sparkles size={15} />{t("Draai de roulette", "Spin the roulette")}</button>
              <button type="button" onClick={passRoulettePrompt} disabled={!roulettePrompt || busy}>{t("PASS · Sla over", "PASS · Skip")}</button>
              <button type="button" className="cw-danger" onClick={stopRoulette} disabled={!roulettePrompt || busy}>{t("STOP · Sluit roulette", "STOP · End roulette")}</button>
            </div>
            <p className="cw-privacy-note">{t("Je mag altijd passen of stoppen. Een uitkomst is geen toestemming. Bespreek grenzen opnieuw voordat jullie iets anders doen.", "You can always pass or stop. A result is not consent. Revisit boundaries before doing anything else.")}</p>
            <button type="button" className="cw-text-button" onClick={onOpenSafetyPlan}><ShieldCheck size={14} />{t("Open veiligheidsplan", "Open safety plan")}</button>
          </div>
          <div className="cw-form-panel">
            <h3>{t("Maak je eigen kaart", "Create your own card")}</h3>
            <label>{t("Kaarttitel", "Card title")}<input value={customCardTitle} onChange={(event) => setCustomCardTitle(event.target.value)} maxLength={90} /></label>
            <label>{t("Reflectievraag of ritueel", "Reflection prompt or ritual")}<textarea rows={3} value={customCardText} onChange={(event) => setCustomCardText(event.target.value)} maxLength={500} /></label>
            <button type="button" className="cw-primary" onClick={() => void saveCustomRitualCard()} disabled={busy || !remoteProfileId || !ritualDeckVisible || !customCardTitle.trim() || !customCardText.trim()}><Plus size={15} />{t("Kaart toevoegen", "Add card")}</button>
          </div>
          <div className="cw-saved-list">
            <h3>{t("Eigen kaarten", "Custom cards")} <span>{customRitualCards.length}</span></h3>
            {!ritualDeckVisible ? (
              <p className="cw-empty-state" role="status" aria-live="polite">
                {!remoteProfileId
                  ? t("Meld je aan om je privékaarten en geschiedenis te bekijken.", "Sign in to view your private cards and history.")
                  : loading
                    ? t("Je privékaarten worden veilig geladen…", "Your private cards are loading securely…")
                    : t("Je privékaarten konden niet worden geladen. Open de module opnieuw om opnieuw te proberen.", "Your private cards could not be loaded. Reopen the module to try again.")}
              </p>
            ) : customRitualCards.length ? customRitualCards.map((card) => (
              <div className="cw-saved-row" key={card.id}>
                <div><strong>{card.title}</strong><small>{card.text}</small></div>
                <button type="button" onClick={() => void drawSpecificRitualCard(card)} disabled={busy}>{t("Trek", "Draw")}</button>
                <button type="button" onClick={() => void removeRitualRecord(card.id)} disabled={busy} aria-label={t(`Verwijder kaart: ${card.title}`, `Delete card: ${card.title}`)}><Trash2 size={14} /></button>
              </div>
            )) : <p className="cw-empty-state">{t("Je eigen kaarten verschijnen hier zodra je de eerste toevoegt.", "Your custom cards will appear here after you add the first one.")}</p>}
          </div>
          {ritualDeckVisible && (
            <div className="cw-saved-list">
              <h3>{t("Recente trekkingen", "Recent draws")} <span>{ritualDrawHistory.length}</span></h3>
              {ritualDrawHistory.length ? ritualDrawHistory.map((draw) => (
                <div className="cw-saved-row" key={draw.id}>
                  <div>
                    <strong>{draw.title}</strong>
                    <small>{draw.text}</small>
                    <small>{draw.drawnAt
                      ? new Date(draw.drawnAt).toLocaleString(language === "nl" ? "nl-NL" : "en-GB")
                      : t("Datum onbekend", "Date unavailable")}</small>
                  </div>
                  <button type="button" onClick={() => void removeRitualRecord(draw.id)} disabled={busy} aria-label={t(`Verwijder trekking: ${draw.title}`, `Delete draw: ${draw.title}`)}><Trash2 size={14} /></button>
                </div>
              )) : <p className="cw-empty-state">{t("Je trekkingen verschijnen hier nadat je een kaart hebt getrokken.", "Your draws will appear here after you draw a card.")}</p>}
            </div>
          )}
        </section>
      )}

      {tab === "club" && (
        <section id="cw-active-panel" role="tabpanel" aria-labelledby={`cw-tab-${tab}`} tabIndex={0} className="cw-section cw-section--club">
          <div className="cw-section-heading"><span className="cw-kicker">YOUR LONG GAME</span><h2><Sparkles /> The Midnight Club</h2><p>{t("Een privéoverzicht dat groeit door wat je daadwerkelijk ontwerpt, bewaart en afrondt. Geen nepstreaks of willekeurige punten.", "A private overview that grows through what you actually design, save and complete. No fake streaks or random points.")}</p></div>
          <div className="cw-member-card"><span className="cw-kicker">MIDNIGHT MEMBER</span><strong>LEVEL {String(memberLevel).padStart(2, "0")}</strong><p>{t("Je lidmaatschap groeit met bewuste ervaringen en eigen creaties.", "Your membership grows through intentional experiences and personal creations.")}</p></div>
          <div className="cw-stats-grid">
            <div><strong>{completedRuns}</strong><span>{t("Ervaringen afgerond", "Runs completed")}</span></div>
            <div><strong>{sceneCount}</strong><span>{t("Eigen scènes", "Custom scenes")}</span></div>
            <div><strong>{vaultRecords.length}</strong><span>{t("Kluisnotities", "Vault notes")}</span></div>
            <div><strong>{ritualDrawCount}</strong><span>{t("Kaarten getrokken", "Cards drawn")}</span></div>
            <div><strong>{records.invitation.length}</strong><span>{t("Uitnodigingen", "Invitations")}</span></div>
            <div><strong>{unlocked.size}</strong><span>{t("Badges verdiend", "Badges earned")}</span></div>
            <div><strong>{interactionCount}</strong><span>{t("Keuzes gemaakt", "Choices made")}</span></div>
          </div>
          <div className="cw-badges"><h3>{t("Jouw mijlpalen", "Your milestones")}</h3>{MILESTONES.map((item) => <div key={item[0]} className={unlocked.has(item[0]) ? "earned" : ""}><span>{unlocked.has(item[0]) ? <CheckCircle2 size={17} /> : <Star size={17} />}</span><div><strong>{item[1]}</strong><small>{language === "nl" ? item[2] : item[3]}</small></div><em>{unlocked.has(item[0]) ? t("ONTGRENDELD", "UNLOCKED") : t("NOG TE VERDIENEN", "LOCKED")}</em></div>)}</div>
          <div className="cw-form-panel"><h3>{t("Jouw gegevens blijven van jou", "Your data stays yours")}</h3><p>{t("Exporteer een back-up of verwijder alle gegevens van deze acht onderdelen. Kluisnotities blijven versleuteld in de export.", "Export a backup or delete all data from these eight modules. Vault notes remain encrypted in the export.")}</p><div className="cw-card-actions"><button type="button" className="cw-primary" onClick={exportBackup} disabled={!remoteProfileId}><Download size={15} />{t("Exporteer back-up", "Export backup")}</button><button type="button" className="cw-danger" onClick={() => void deleteAllWorldData()} disabled={busy || !remoteProfileId}><Trash2 size={15} />{t("Verwijder alle World-gegevens", "Delete all World data")}</button></div></div>
          <div className="cw-saved-list"><h3>{t("Recente ervaringen", "Recent experiences")} <span>{runs.length}</span></h3>{runs.length ? runs.slice(0, 8).map((run) => <div className="cw-saved-row" key={run.id}><div><strong>{String(run.scene_snapshot.title ?? run.scene_key)}</strong><small>{run.status.toUpperCase()} · {new Date(run.updated_at).toLocaleString(language === "nl" ? "nl-NL" : "en-GB")}</small></div><span>{run.current_step}/{run.total_steps}</span></div>) : <p className="cw-empty-state">{t("Je eerste afgeronde ervaring verschijnt hier.", "Your first completed experience will appear here.")}</p>}</div>
        </section>
      )}

      <footer className="cw-footer"><span><LockKeyhole size={12} /> PRIVATE BY DESIGN</span><span>{t("Jouw account · Jouw grenzen · Jouw regie", "Your account · Your boundaries · Your control")}</span></footer>
    </main>
    {showEmergencyDock && (
      <aside className="cw-emergency-dock" role="group" aria-label={t("Directe veiligheidsbediening", "Immediate safety controls")}>
        <div className="cw-emergency-dock-copy">
          <span>{t("VEILIGHEID · DIRECT", "SAFETY · IMMEDIATE")}</span>
          <strong>{startPending && !activeEmergencyRun && !recoverableRun
            ? t("Start wordt bevestigd", "Start is being confirmed")
            : emergencyRunStatus === "paused"
              ? t("Ervaring gepauzeerd", "Experience paused")
              : t("Ervaring actief", "Experience active")}</strong>
        </div>
        {activeEmergencyRun && emergencyRunStatus === "active" && (
          <button
            type="button"
            className="cw-emergency-pause"
            onClick={() => void pauseScene()}
            disabled={busy || stopPending}
            aria-label={t("Ervaring onmiddellijk pauzeren", "Pause experience immediately")}
          >
            <Pause size={15} /> {t("PAUZE", "PAUSE")}
          </button>
        )}
        <button
          type="button"
          className="cw-emergency-stop"
          onClick={() => {
            if (activeEmergencyRun) void stopScene();
            else if (recoverableRun) void stopRecoverableRun(recoverableRun);
            else if (startPending) void stopScene();
          }}
          disabled={stopPending}
          aria-label={startPending && !activeEmergencyRun && !recoverableRun
            ? t("Start onmiddellijk annuleren", "Cancel pending start immediately")
            : t("Ervaring onmiddellijk stoppen", "Stop experience immediately")}
        >
          <Square size={15} /> {t("STOP NU", "STOP NOW")}
        </button>
      </aside>
    )}
    </>
  );
}
