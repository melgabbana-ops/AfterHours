import React from "react";

type Language = "nl" | "en";

export const DOMINION_ROLE_SUGGESTIONS = [
  { value: "Dominant", nl: "Dominant", en: "Dominant" },
  { value: "Submissive", nl: "Submissive", en: "Submissive" },
  { value: "Switch", nl: "Switch", en: "Switch" },
  { value: "Brat", nl: "Brat", en: "Brat" },
  { value: "Service-oriented", nl: "Servicegericht", en: "Service-oriented" },
  { value: "Sensory explorer", nl: "Zintuiglijke ontdekker", en: "Sensory explorer" },
  { value: "Exploring", nl: "Aan het ontdekken", en: "Exploring" },
  { value: "Mistress", nl: "Mistress", en: "Mistress" },
  { value: "Master", nl: "Master", en: "Master" },
  { value: "Domme", nl: "Domme", en: "Domme" },
  { value: "Pet", nl: "Pet", en: "Pet" },
  { value: "Rope muse", nl: "Rope muse", en: "Rope muse" },
  { value: "Primal", nl: "Primal", en: "Primal" },
] as const;

type Props = {
  language: Language;
  value: string;
  onChange: (value: string) => void;
};

export default function DominionRoleSuggestions({ language, value, onChange }: Props) {
  const selected = value.trim().toLowerCase();

  return (
    <fieldset className="cw-role-suggestions">
      <legend>{language === "nl" ? "Dynamiek om te verkennen" : "Dynamics to explore"}</legend>
      <p className="cw-role-suggestions__hint">
        {language === "nl"
          ? "Kies een startpunt of schrijf je eigen woorden. Een voorkeur is geen roltoewijzing en nooit toestemming."
          : "Choose a starting point or use your own words. A preference is not a role assignment and never consent."}
      </p>
      <div className="cw-role-suggestions__options">
        {DOMINION_ROLE_SUGGESTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className="cw-role-suggestions__option"
            aria-pressed={selected === option.value.toLowerCase()}
            onClick={() => onChange(option.value)}
          >
            {language === "nl" ? option.nl : option.en}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
