import { describe, expect, it } from "vitest";
import cinematicWorldSource from "./CinematicWorld.tsx?raw";
import {
  calculateKinkTestResult,
  isKinkTestAnswersComplete,
  KINK_TEST_QUESTIONS,
  KINK_TEST_REWARD_XP,
  KINK_TEST_STYLES,
  KINK_TEST_STYLE_COPY,
  KINK_TEST_VERSION,
  getKinkTestSessionKey,
  getKinkTestReflectionLens,
} from "./kinkTest";

function answersFor(getValue: (style: string, index: number) => number) {
  return Object.fromEntries(KINK_TEST_QUESTIONS.map((question, index) => [
    question.id,
    getValue(question.style, index),
  ]));
}

describe("Kink Test reflection model", () => {
  it("provides three reflection questions for each of the six play styles", () => {
    expect(KINK_TEST_VERSION).toBe("ah-kink-profile-v2");
    expect(KINK_TEST_STYLES).toEqual(["dominant", "submissive", "switch", "sensory", "roleplay", "service"]);
    for (const style of KINK_TEST_STYLES) {
      expect(KINK_TEST_QUESTIONS.filter((question) => question.style === style)).toHaveLength(3);
    }
    expect(new Set(KINK_TEST_QUESTIONS.map((question) => question.id)).size).toBe(18);
  });

  it("does not produce a result until every answer is valid", () => {
    expect(isKinkTestAnswersComplete({})).toBe(false);
    expect(calculateKinkTestResult({})).toBeNull();
    expect(calculateKinkTestResult(null)).toBeNull();
    expect(calculateKinkTestResult([])).toBeNull();
  });

  it("rejects values outside the five-point response scale and unexpected keys", () => {
    for (const value of [0, 6, 2.5, "5", null]) {
      const answers = answersFor(() => 3);
      answers["dominant-01"] = value as number;
      expect(isKinkTestAnswersComplete(answers)).toBe(false);
    }
    const withExtra = answersFor(() => 3);
    withExtra.unexpected = 3;
    expect(isKinkTestAnswersComplete(withExtra)).toBe(false);
  });

  it("identifies a clear leading style and calculates normalized scores", () => {
    const result = calculateKinkTestResult(answersFor((style) => style === "dominant" ? 5 : 2));
    expect(result?.leadingStyles).toEqual(["dominant"]);
    expect(result?.scores.find((score) => score.style === "dominant")).toEqual({
      style: "dominant",
      score: 15,
      maxScore: 15,
      percent: 100,
    });
    expect(result?.scores.find((score) => score.style === "submissive")?.percent).toBe(40);
  });

  it("preserves ties as a mixed profile instead of forcing a single label", () => {
    const result = calculateKinkTestResult(answersFor(() => 4));
    expect(result?.leadingStyles).toEqual([...KINK_TEST_STYLES]);
  });

  it("creates a deterministic, non-prescriptive reflection lens from valid leading styles", () => {
    expect(getKinkTestReflectionLens([], "nl")).toBeNull();
    expect(getKinkTestReflectionLens(["unknown"], "nl")).toBeNull();

    const dutch = getKinkTestReflectionLens(["sensory", "dominant", "sensory"], "nl");
    expect(dutch).toEqual({
      title: "Jouw reflectielens",
      styleLabels: ["Dominant", "Sensory play"],
      reflectionPrompts: [
        {
          style: "dominant",
          styleLabel: "Dominant",
          prompt: KINK_TEST_STYLE_COPY.dominant.reflectionPromptNL,
        },
        {
          style: "sensory",
          styleLabel: "Sensory play",
          prompt: KINK_TEST_STYLE_COPY.sensory.reflectionPromptNL,
        },
      ],
      note: "Gebruik dit als vrijwillige gespreksstarter. Het kiest geen scène, rol of opdracht en vervangt nooit actuele, expliciete toestemming.",
    });

    const english = getKinkTestReflectionLens(["switch"], "en");
    expect(english?.title).toBe("Your reflection lens");
    expect(english?.styleLabels).toEqual(["Switch"]);
    expect(english?.reflectionPrompts).toEqual([{
      style: "switch",
      styleLabel: KINK_TEST_STYLE_COPY.switch.titleEN,
      prompt: KINK_TEST_STYLE_COPY.switch.reflectionPromptEN,
    }]);
    expect(english?.note).toContain("never replaces current, explicit consent");
  });

  it("renders the leading styles' optional reflection prompts in the Experience Engine", () => {
    expect(cinematicWorldSource).toContain('<details className="cw-reflection-lens-details">');
    expect(cinematicWorldSource).toContain("reflectionLens.reflectionPrompts.map");
    expect(cinematicWorldSource).toContain('t("Open reflectievragen", "Open reflection prompts")');
    expect(cinematicWorldSource).toContain("getKinkTestReflectionLens(reflectionStyles, language)");
  });

  it("provides a bilingual, consent-aware reflection exercise for every kink dimension", () => {
    for (const style of KINK_TEST_STYLES) {
      expect(KINK_TEST_STYLE_COPY[style].reflectionPromptNL.trim().length).toBeGreaterThan(20);
      expect(KINK_TEST_STYLE_COPY[style].reflectionPromptEN.trim().length).toBeGreaterThan(20);
    }
    expect(KINK_TEST_STYLE_COPY.submissive.reflectionPromptNL).toContain("vrijwillige overgave");
    expect(KINK_TEST_STYLE_COPY.sensory.reflectionPromptEN).toContain("off-limits");
    expect(KINK_TEST_STYLE_COPY.service.reflectionPromptEN).toContain("STOP");
  });

  it("keeps the existing reward contract without granting XP in the client", () => {
    expect(KINK_TEST_REWARD_XP).toBe(120);
  });

  it("isolates the in-memory test instance across account and local identities", () => {
    expect(getKinkTestSessionKey("account-a", "local-profile")).toBe("account:account-a:profile:local-profile");
    expect(getKinkTestSessionKey("account-b", "local-profile")).toBe("account:account-b:profile:local-profile");
    expect(getKinkTestSessionKey("account-a", "profile-one")).not.toBe(getKinkTestSessionKey("account-a", "profile-two"));
    expect(getKinkTestSessionKey(null, "local-profile")).toBe("local:local-profile");
    expect(getKinkTestSessionKey("   ", "local-profile")).toBe("local:local-profile");
    expect(getKinkTestSessionKey(null, "   ")).toBe("local:anonymous");
    expect(getKinkTestSessionKey("same-id", "same-id")).not.toBe(getKinkTestSessionKey(null, "same-id"));
  });

});
