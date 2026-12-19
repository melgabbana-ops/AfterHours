/**
 * Kink Test reflection model and reward contract.
 * XP is never granted by the browser. The 120 XP value is reserved for a
 * verified server-side award flow; this client does not assume that one exists.
 * Answers and results are intentionally kept in component memory only.
 */
export const KINK_TEST_REWARD_XP = 120;
export const KINK_TEST_VERSION = "ah-kink-profile-v2";

/**
 * Namespaces the in-memory Kink Test instance by account and local profile.
 * React remounts the test when either identity changes, preventing answers or
 * results from one profile being shown in another profile under the same account.
 */
export function getKinkTestSessionKey(accountId: string | null | undefined, localProfileId: string): string {
  const normalizedAccountId = typeof accountId === "string" ? accountId.trim() : "";
  const normalizedLocalProfileId = typeof localProfileId === "string" ? localProfileId.trim() : "";
  const profileScope = normalizedLocalProfileId || "anonymous";
  return normalizedAccountId
    ? "account:" + normalizedAccountId + ":profile:" + profileScope
    : "local:" + profileScope;
}


export const KINK_TEST_STYLES = [
  "dominant",
  "submissive",
  "switch",
  "sensory",
  "roleplay",
  "service",
] as const;

export type KinkTestStyle = (typeof KINK_TEST_STYLES)[number];

export type KinkTestQuestion = {
  id: string;
  style: KinkTestStyle;
  nl: string;
  en: string;
};

export const KINK_TEST_STYLE_COPY: Record<
  KinkTestStyle,
  {
    titleNL: string;
    titleEN: string;
    descriptionNL: string;
    descriptionEN: string;
    reflectionPromptNL: string;
    reflectionPromptEN: string;
  }
> = {
  dominant: {
    titleNL: "Dominant",
    titleEN: "Dominant",
    descriptionNL: "Je vindt het interessant om binnen expliciete afspraken initiatief en regie te nemen. Verantwoordelijkheid, check-ins en grenzen horen daar altijd bij.",
    descriptionEN: "You are interested in taking initiative and leading within explicit agreements. Responsibility, check-ins and boundaries remain part of that role.",
    reflectionPromptNL: "Welke regie wil je verkennen, welke verantwoordelijkheid hoort daarbij en welke grenzen zijn niet onderhandelbaar?",
    reflectionPromptEN: "What kind of leadership would you like to explore, what responsibility comes with it, and which boundaries are non-negotiable?",
  },
  submissive: {
    titleNL: "Submissive",
    titleEN: "Submissive",
    descriptionNL: "Je bent nieuwsgierig naar vrijwillige overgave binnen zelfgekozen grenzen. Duidelijke afspraken en de mogelijkheid om direct te pauzeren of stoppen blijven centraal.",
    descriptionEN: "You are curious about freely chosen surrender within your own boundaries. Clear agreements and the ability to pause or stop immediately remain central.",
    reflectionPromptNL: "Welke vormen van vrijwillige overgave spreken je aan, en wat blijft absoluut buiten de afspraak?",
    reflectionPromptEN: "Which forms of freely chosen surrender appeal to you, and what must remain outside the agreement?",
  },
  switch: {
    titleNL: "Switch",
    titleEN: "Switch",
    descriptionNL: "Je staat open voor zowel leiden als volgen. Welke rol goed voelt, hangt af van de persoon, het moment en opnieuw besproken afspraken.",
    descriptionEN: "You are open to both leading and following. Which role feels right depends on the person, the moment and agreements revisited together.",
    reflectionPromptNL: "Wat helpt je bepalen wanneer leiden, volgen of wisselen goed voelt?",
    reflectionPromptEN: "What helps you decide when leading, following or switching feels right?",
  },
  sensory: {
    titleNL: "Sensory play",
    titleEN: "Sensory play",
    descriptionNL: "Zintuiglijke prikkels, contrasten en tempo kunnen je aanspreken. Opbouw, afstemming en duidelijke stopregels bepalen wat prettig en veilig voelt.",
    descriptionEN: "Sensory stimuli, contrast and pacing may appeal to you. Gradual progression, communication and clear stop rules help define what feels comfortable and safe.",
    reflectionPromptNL: "Welke prikkels zijn welkom, twijfelachtig of uitgesloten, en hoe spreken jullie check-ins af?",
    reflectionPromptEN: "Which sensations are welcome, uncertain or off-limits, and how will you agree on check-ins?",
  },
  roleplay: {
    titleNL: "Roleplay",
    titleEN: "Roleplay",
    descriptionNL: "Verhalen, personages en afgesproken machtsdynamieken spreken je verbeelding aan. Fantasie blijft duidelijk onderscheiden van wat in het echt is afgesproken.",
    descriptionEN: "Stories, characters and agreed power dynamics appeal to your imagination. Fantasy stays clearly distinct from what is actually agreed in real life.",
    reflectionPromptNL: "Welke rollen of thema's blijven fantasie, en wat zouden jullie samen expliciet willen afspreken?",
    reflectionPromptEN: "Which roles or themes remain fantasy, and what would you both explicitly want to agree on?",
  },
  service: {
    titleNL: "Service & protocol",
    titleEN: "Service & protocol",
    descriptionNL: "Je vindt het interessant om aandacht, service of protocol als bewuste dynamiek te verkennen. Wederkerigheid, vrijwilligheid en grenzen blijven helder.",
    descriptionEN: "You are interested in exploring care, service or protocol as an intentional dynamic. Mutuality, free choice and boundaries remain clear.",
    reflectionPromptNL: "Welke service of protocollen voelen vrijwillig en wederkerig, en hoe houd je ruimte voor nee en STOP?",
    reflectionPromptEN: "Which forms of service or protocol feel freely chosen and mutual, and how will you keep room for no and STOP?",
  },
};

