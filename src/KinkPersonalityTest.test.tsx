import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import KinkPersonalityTest, { KinkTestQuestionPanel, getKinkTestResultSafetyNotice } from "./KinkPersonalityTest";
import { calculateKinkTestResult, KINK_TEST_QUESTIONS } from "./kinkTest";
import kinkPersonalityTestSource from "./KinkPersonalityTest.tsx?raw";

describe("Kink Personality Test screen", () => {
  it("explains the 18+ reflection scope and local-only privacy in Dutch", () => {
    const markup = renderToStaticMarkup(<KinkPersonalityTest language="nl" />);
    expect(markup).toContain("KINK TEST");
    expect(markup).toContain("Ik ben 18 jaar of ouder");
    expect(markup).toContain("nooit toestemming voor een handeling");
    expect(markup).toContain("niet opgeslagen of verstuurd");
    expect(markup).toContain("open app-sessie");
    expect(markup).toContain("Start de test");
    expect(markup).toContain("disabled");
  });

  it("restores an in-memory result when returning to the profile during the same app session", () => {
    const answers = Object.fromEntries(KINK_TEST_QUESTIONS.map((question) => [
      question.id,
      question.style === "dominant" ? 5 : 1,
    ]));
    const initialResult = calculateKinkTestResult(answers);
    const markup = renderToStaticMarkup(
      <KinkPersonalityTest language="nl" initialResult={initialResult} />,
    );

    expect(markup).toContain("Jouw sterkste speelstijl");
    expect(markup).toContain("Jouw zes dimensies");
    expect(markup).toContain("Dominant");
    expect(markup).toContain("geen verzoek, opdracht of toestemming");
    expect(markup).toContain("niet bewaard of gedeeld");
    expect(markup).toContain("Reflectieopdracht");
    expect(markup).toContain("Welke regie wil je verkennen");
  });

  it("shows a bilingual reflection exercise with an in-memory result", () => {
    const answers = Object.fromEntries(KINK_TEST_QUESTIONS.map((question) => [
      question.id,
      question.style === "switch" ? 5 : 1,
    ]));
    const markup = renderToStaticMarkup(
      <KinkPersonalityTest language="en" initialResult={calculateKinkTestResult(answers)} />,
    );

    expect(markup).toContain("Switch");
    expect(markup).toContain("Reflection exercise");
    expect(markup).toContain("What helps you decide when leading, following or switching feels right?");
    expect(markup).toContain("A profile score is not a request, instruction or consent");
  });


  it("shows a BDSM identity name for every one of the six profile dimensions", () => {
    const answers = Object.fromEntries(KINK_TEST_QUESTIONS.map((question) => [question.id, 4]));
    const result = calculateKinkTestResult(answers);
    const dutch = renderToStaticMarkup(
      <KinkPersonalityTest language="nl" initialResult={result} />,
    );
    const english = renderToStaticMarkup(
      <KinkPersonalityTest language="en" initialResult={result} />,
    );

    for (const label of ["De Dominant", "De Submissive", "De Switch", "De Sensory Tease", "De Scene Architect", "De Protocol Keeper"]) {
      expect(dutch).toContain(label);
    }
    for (const label of ["The Dominant", "The Submissive", "The Switch", "The Sensory Tease", "The Scene Architect", "The Protocol Keeper"]) {
      expect(english).toContain(label);
    }
  });

  it("moves focus to the result heading only after a newly completed test", () => {
    expect(kinkPersonalityTestSource).toContain("const shouldFocusResultRef = useRef(false);");
    expect(kinkPersonalityTestSource).toContain("shouldFocusResultRef.current = true;");
    expect(kinkPersonalityTestSource).toContain("if (!result || !shouldFocusResultRef.current) return;");
    expect(kinkPersonalityTestSource).toContain("resultHeadingRef.current?.focus();");
    expect(kinkPersonalityTestSource).toContain("ref={resultHeadingRef} tabIndex={-1}");
  });

  it("labels each response group with both its question and scale prompt", () => {
    const question = KINK_TEST_QUESTIONS[0];
    const markup = renderToStaticMarkup(
      <KinkTestQuestionPanel
        language="nl"
        question={question}
        step={0}
        totalQuestions={KINK_TEST_QUESTIONS.length}
        selectedAnswer={undefined}
        onAnswerChange={() => undefined}
        onExit={() => undefined}
      />,
    );

    expect(markup).toContain('aria-labelledby="kpt-question-dominant-01 kpt-scale-legend-dominant-01"');
    expect(markup).toContain('id="kpt-question-dominant-01"');
    expect(markup).toContain('tabindex="-1"');
    expect(markup).toContain('id="kpt-scale-legend-dominant-01"');
    expect(markup).toContain(question.nl.split("'").join("&#x27;"));
    expect(markup).toContain("Hoe goed past dit bij jou?");
  });

  it("offers a clear, bilingual exit that tells users their answers will be cleared", () => {
    const question = KINK_TEST_QUESTIONS[0];
    const renderPanel = (language: "nl" | "en") => renderToStaticMarkup(
      <KinkTestQuestionPanel
        language={language}
        question={question}
        step={0}
        totalQuestions={KINK_TEST_QUESTIONS.length}
        selectedAnswer={undefined}
        onAnswerChange={() => undefined}
        onExit={() => undefined}
      />,
    );

    expect(renderPanel("nl")).toContain("Test verlaten en antwoorden wissen");
    expect(renderPanel("en")).toContain("Leave test and clear answers");
  });

  it("keeps explicit consent separate from the Kink Test result in both languages", () => {
    expect(getKinkTestResultSafetyNotice("nl")).toContain("geen verzoek, opdracht of toestemming");
    expect(getKinkTestResultSafetyNotice("nl")).toContain("actuele, expliciete toestemming");
    expect(getKinkTestResultSafetyNotice("en")).toContain("not a request, instruction or consent");
    expect(getKinkTestResultSafetyNotice("en")).toContain("current, explicit consent");
  });

  it("provides the same age and privacy information in English", () => {
    const markup = renderToStaticMarkup(<KinkPersonalityTest language="en" />);
    expect(markup).toContain("I am 18 or older");
    expect(markup).toContain("not stored or sent");
    expect(markup).toContain("open app session");
    expect(markup).toContain("never consent for any activity");
    expect(markup).toContain("Start the test");
  });
});
