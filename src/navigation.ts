import type { Screen } from "./types";

const DEEP_LINK_SCREENS: readonly Screen[] = [
  "game", "gameSelect", "complete", "profile", "admin", "insights", "radio",
  "aftercare", "prompts", "safety", "store", "onboarding", "controlroom",
  "missions", "legal", "social", "lovense", "daily", "capture", "cinematic", "couples", "settings", "journal", "consent",
];

export function initialScreenFromSearch(search: string): Screen {
  const params = new URLSearchParams(search);
  if (params.has("stop") || params.get("screen") === "safety") return "safety";
  if (params.has("couple")) return "couples";
  const value = params.get("screen");
  return value && DEEP_LINK_SCREENS.includes(value as Screen) ? value as Screen : "home";
}

/** Emergency, legal and private invitation links must remain reachable from the public landing. */
function isProtectedPublicRoute(params: URLSearchParams): boolean {
  return params.has("stop")
    || params.has("couple")
    || params.get("screen") === "safety"
    || params.get("screen") === "legal"
    || params.get("screen") === "consent";
}

export function shouldShowColdIntro(search: string): boolean {
  const params = new URLSearchParams(search);
  return !params.has("stop") && !params.has("couple") && !params.has("screen");
}

/**
 * Keep the public app link on the construction teaser until the team deliberately
 * opens the app with ?enter=1. Direct emergency, legal and private invitation routes
 * are preserved and never replaced by promotional content.
 */
export function shouldShowTeaser(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.get("enter") !== "1" && !isProtectedPublicRoute(params);
}

/** An explicit screen or private route always takes precedence over maintenance preview. */
export function shouldShowMaintenancePreview(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.get("maintenance") === "1"
    && !params.has("screen")
    && !params.has("stop")
    && !params.has("couple");
}
