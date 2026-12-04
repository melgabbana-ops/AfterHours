import React, { useEffect, useState } from "react";
import { Award, LockKeyhole, Sparkles } from "lucide-react";
import { achievementEventName, badgeCatalog, listEarnedBadges } from "./achievements";

export default function BadgeShowcase({ profileId }: { profileId?: string | null }) {
  const language = (() => { try { return localStorage.getItem("afterhours.language") === "en" ? "en" : "nl"; } catch { return "nl"; } })();
  const t = (nl: string, en: string) => language === "nl" ? nl : en;
  const [earned, setEarned] = useState(() => listEarnedBadges(profileId));
  const badgeCopy: Record<string, {description: string}> = {
    first_login: {description: "Your first secure sign-in."},
    sky_watcher: {description: "You explored your astrology reflection."},
    tarot_reader: {description: "You drew your first Kinky Tarot card."},
    oracle_seeker: {description: "You opened your first Oracle message."},
    daily_orbit: {description: "You opened today's star reflection."},
    consent_first: {description: "You confirmed the consent check."},
    first_session: {description: "You completed your first session."},
    three_sessions: {description: "You completed three sessions."},
    first_prompt: {description: "You marked your first prompt as done."}
  };
  useEffect(() => {
    const refresh = () => setEarned(listEarnedBadges(profileId));
    window.addEventListener(achievementEventName(), refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(achievementEventName(), refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [profileId]);

  const uniqueEarned = new Set(earned.map((badge) => badge.id));
  const dailyVisits = earned.filter((badge) => badge.id === "daily_orbit").length;
  const eventLabel = (eventKey: string) => {
    const labels: Record<string, [string, string]> = {
      "login:first": ["Eerste aanmelding", "First sign-in"],
      "horoscope:first": ["Eerste sterrenreflectie", "First star reflection"],
      "tarot:first": ["Eerste Kinky Tarot-kaart", "First Kinky Tarot card"],
      "oracle:first": ["Eerste Oracle-boodschap", "First Oracle message"],
      "consent:first": ["Consent bevestigd", "Consent confirmed"],
      "session:first": ["Eerste afgeronde sessie", "First completed session"],
      "session:three": ["Drie afgeronde sessies", "Three completed sessions"],
      "prompt:first": ["Eerste opdracht afgerond", "First prompt completed"],
      "story:arrival": ["THE ARRIVAL afgerond", "THE ARRIVAL completed"],
      "story:test": ["THE TEST afgerond", "THE TEST completed"],
      "story:control": ["THE CONTROL afgerond", "THE CONTROL completed"],
      "story:challenge": ["THE CHALLENGE afgerond", "THE CHALLENGE completed"],
      "story:boundary": ["THE BOUNDARY afgerond", "THE BOUNDARY completed"],
      "story:night": ["THE NIGHT afgerond", "THE NIGHT completed"],
      "story:after-hours": ["AFTER HOURS afgerond", "AFTER HOURS completed"],
    };
    if (eventKey.startsWith("horoscope:")) return t("Dagelijkse sterrenreflectie", "Daily star reflection");
    return labels[eventKey]?.[language === "nl" ? 0 : 1] ?? eventKey;
  };
  const earnedForBadge = (badgeId: string) => earned
    .filter((item) => item.id === badgeId)
    .sort((a, b) => Date.parse(b.earnedAt) - Date.parse(a.earnedAt))[0];

  return <section className="badge-showcase" aria-labelledby="badge-showcase-title">
    <div className="badge-showcase-heading"><Award/><div><span className="eyebrow">YOUR COLLECTION</span><h3 id="badge-showcase-title">{t("Badges & mijlpalen","Badges & milestones")}</h3></div><strong>{uniqueEarned.size}/{badgeCatalog.length}</strong></div>
    <p className="badge-showcase-intro">{t("Verdien badges door de app te ontdekken, je grenzen bewust te checken en ervaringen af te ronden. Geen badge is belangrijker dan je comfort of consent.","Earn badges by exploring the app, checking your boundaries, and completing experiences. No badge matters more than your comfort or consent.")}</p>
    <div className="badge-grid">{badgeCatalog.map((badge) => {
      const unlocked = uniqueEarned.has(badge.id);
      const unlock = earnedForBadge(badge.id);
      return <article className={`badge-tile ${unlocked ? "is-earned" : "is-locked"}`} key={badge.id}>
        <div className="badge-symbol">{unlocked ? badge.icon : <LockKeyhole/>}</div>
        <div className="badge-copy"><strong>{badge.title}</strong><span>{unlocked ? (language === "en" ? badgeCopy[badge.id]?.description ?? badge.description : badge.description) : t("Nog te ontgrendelen","Still locked")}</span></div>
        {unlocked && unlock && <div className="badge-unlock-meta">
          <small>{t("Ontgrendeld", "Unlocked")} · {new Intl.DateTimeFormat(language === "nl" ? "nl-NL" : "en-GB", { dateStyle: "medium" }).format(new Date(unlock.earnedAt))}</small>
          <small>{eventLabel(unlock.eventKey)}</small>
        </div>}
        {unlocked && <Sparkles className="badge-earned-mark"/>}
      </article>;
    })}</div>
    <p className="badge-showcase-footnote">{t("Lokaal opgeslagen voor dit account op dit apparaat. Daily Orbit ontgrendeld:","Stored locally for this account on this device. Daily Orbit unlocked:")} {dailyVisits} {dailyVisits === 1 ? t("dag","day") : t("dagen","days")}. {t("Badges worden op dit moment niet tussen apparaten gesynchroniseerd.","Badges are not currently synced between devices.")}</p>
  </section>;
}