export const KINK_TEST_QUESTIONS: readonly KinkTestQuestion[] = [
  {
    id: "dominant-01",
    style: "dominant",
    nl: "Ik vind het interessant om binnen vooraf besproken grenzen de leiding te nemen.",
    en: "I am interested in taking the lead within boundaries discussed beforehand.",
  },
  {
    id: "dominant-02",
    style: "dominant",
    nl: "Ik haal voldoening uit het vormgeven van een consensuele scène, inclusief tempo, check-ins en een duidelijk einde.",
    en: "I enjoy shaping a consensual scene, including its pace, check-ins and a clear ending.",
  },
  {
    id: "dominant-03",
    style: "dominant",
    nl: "Ik wil verantwoordelijkheid dragen voor het bewaken van afgesproken grenzen en signalen.",
    en: "I want to take responsibility for respecting agreed boundaries and signals.",
  },
  {
    id: "submissive-01",
    style: "submissive",
    nl: "Vrijwillig de leiding uit handen geven binnen mijn eigen grenzen spreekt mij aan.",
    en: "Freely giving up the lead within my own boundaries appeals to me.",
  },
  {
    id: "submissive-02",
    style: "submissive",
    nl: "Een afgesproken vorm van gehoorzaamheid of overgave kan mij aanspreken wanneer ik altijd kan pauzeren of stoppen.",
    en: "An agreed form of obedience or surrender may appeal to me when I can always pause or stop.",
  },
  {
    id: "submissive-03",
    style: "submissive",
    nl: "Ik wil vooraf bespreken welke woorden, opdrachten of dynamieken voor mij wel, niet of misschien passen.",
    en: "I want to discuss beforehand which words, tasks or dynamics are a yes, no or maybe for me.",
  },
  {
    id: "switch-01",
    style: "switch",
    nl: "Ik ben nieuwsgierig naar zowel dominante als submissieve rollen.",
    en: "I am curious about both dominant and submissive roles.",
  },
  {
    id: "switch-02",
    style: "switch",
    nl: "Ik vind het prettig als rollen per persoon, moment of ervaring kunnen verschillen.",
    en: "I like the possibility that roles can differ by person, moment or experience.",
  },
  {
    id: "switch-03",
    style: "switch",
    nl: "Ik wil vooraf kunnen afspreken hoe we een rolwisseling aangeven en pauzeren.",
    en: "I want to agree beforehand on how we signal a role change and pause.",
  },
  {
    id: "sensory-01",
    style: "sensory",
    nl: "Zintuiglijk spel zoals blinddoeken, texturen, temperatuur of geluid maakt me nieuwsgierig.",
    en: "Sensory play such as blindfolds, textures, temperature or sound makes me curious.",
  },
  {
    id: "sensory-02",
    style: "sensory",
    nl: "Ik vind het interessant om met intensiteit en tempo te experimenteren, met duidelijke check-ins.",
    en: "I am interested in exploring intensity and pacing with clear check-ins.",
  },
  {
    id: "sensory-03",
    style: "sensory",
    nl: "Ik wil zelf kunnen aangeven welke prikkels welkom, twijfelachtig of uitgesloten zijn.",
    en: "I want to decide which sensations are welcome, uncertain or off-limits.",
  },
  {
    id: "roleplay-01",
    style: "roleplay",
    nl: "Rollenspel, personages of afgesproken scenario's spreken mijn verbeelding aan.",
    en: "Roleplay, characters or agreed scenarios appeal to my imagination.",
  },
  {
    id: "roleplay-02",
    style: "roleplay",
    nl: "Een gekozen thema, outfit of setting kan een ervaring betekenisvoller maken.",
    en: "A chosen theme, outfit or setting can make an experience more meaningful.",
  },
  {
    id: "roleplay-03",
    style: "roleplay",
    nl: "Ik vind het prettig als fantasie en echte grenzen vooraf duidelijk van elkaar worden onderscheiden.",
    en: "I like fantasy and real-life boundaries to be clearly distinguished beforehand.",
  },
  {
    id: "service-01",
    style: "service",
    nl: "Een vrijwillige service- of verzorgende rol kan mij aanspreken.",
    en: "A freely chosen service or caring role may appeal to me.",
  },
  {
    id: "service-02",
    style: "service",
    nl: "Ik vind het interessant om duidelijke protocollen of rituelen samen af te spreken.",
    en: "I am interested in agreeing on clear protocols or rituals together.",
  },
  {
    id: "service-03",
    style: "service",
    nl: "Ik wil bespreken hoe wederkerigheid, waardering en de mogelijkheid om te stoppen behouden blijven.",
    en: "I want to discuss how mutuality, appreciation and the ability to stop are preserved.",
  },
] as const;

