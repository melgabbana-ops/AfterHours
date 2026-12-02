import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, ShieldCheck, Sparkles, X } from "lucide-react";
import {
  calculateKinkTestResult,
  KINK_TEST_QUESTIONS,
  KINK_TEST_STYLE_COPY,
  type KinkTestQuestion,
  type KinkTestResult,
  type KinkTestStyle,
} from "./kinkTest";
import "./kink-personality-test.css";

type Language = "nl" | "en";

export function getKinkTestResultSafetyNotice(language: Language): string {
  return language === "nl"
    ? "Een profielscore is geen verzoek, opdracht of toestemming. Bespreek grenzen opnieuw en vraag voor iedere ervaring om actuele, expliciete toestemming."
    : "A profile score is not a request, instruction or consent. Revisit boundaries and obtain current, explicit consent for every experience.";
}

const SCALE_LABELS = {
  nl: ["Past niet", "Een beetje", "Neutraal", "Goed", "Sterk"],
  en: ["Not at all", "A little", "Neutral", "Well", "Strongly"],
} as const;

type KinkTestQuestionPanelProps = {
  language: Language;
  question: KinkTestQuestion;
  step: number;
  totalQuestions: number;
  selectedAnswer: number | undefined;
  onAnswerChange: (value: number) => void;
  onExit: () => void;
};

