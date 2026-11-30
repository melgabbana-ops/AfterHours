export type SafetyPlanLanguage = "nl" | "en";

/** Explain that clearing this profile's local safeword and boundaries cannot be undone. */
export function getSafetyPlanClearConfirmation(language: SafetyPlanLanguage): string {
  return language === "nl"
    ? "Weet je zeker dat je de lokale veiligheidsafspraken van dit profiel wilt wissen? Dit kan niet ongedaan worden gemaakt."
    : "Are you sure you want to delete this profile's local safety agreements? This cannot be undone.";
}