export type KinkTestScore = {
  style: KinkTestStyle;
  score: number;
  maxScore: number;
  percent: number;
};

export type KinkTestResult = {
  version: string;
  scores: KinkTestScore[];
  leadingStyles: KinkTestStyle[];
};

export type KinkTestReflectionPrompt = {
  style: KinkTestStyle;
  styleLabel: string;
  prompt: string;
};

export type KinkTestReflectionLens = {
  title: string;
  styleLabels: string[];
  reflectionPrompts: KinkTestReflectionPrompt[];
  note: string;
};

/** Builds a non-prescriptive, in-memory reflection summary for the Experience Engine. */
export function getKinkTestReflectionLens(
  styles: readonly string[],
  language: "nl" | "en",
): KinkTestReflectionLens | null {
  const leadingStyles = KINK_TEST_STYLES.filter((style) => styles.includes(style));
  if (leadingStyles.length === 0) return null;

  return {
    title: language === "nl" ? "Jouw reflectielens" : "Your reflection lens",
    styleLabels: leadingStyles.map((style) =>
      language === "nl" ? KINK_TEST_STYLE_COPY[style].titleNL : KINK_TEST_STYLE_COPY[style].titleEN
    ),
    reflectionPrompts: leadingStyles.map((style) => ({
      style,
      styleLabel: language === "nl" ? KINK_TEST_STYLE_COPY[style].titleNL : KINK_TEST_STYLE_COPY[style].titleEN,
      prompt: language === "nl"
        ? KINK_TEST_STYLE_COPY[style].reflectionPromptNL
        : KINK_TEST_STYLE_COPY[style].reflectionPromptEN,
    })),
    note: language === "nl"
      ? "Gebruik dit als vrijwillige gespreksstarter. Het kiest geen scène, rol of opdracht en vervangt nooit actuele, expliciete toestemming."
      : "Use this as an optional conversation starter. It does not choose a scene, role or task, and never replaces current, explicit consent.",
  };
}

export function isKinkTestAnswersComplete(answers: unknown): answers is Record<string, number> {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) return false;

  const values = answers as Record<string, unknown>;
  const questionIds = KINK_TEST_QUESTIONS.map((question) => question.id);
  if (Object.keys(values).length !== questionIds.length) return false;

  return questionIds.every((id) => {
    if (!Object.prototype.hasOwnProperty.call(values, id)) return false;
    const value = values[id];
    return Number.isInteger(value) && typeof value === "number" && value >= 1 && value <= 5;
  });
}

export function calculateKinkTestResult(answers: unknown): KinkTestResult | null {
  if (!isKinkTestAnswersComplete(answers)) return null;

  const scores = KINK_TEST_STYLES.map((style): KinkTestScore => {
    const questions = KINK_TEST_QUESTIONS.filter((question) => question.style === style);
    const score = questions.reduce((total, question) => total + answers[question.id], 0);
    const maxScore = questions.length * 5;
    return {
      style,
      score,
      maxScore,
      percent: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
    };
  });

  const highestScore = Math.max(...scores.map((item) => item.score));
  return {
    version: KINK_TEST_VERSION,
    scores,
    leadingStyles: scores.filter((item) => item.score === highestScore).map((item) => item.style),
  };
}