export function KinkTestQuestionPanel({
  language,
  question,
  step,
  totalQuestions,
  selectedAnswer,
  onAnswerChange,
  onExit,
}: KinkTestQuestionPanelProps) {
  const t = (nl: string, en: string) => language === "nl" ? nl : en;
  const questionHeadingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => {
    questionHeadingRef.current?.focus();
  }, [question.id]);
  const questionId = `kpt-question-${question.id}`;
  const legendId = `kpt-scale-legend-${question.id}`;
  const progressText = t(
    "Vraag " + (step + 1) + " van " + totalQuestions,
    "Question " + (step + 1) + " of " + totalQuestions,
  );

  return (
    <div className="kpt-question" aria-live="polite">
      <span className="kpt-question-index">{t("REFLECTIEVRAAG", "REFLECTION QUESTION")} · {String(step + 1).padStart(2, "0")}</span>
      <h4 ref={questionHeadingRef} id={questionId} tabIndex={-1} className="kpt-question-text">{language === "nl" ? question.nl : question.en}</h4>
      <fieldset className="kpt-fieldset" aria-labelledby={questionId + " " + legendId}>
        <legend id={legendId} className="kpt-scale-legend">{t("Hoe goed past dit bij jou?", "How well does this fit you?")}</legend>
        <div className="kpt-scale">
          {SCALE_LABELS[language].map((label, index) => {
            const value = index + 1;
            return (
              <label className="kpt-choice" key={value}>
                <input
                  type="radio"
                  name="kpt-answer"
                  value={value}
                  checked={selectedAnswer === value}
                  onChange={() => onAnswerChange(value)}
                />
                <span className="kpt-choice-number">{value}</span>
                <span className="kpt-choice-label">{label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="kpt-exit-row">
        <button
          type="button"
          className="kpt-button kpt-button--secondary kpt-exit-button"
          onClick={onExit}
        >
          <X size={15} aria-hidden="true" />
          {t("Test verlaten en antwoorden wissen", "Leave test and clear answers")}
        </button>
      </div>
    </div>
  );
}

type KinkPersonalityTestProps = {
  language: Language;
  initialResult?: KinkTestResult | null;
  onResultChange?: (result: KinkTestResult | null) => void;
};

export default function KinkPersonalityTest({
  language,
  initialResult = null,
  onResultChange,
}: KinkPersonalityTestProps) {
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<KinkTestResult | null>(() => initialResult);
  const resultHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const shouldFocusResultRef = useRef(false);
  useEffect(() => {
    if (!result || !shouldFocusResultRef.current) return;
    shouldFocusResultRef.current = false;
    resultHeadingRef.current?.focus();
  }, [result]);
  const [error, setError] = useState("");
  const t = (nl: string, en: string) => language === "nl" ? nl : en;
  const question = KINK_TEST_QUESTIONS[step];
  const selectedAnswer = question ? answers[question.id] : undefined;
  const progressText = t(
    "Vraag " + (step + 1) + " van " + KINK_TEST_QUESTIONS.length,
    "Question " + (step + 1) + " of " + KINK_TEST_QUESTIONS.length,
  );

  const startTest = () => {
    onResultChange?.(null);
    setAnswers({});
    setStep(0);
    setResult(null);
    setError("");
    setStarted(true);
  };

  const completeTest = () => {
    const nextResult = calculateKinkTestResult(answers);
    if (!nextResult) {
      setError(t("Beantwoord alle vragen voordat je het resultaat bekijkt.", "Answer every question before viewing your result."));
      return;
    }
    shouldFocusResultRef.current = true;
    setResult(nextResult);
    onResultChange?.(nextResult);
    setStarted(false);
    setError("");
  };

  const moveNext = () => {
    if (selectedAnswer === undefined) return;
    if (step === KINK_TEST_QUESTIONS.length - 1) {
      completeTest();
      return;
    }
    setStep((current) => Math.min(KINK_TEST_QUESTIONS.length - 1, current + 1));
    setError("");
  };

  const movePrevious = () => {
    setStep((current) => Math.max(0, current - 1));
    setError("");
  };

  const resetTest = () => {
    onResultChange?.(null);
    setStarted(false);
    setStep(0);
    setAnswers({});
    setResult(null);
    setError("");
  };

  const exitTest = () => {
    onResultChange?.(null);
    setAdultConfirmed(false);
    setStarted(false);
    setStep(0);
    setAnswers({});
    setResult(null);
    setError("");
  };

  const styleTitle = (style: KinkTestStyle) =>
    language === "nl" ? KINK_TEST_STYLE_COPY[style].titleNL : KINK_TEST_STYLE_COPY[style].titleEN;
  const styleDescription = (style: KinkTestStyle) =>
    language === "nl" ? KINK_TEST_STYLE_COPY[style].descriptionNL : KINK_TEST_STYLE_COPY[style].descriptionEN;

  return (
    <section className="kpt-shell" aria-labelledby="kpt-title">
      <header className="kpt-header">
        <span className="kpt-kicker"><Sparkles size={14} /> AFTER HOURS · SELF DISCOVERY</span>
        <h3 id="kpt-title" className="kpt-title">KINK TEST</h3>
        <p className="kpt-description">{t(
          "Ontdek welke speelstijl op dit moment het beste aansluit bij jouw voorkeuren.",
          "Explore which play style currently resonates most with your preferences.",
        )}</p>
      </header>

      {!started && !result && (
        <div className="kpt-intro">
          <div className="kpt-intro-icon"><ShieldCheck size={22} /></div>
          <div className="kpt-intro-copy">
            <h4>{t("Jouw voorkeurssignatuur", "Your preference signature")}</h4>
            <p>{t(
              "Een reflectietest voor 18+ over verkenning, structuur, sfeer, samenspel en autonomie. Er is geen goed of fout antwoord.",
              "An 18+ reflection test about exploration, structure, atmosphere, connection and autonomy. There are no right or wrong answers.",
            )}</p>
          </div>
          <div className="kpt-notice">
            {t(
              "Dit is geen diagnose of vast persoonlijkheidslabel. Een testresultaat is nooit toestemming voor een handeling. Bespreek grenzen en consent altijd opnieuw.",
              "This is not a diagnosis or fixed personality label. A test result is never consent for any activity. Always discuss boundaries and consent again.",
            )}
          </div>
          <label className="kpt-attestation" htmlFor="kpt-adult-confirmation">
            <input
              id="kpt-adult-confirmation"
              type="checkbox"
              checked={adultConfirmed}
              onChange={(event) => setAdultConfirmed(event.currentTarget.checked)}
            />
            <span>{t("Ik ben 18 jaar of ouder en wil deze reflectietest doen.", "I am 18 or older and want to take this reflection test.")}</span>
          </label>
          <p className="kpt-privacy-note">{t(
            "Je antwoorden en resultaat blijven alleen in het geheugen van deze open app-sessie. Ze worden niet opgeslagen of verstuurd. De app sluiten of opnieuw laden wist de test.",
            "Your answers and result stay only in this open app session's memory. They are not stored or sent. Closing or reloading the app clears the test.",
          )}</p>
          <p className="kpt-privacy-note">{t(
            "Deze versie past geen XP of accountgegevens aan.",
            "This version does not change XP or account data.",
          )}</p>
          <button type="button" className="kpt-button kpt-button--primary" disabled={!adultConfirmed} onClick={startTest}>
            {t("Start de test", "Start the test")} <ArrowRight size={16} />
          </button>
        </div>
      )}

      {started && !result && question && (
        <div className="kpt-test">
          <div className="kpt-progress-meta">
            <span>{progressText}</span>
            <span>{Math.round(((step + 1) / KINK_TEST_QUESTIONS.length) * 100)}%</span>
          </div>
          <div
            className="kpt-progress"
            role="progressbar"
            aria-label={t("Voortgang Kink Test", "Kink Test progress")}
            aria-valuemin={0}
            aria-valuemax={KINK_TEST_QUESTIONS.length}
            aria-valuenow={step + 1}
            aria-valuetext={progressText}
          >
            <span style={{ width: (((step + 1) / KINK_TEST_QUESTIONS.length) * 100) + "%" }} />
          </div>

          <KinkTestQuestionPanel
            language={language}
            question={question}
            step={step}
            totalQuestions={KINK_TEST_QUESTIONS.length}
            selectedAnswer={selectedAnswer}
            onAnswerChange={(value) => {
              setAnswers((current) => ({ ...current, [question.id]: value }));
              setError("");
            }}
            onExit={exitTest}
          />

          {error && <p className="kpt-error" role="alert">{error}</p>}
          <div className="kpt-nav">
            <button type="button" className="kpt-button kpt-button--secondary" disabled={step === 0} onClick={movePrevious}>
              <ArrowLeft size={16} /> {t("Vorige", "Previous")}
            </button>
            <button type="button" className="kpt-button kpt-button--primary" disabled={selectedAnswer === undefined} onClick={moveNext}>
              {step === KINK_TEST_QUESTIONS.length - 1 ? t("Bekijk resultaat", "View result") : t("Volgende", "Next")}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="kpt-result" aria-live="polite">
          <div className="kpt-result-hero">
            <span className="kpt-result-eyebrow"><CheckCircle2 size={15} /> {t("JOUW UITKOMST", "YOUR RESULT")}</span>
            <h4 ref={resultHeadingRef} tabIndex={-1}>{result.leadingStyles.length > 1
              ? t("Een veelzijdige mix", "A balanced mix")
              : t("Jouw sterkste speelstijl", "Your strongest play style")}</h4>
            <strong>{result.leadingStyles.map(styleTitle).join(" + ")}</strong>
            <p>{result.leadingStyles.map(styleDescription).join(" ")}</p>
          </div>

          <div className="kpt-notice" role="note">{getKinkTestResultSafetyNotice(language)}</div>

          <div className="kpt-result-scores">
            <h5>{t("Jouw vijf dimensies", "Your five dimensions")}</h5>
            {result.scores.map((score) => (
              <div className="kpt-score-row" key={score.style}>
                <div className="kpt-score-heading">
                  <strong>{styleTitle(score.style)}</strong>
                  <span>{score.percent}%</span>
                </div>
                <div
                  className="kpt-score-track"
                  role="progressbar"
                  aria-label={styleTitle(score.style)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={score.percent}
                >
                  <span style={{ width: score.percent + "%" }} />
                </div>
                <p className="kpt-score-description">{styleDescription(score.style)}</p>
                <p className="kpt-score-prompt"><strong>{t("Reflectieopdracht", "Reflection exercise")}:</strong> {language === "nl" ? KINK_TEST_STYLE_COPY[score.style].reflectionPromptNL : KINK_TEST_STYLE_COPY[score.style].reflectionPromptEN}</p>
              </div>
            ))}
          </div>

          <p className="kpt-privacy-note">{t(
            "Dit resultaat is een momentopname, geen vast label. Je voorkeuren kunnen veranderen. Antwoorden en resultaten worden niet bewaard of gedeeld.",
            "This result is a snapshot, not a fixed label. Your preferences can change. Answers and results are not saved or shared.",
          )}</p>
          <button type="button" className="kpt-button kpt-button--primary" onClick={resetTest}>
            <RotateCcw size={16} /> {t("Opnieuw beginnen", "Start again")}
          </button>
        </div>
      )}
    </section>
  );
}
