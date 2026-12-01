/**
 * Kink Test reflection model and reward contract.
 * XP is never granted by the browser. The 120 XP value is reserved for a
 * verified server-side award flow; this client does not assume that one exists.
 * Answers and results are intentionally kept in component memory only.
 */
export const KINK_TEST_REWARD_XP = 120;
export const KINK_TEST_VERSION = "ah-kink-profile-v1";

/**
 * Namespaces the in-memory Kink Test instance by identity. React remounts the
 * test when the active account changes, preventing one account's unfinished
 * answers or result from remaining visible in another account's profile.
 */
export function getKinkTestSessionKey(accountId: string | null | undefined, localProfileId: string): string {
  const normalizedAccountId = typeof accountId === "string" ? accountId.trim() : "";
  if (normalizedAccountId) return "account:" + normalizedAccountId;
  const normalizedLocalProfileId = typeof localProfileId === "string" ? localProfileId.trim() : "";
  return "local:" + (normalizedLocalProfileId || "anonymous");
}


export const KINK_TEST_STYLES = [
  "explorer",
  "strategist",
  "mystery",
  "social",
  "solo",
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
  { titleNL: string; titleEN: string; descriptionNL: string; descriptionEN: string }
> = {
  explorer: {
    titleNL: "Explorer",
    titleEN: "Explorer",
    descriptionNL: "Nieuwsgierig en onderzoekend. Je ontdekt graag nieuwe ideeën in je eigen tempo.",
    descriptionEN: "Curious and exploratory. You enjoy discovering new ideas at your own pace.",
  },
  strategist: {
    titleNL: "Strategist",
    titleEN: "Strategist",
    descriptionNL: "Structuur geeft ruimte. Heldere afspraken, rollen en grenzen helpen je ontspannen.",
    descriptionEN: "Structure creates room. Clear agreements, roles and boundaries help you feel at ease.",
  },
  mystery: {
    titleNL: "Mystery",
    titleEN: "Mystery",
    descriptionNL: "Sfeer en verbeelding spreken je aan. Ruimte voor verrassing blijft altijd binnen afgesproken kaders.",
    descriptionEN: "Atmosphere and imagination appeal to you. Room for surprise always stays within agreed boundaries.",
  },
  social: {
    titleNL: "Social",
    titleEN: "Social",
    descriptionNL: "Samen afstemmen staat centraal. Gesprek, check-ins en reflectie geven richting.",
    descriptionEN: "Shared alignment matters. Conversation, check-ins and reflection help guide the experience.",
  },
  solo: {
    titleNL: "Solo",
    titleEN: "Solo",
    descriptionNL: "Autonomie en zelfreflectie zijn belangrijk. Jij bepaalt je eigen tempo en wat je deelt.",
    descriptionEN: "Autonomy and self-reflection matter. You choose your own pace and what you share.",
  },
};

export const KINK_TEST_QUESTIONS: readonly KinkTestQuestion[] = [
  {
    id: "explorer-01",
    style: "explorer",
    nl: "Ik word nieuwsgierig van nieuwe, vooraf besproken ideeën of thema's.",
    en: "New ideas or themes appeal to me when they are discussed beforehand.",
  },
  {
    id: "explorer-02",
    style: "explorer",
    nl: "Ik ontdek graag verschillende rollen, machtsdynamieken of fantasiethema's zonder dat één rol vaststaat.",
    en: "I enjoy exploring different roles, power dynamics or fantasy themes without fixing myself to one role.",
  },
  {
    id: "explorer-03",
    style: "explorer",
    nl: "Ik vind het prettig om stap voor stap nieuwe vormen van consensuele beleving te verkennen.",
    en: "I like exploring new forms of consensual experiences one step at a time.",
  },
  {
    id: "strategist-01",
    style: "strategist",
    nl: "Een helder plan met afspraken, rollen en grenzen helpt mij ontspannen.",
    en: "A clear plan with agreements, roles and boundaries helps me relax.",
  },
  {
    id: "strategist-02",
    style: "strategist",
    nl: "Ik wil vooraf weten welke safewords, signalen en pauzemomenten we gebruiken.",
    en: "I want to agree on safewords, signals and pause points beforehand.",
  },
  {
    id: "strategist-03",
    style: "strategist",
    nl: "Ik vind het prettig om achteraf te bespreken wat goed werkte en wat aangepast mag worden.",
    en: "I like reviewing what worked well and what could be adjusted afterwards.",
  },
  {
    id: "mystery-01",
    style: "mystery",
    nl: "Sfeer, spanning en een beetje onvoorspelbaarheid spreken mij aan binnen duidelijke afspraken.",
    en: "Atmosphere, anticipation and a little unpredictability appeal to me within clear agreements.",
  },
  {
    id: "mystery-02",
    style: "mystery",
    nl: "Niet elk detail hoeft vooraf vast te liggen, zolang grenzen en stopregels helder zijn.",
    en: "Not every detail needs to be decided in advance, as long as boundaries and stop rules are clear.",
  },
  {
    id: "mystery-03",
    style: "mystery",
    nl: "Een gekozen thema, ritueel of sfeer kan voor mij belangrijker zijn dan een vast draaiboek.",
    en: "A chosen theme, ritual or atmosphere can matter more to me than a fixed script.",
  },
  {
    id: "social-01",
    style: "social",
    nl: "Ik ontdek voorkeuren graag samen via open gesprekken en wederzijdse afstemming.",
    en: "I enjoy discovering preferences together through open conversation and mutual alignment.",
  },
  {
    id: "social-02",
    style: "social",
    nl: "Regelmatige check-ins tijdens een ervaring helpen mij betrokken en comfortabel te blijven.",
    en: "Regular check-ins during an experience help me stay connected and comfortable.",
  },
  {
    id: "social-03",
    style: "social",
    nl: "Samen nabespreken helpt mij begrijpen wat voor mij werkt.",
    en: "Reflecting together afterwards helps me understand what works for me.",
  },
  {
    id: "solo-01",
    style: "solo",
    nl: "Ik verken mijn voorkeuren graag eerst zelfstandig en in mijn eigen tempo.",
    en: "I prefer exploring my preferences independently and at my own pace first.",
  },
  {
    id: "solo-02",
    style: "solo",
    nl: "Ik wil zelf bepalen wanneer ik iets deel, bespreek of uitprobeer.",
    en: "I want to decide for myself when I share, discuss or try something.",
  },
  {
    id: "solo-03",
    style: "solo",
    nl: "Schrijven of rustig reflecteren helpt mij mijn interesses en grenzen te verhelderen.",
    en: "Writing or quiet reflection helps me clarify my interests and boundaries.",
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

export type KinkTestReflectionLens = {
  title: string;
  styleLabels: string[];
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
