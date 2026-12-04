import promptSource from "./PromptLibrary.tsx?raw";
import { describe, expect, it } from "vitest";
import promptSource from "./PromptLibrary.tsx?raw";
import mainSource from "./main.tsx?raw";

describe("Prompt Library guided-experience access integration", () => {
  it("blocks direct game and Story chapter starts while consent or account access is unavailable", () => {
    const startGame = promptSource.slice(promptSource.indexOf("const startGame ="), promptSource.indexOf("const chooseSessionMode"));
    const startStoryChapter = promptSource.slice(promptSource.indexOf("const startStoryChapter ="), promptSource.indexOf("const chooseGameVariant"));
    expect(startGame).toContain("if (experienceStartBlockedReason) return;");
    expect(startStoryChapter).toContain("if (experienceStartBlockedReason) return;");
  });

  it("disables Story chapter and experience launch controls while access is blocked", () => {
    expect(promptSource).toContain('disabled={Boolean(experienceStartBlockedReason)} onClick={() => startStoryChapter(index)}');
    expect(promptSource).toContain('disabled={Boolean(experienceStartBlockedReason)} onClick={() => startGame(game.id)}');
    expect(promptSource).toContain('disabled={Boolean(experienceStartBlockedReason)} onClick={() => startStoryChapter(nextStoryChapterIndex)}');
  });

  it("shows an accessible bilingual access notice with an explicit recovery action", () => {
    expect(promptSource).toContain('className="consent-panel" role="alert" aria-live="assertive"');
    expect(promptSource).toContain("onClick={onRequestConsent}");
    expect(promptSource).toContain("Consent vereist voor begeleide ervaringen");
    expect(promptSource).toContain("Accountstatus niet bevestigd");
  });

  it("exits an active guided game and invalidates speech callbacks when access is lost", () => {
    const start = promptSource.indexOf("if (!experienceStartBlockedReason || !activeGame) return;");
    const end = promptSource.indexOf("}, [experienceStartBlockedReason, activeGame, sessionMode]);", start);
    const effect = promptSource.slice(start, end);
    expect(effect).toContain("cancelCurrentVoiceRecognition();");
    expect(effect.indexOf("cancelCurrentVoiceRecognition();")).toBeLessThan(effect.indexOf("window.speechSynthesis?.cancel();"));
    expect(effect).not.toContain("recognitionRef.current?.stop();");
    expect(effect).toContain("setActiveGame(null);");
    expect(effect).toContain("setVoicePaused(true);");
  });

  it("receives the consent and verified-account gate from the app shell", () => {
    expect(mainSource).toContain("getGuidedExperienceBlockReason({");
    expect(mainSource).toContain("experienceStartBlockedReason={experienceStartBlockedReason}");
    expect(mainSource).toContain("onRequestConsent={()=>{if(!consent)setScreen(\"consent\")");
  });
});


describe("Prompt Library bilingual controls", () => {
  it("localizes game launch, read-aloud, card actions, and back controls", () => {
    expect(promptSource).toContain('t("Start ervaring","Start experience")');
    expect(promptSource).toContain('t("🔊 Lees opdracht hardop voor","🔊 Read assignment aloud")');
    expect(promptSource).toContain('t("Markeer gedaan","Mark as done")');
    expect(promptSource).toContain('t("Gekopieerd","Copied")');
    expect(promptSource).toContain('t("Terug","Back")');
    expect(promptSource).not.toContain('> Terug</button>');
    expect(promptSource).not.toContain('>Gedaan</button>');
  });
});
