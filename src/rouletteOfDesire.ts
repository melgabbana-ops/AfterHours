export type RoulettePrompt = {
  id: string;
  category: string;
  categoryEn: string;
  title: string;
  titleEn: string;
  nl: string;
  en: string;
};

/** Consent-first prompts: conversation and imagination only, never instructions to override limits. */
export const ROULETTE_OF_DESIRE: readonly RoulettePrompt[] = [
  { id: "desire-01", category: "Verlangen", categoryEn: "Desire", title: "De stille wens", titleEn: "The quiet wish", nl: "Vertel één wens die je nieuwsgierig maakt. Je hoeft niets uit te voeren of te beloven.", en: "Share one wish that makes you curious. You do not have to act on it or promise anything." },
  { id: "desire-02", category: "Dynamiek", categoryEn: "Dynamics", title: "Vandaag de regie", titleEn: "Taking the lead today", nl: "Welke vorm van leiding nemen of uit handen geven voelt vandaag prettig, en wat blijft buiten de afspraak?", en: "What kind of leading or letting go feels good today, and what stays outside the agreement?" },
  { id: "desire-03", category: "Flirten", categoryEn: "Teasing", title: "De blik", titleEn: "The look", nl: "Geef elkaar een compliment dat spanning opbouwt zonder een verwachting te scheppen.", en: "Give each other a compliment that builds anticipation without creating an expectation." },
  { id: "desire-04", category: "Grenzen", categoryEn: "Boundaries", title: "Groen, geel, rood", titleEn: "Green, yellow, red", nl: "Noem ieder één groen licht, één onderwerp om eerst te bespreken en één duidelijke rode lijn.", en: "Each name one green light, one topic to discuss first, and one clear red line." },
  { id: "desire-05", category: "Fantasie", categoryEn: "Fantasy", title: "De filmscène", titleEn: "The movie scene", nl: "Beschrijf een fictieve, sfeervolle scène die je aanspreekt. Houd het bij fantasie, tenzij jullie later apart iets afspreken.", en: "Describe a fictional, atmospheric scene that appeals to you. Keep it as fantasy unless you separately agree otherwise." },
  { id: "desire-06", category: "Vertrouwen", categoryEn: "Trust", title: "Het veilige signaal", titleEn: "The safety signal", nl: "Welke woorden of signalen maken pauzeren makkelijk en zonder uitleg? Spreek ze samen af.", en: "Which words or signals make pausing easy and explanation-free? Agree on them together." },
  { id: "desire-07", category: "Sensatie", categoryEn: "Sensation", title: "De sfeer", titleEn: "The atmosphere", nl: "Kies samen een sfeer voor een volgende ontmoeting: zacht, speels, ceremonieel of juist rustig. Geen actie volgt automatisch.", en: "Choose an atmosphere together for a future moment: gentle, playful, ceremonial, or calm. No action follows automatically." },
  { id: "desire-08", category: "Rollen", categoryEn: "Roles", title: "Een andere kant", titleEn: "Another side", nl: "Welke rol of bijnaam zou je uit nieuwsgierigheid willen verkennen? Een 'nee' of 'later' is even goed.", en: "Which role or form of address would you be curious to explore? 'No' or 'later' are equally valid." },
  { id: "desire-09", category: "Aftercare", categoryEn: "Aftercare", title: "Na de spanning", titleEn: "After the tension", nl: "Wat helpt jou om na een intense fantasie of ervaring weer prettig te landen?", en: "What helps you feel settled after an intense fantasy or experience?" },
  { id: "desire-10", category: "Communicatie", categoryEn: "Communication", title: "Vraag het maar", titleEn: "Ask me anything", nl: "Stel één open vraag over verlangen of nieuwsgierigheid. De ander mag antwoorden, aanpassen of passen.", en: "Ask one open question about desire or curiosity. The other person may answer, adapt, or pass." },
  { id: "desire-11", category: "Verbinding", categoryEn: "Connection", title: "Kleine aandacht", titleEn: "A little attention", nl: "Welk klein gebaar geeft jou het gevoel gezien en gewaardeerd te worden?", en: "What small gesture makes you feel seen and appreciated?" },
  { id: "desire-12", category: "Keuze", categoryEn: "Choice", title: "Jij bepaalt", titleEn: "You decide", nl: "Kies: deel een wens, stel een vraag, verander de prompt of sla deze beurt over. Jij houdt de regie.", en: "Choose: share a wish, ask a question, change the prompt, or skip this turn. You stay in control." }
] as const;

export function pickRoulettePrompt(
  previousId: string | null,
  random: () => number = Math.random,
): RoulettePrompt {
  const available = ROULETTE_OF_DESIRE.filter((prompt) => prompt.id !== previousId);
  const pool = available.length ? available : ROULETTE_OF_DESIRE;
  const value = random();
  const index = Number.isFinite(value) ? Math.min(pool.length - 1, Math.max(0, Math.floor(value * pool.length))) : 0;
  return pool[index];
}
