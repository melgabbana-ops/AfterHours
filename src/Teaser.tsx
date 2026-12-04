import React from "react";

const INTRO_VIDEO = "https://gcdn.picsart.com/editing-temp/a18ef45a-9ae8-4ce4-93b4-68e40401defc.mp4";
import { ArrowUpRight, LockKeyhole, Sparkles, Gamepad2, Clapperboard, UsersRound, Volume2, VolumeX, Waves, Crown, Layers3, MoonStar, Square, ShieldCheck } from "lucide-react";
import { getTeaserVideoMotionSettings, subscribeToReducedMotionPreference, TEASER_REDUCED_MOTION_QUERY } from "./teaserMotion";
import { applyLocalEmergencyStop } from "./emergencyStop";
import { shouldShowColdOpenEmergencyStop } from "./coldOpenSafety";
import { clearTimer, loadState, saveState } from "./storage";

export default function Teaser() {
  const [language, setLanguage] = React.useState<"nl"|"en">(() => { try { return localStorage.getItem("afterhours.language") === "en" ? "en" : "nl"; } catch { return "nl"; } });
  React.useEffect(() => { try { localStorage.setItem("afterhours.language", language); document.documentElement.lang = language; } catch { /* Language preference is optional. */ } }, [language]);
  const t = (nl: string, en: string) => language === "nl" ? nl : en;
  const [emergencyStopVisible, setEmergencyStopVisible] = React.useState(() => {
    const state = loadState();
    return shouldShowColdOpenEmergencyStop(state.session.status, state.consent.status === "active");
  });
  const [emergencyStopMessage, setEmergencyStopMessage] = React.useState("");
  React.useEffect(() => {
    const refreshEmergencyState = () => {
      const state = loadState();
      setEmergencyStopVisible(shouldShowColdOpenEmergencyStop(state.session.status, state.consent.status === "active"));
    };
    window.addEventListener("storage", refreshEmergencyState);
    return () => window.removeEventListener("storage", refreshEmergencyState);
  }, []);
  const openSafetyPlan = () => {
    const url = new URL(window.location.href);
    url.search = "?stop=1";
    url.hash = "";
    window.location.assign(url.toString());
  };
  const stopNow = () => {
    const result = applyLocalEmergencyStop(
      { loadState, saveState, clearTimer },
      new Date().toISOString(),
    );
    if (!result.saved) {
      setEmergencyStopMessage(t(
        "STOP kon niet lokaal worden bevestigd. Het veiligheidsplan wordt geopend zodat je de sessie opnieuw kunt stoppen.",
        "Local STOP could not be confirmed. Opening the safety plan so you can retry the stop.",
      ));
      openSafetyPlan();
      return;
    }
    openSafetyPlan();
  };
  const [introVideoUnavailable, setIntroVideoUnavailable] = React.useState(false);
  const [introVideoReady, setIntroVideoReady] = React.useState(false);
  const [introMuted, setIntroMuted] = React.useState(true);
  const introVideoRef = React.useRef<HTMLVideoElement>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(() => {
    try {
      return typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia(TEASER_REDUCED_MOTION_QUERY).matches
        : false;
    } catch {
      return false;
    }
  });
  const videoMotion = getTeaserVideoMotionSettings(prefersReducedMotion);
  React.useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mediaQuery = window.matchMedia(TEASER_REDUCED_MOTION_QUERY);
    setPrefersReducedMotion(mediaQuery.matches);
    return subscribeToReducedMotionPreference(mediaQuery, setPrefersReducedMotion);
  }, []);
  React.useEffect(() => {
    const video = introVideoRef.current;
    if (!video) return;
    if (prefersReducedMotion) {
      video.pause();
      video.muted = true;
      setIntroMuted(true);
      return;
    }
    if (!introVideoUnavailable) void video.play().catch(() => undefined);
  }, [prefersReducedMotion, introVideoUnavailable]);
  const toggleIntroAudio = () => {
    const video = introVideoRef.current;
    const nextMuted = !introMuted;
    if (video) {
      video.muted = nextMuted;
      if (!nextMuted) void video.play().catch(() => { video.muted = true; setIntroMuted(true); });
    }
    setIntroMuted(nextMuted);
  };
  const features = [
    { icon: Gamepad2, title: "The Experience Engine", copy: t("Interactieve ervaringen op jouw tempo", "Interactive experiences at your pace") },
    { icon: Clapperboard, title: "The Director's Room", copy: t("Ontwerp je eigen scènes en verhalen", "Design your own scenes and stories") },
    { icon: LockKeyhole, title: "The Black Vault", copy: t("Een privéruimte voor jouw notities", "A private space for your notes") },
    { icon: UsersRound, title: "The Secret Invitation", copy: t("Samen ontdekken, met toestemming", "Explore together, with consent") },
    { icon: Waves, title: "Sensory Lab", copy: t("Ontdek sfeer, geluid en zintuigen", "Explore atmosphere, sound and the senses") },
    { icon: Crown, title: "The Dominion", copy: t("Geef vorm aan jullie eigen dynamiek", "Shape a dynamic that is your own") },
    { icon: Layers3, title: "The Ritual Deck", copy: t("Gesprekskaarten en bewuste rituelen", "Conversation cards and intentional rituals") },
    { icon: MoonStar, title: "The Midnight Club", copy: t("Een plek voor blijvende verbinding", "A place for lasting connection") },
  ];
  return <main className="teaser-screen moodboard-landing" style={{"--ah-cinematic-background": `url("${import.meta.env.BASE_URL}visuals/reference-home.svg")`} as React.CSSProperties}>
    <div className="teaser-noise" aria-hidden="true"/>
    <div className="teaser-top">
      <img className="teaser-logo" src={`${import.meta.env.BASE_URL}after-hours-brand-logo-transparent.svg`} alt="AFTER HOURS" />
      <div className="teaser-top-actions">
        <span className="teaser-private">18+ · {t("IN ONTWIKKELING","UNDER CONSTRUCTION")}</span>
        <button className="language-toggle teaser-language-toggle" type="button" aria-label={t("Taal wijzigen","Change language")} onClick={() => setLanguage(language === "nl" ? "en" : "nl")}>
          <span className={language === "nl" ? "language-active" : ""}>NL</span><span className="language-divider">/</span><span className={language === "en" ? "language-active" : ""}>EN</span>
        </button>
      </div>
    </div>
    <section className="teaser-film teaser-film-motion" aria-label={t("AFTER HOURS-intro","AFTER HOURS intro")}>
      <div className="teaser-atmosphere" aria-hidden="true"><span/><span/><span/><i/><i/></div>
      {introVideoUnavailable
        ? <div className="teaser-film-fallback" role="img" aria-label={t("Cinematische AFTER HOURS-achtergrond","Cinematic AFTER HOURS background")}/>
        : <video ref={introVideoRef} className="teaser-film-video" src={INTRO_VIDEO} autoPlay={videoMotion.autoPlay} muted={introMuted} loop={videoMotion.loop} controls={videoMotion.controls} playsInline preload={videoMotion.preload} poster={`${import.meta.env.BASE_URL}visuals/reference-home.svg`} aria-label={prefersReducedMotion ? t("AFTER HOURS-introvideo. Automatisch afspelen is uitgeschakeld vanwege de voorkeur voor minder beweging. Gebruik de videobediening om zelf af te spelen.","AFTER HOURS intro video. Autoplay is disabled because reduced motion is enabled. Use the video controls to play it when you choose.") : t("AFTER HOURS officiële introvideo","AFTER HOURS official intro video")} onLoadedData={() => setIntroVideoReady(true)} onError={() => setIntroVideoUnavailable(true)}/>}
      {!introVideoUnavailable && introVideoReady && <button className="teaser-audio-toggle" type="button" onClick={toggleIntroAudio} aria-label={introMuted ? t("Geluid aanzetten","Turn sound on") : t("Geluid dempen","Mute sound")} aria-pressed={!introMuted}>{introMuted ? <VolumeX size={16}/> : <Volume2 size={16}/>}<span>{introMuted ? t("GELUID AAN","SOUND ON") : t("GELUID UIT","MUTE SOUND")}</span></button>}
      <div className="teaser-film-brand">
        <img src={`${import.meta.env.BASE_URL}after-hours-brand-logo-transparent.svg`} alt="AFTER HOURS"/>
        <div><strong>AFTER HOURS</strong><span>YOUR RULES. YOUR LIMITS. YOUR EXPERIENCE.</span></div>
      </div>
      <span className="teaser-film-caption">{t("EEN WERELD BUITEN DE GEWONE REGELS","A WORLD BEYOND THE ORDINARY")}</span>
    </section>
    <section className="teaser-content teaser-construction-copy">
      <span className="eyebrow"><Sparkles size={13}/> {t("UNDER CONSTRUCTION · AFTER HOURS","UNDER CONSTRUCTION · AFTER HOURS")}</span>
      <h1>BUILDING<br/><em>SOMETHING KINKY</em></h1>
      <div className="teaser-divider"><span/></div>
      <p className="teaser-kicker">{t("Een privéwereld vol verlangen, ontdekking en bewuste keuzes is in de maak.","A private world of desire, discovery and deliberate choices is in the making.")}</p>
      <p className="teaser-copy">{t("We bouwen achter de schermen aan de ervaring. De deuren blijven nog even gesloten terwijl we de laatste details zorgvuldig afwerken.","We're building the experience behind the scenes. The doors will remain closed a little longer while we carefully finish the details.")}</p>
      <div className="teaser-build-status">
        <div className="teaser-build-status-heading"><span>{t("DESIGNING THE EXPERIENCE","DESIGNING THE EXPERIENCE")}</span><strong>{t("IN ONTWIKKELING","IN PROGRESS")}</strong></div>
        <div className="teaser-build-track" aria-hidden="true"><span/></div>
        <small>{t("CONSENT FIRST · JOUW REGELS. JOUW TEMPO.","CONSENT FIRST · YOUR RULES. YOUR PACE.")}</small>
      </div>
      <p className="teaser-age-note">{t("AFTER HOURS is uitsluitend bedoeld voor volwassenen van 18 jaar en ouder. De app is nog niet geopend voor bezoekers.","AFTER HOURS is intended for adults aged 18 and over. The app is not yet open to visitors.")}</p>
      <button type="button" className="teaser-enter" onClick={() => {
        const url = new URL(window.location.href);
        url.searchParams.set("enter", "1");
        window.location.assign(url.toString());
      }}>{t("BEKIJK DE APP-PREVIEW","OPEN THE APP PREVIEW")} <ArrowUpRight size={16} aria-hidden="true"/></button>
      <div className="maintenance-safety-actions" role="group" aria-label={t("Directe veiligheid en STOP", "Immediate safety and STOP")} style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
        {emergencyStopVisible && <button type="button" className="maintenance-safety-stop" onClick={stopNow}><Square size={16} aria-hidden="true"/>{t("STOP NU", "STOP NOW")}</button>}
        <button type="button" className="maintenance-safety-open" onClick={openSafetyPlan}><ShieldCheck size={16} aria-hidden="true"/>{t("VEILIGHEIDSPLAN / STOP OPENEN", "OPEN SAFETY PLAN / STOP")}</button>
      </div>
      {emergencyStopMessage && <p className="teaser-age-note" role="alert">{emergencyStopMessage}</p>}
    </section>
    <section className="moodboard-feature-grid teaser-feature-grid" aria-label={t("Wat eraan komt","What's coming")}>
      {features.map(({icon: Icon,title,copy})=><article className="moodboard-feature-card" key={title}>
        <Icon aria-hidden="true"/><strong>{title}</strong><small>{copy}</small><span className="teaser-feature-status">{t("IN AANBOUW","IN DEVELOPMENT")}</span>
      </article>)}
    </section>
    <section className="moodboard-missions teaser-coming-soon">
      <div className="moodboard-ornament" aria-hidden="true">✧</div>
      <span className="eyebrow">{t("CONSENT FIRST · ALWAYS","CONSENT FIRST · ALWAYS")}</span>
      <h2>{t("JOUW NACHT. JOUW REGELS.","YOUR NIGHT. YOUR RULES.")}</h2>
      <p>{t("Geen haast. Geen druk. Alleen een ervaring die zorgvuldig wordt gebouwd rond grenzen, vertrouwen en eigen regie.","No rush. No pressure. Just an experience being carefully built around boundaries, trust and personal control.")}</p>
      <div className="moodboard-mission-columns">
        <article><Sparkles/><strong>{t("Ontdekking","Discovery")}</strong><span>{t("Nieuwe ervaringen","New experiences")}</span></article>
        <article><UsersRound/><strong>{t("Verbinding","Connection")}</strong><span>{t("Op jouw voorwaarden","On your terms")}</span></article>
        <article><LockKeyhole/><strong>{t("Privacy","Privacy")}</strong><span>{t("Jouw grenzen eerst","Your boundaries first")}</span></article>
      </div>
      <div className="teaser-coming-soon-label"><span/>{t("DE DEUREN GAAN OPEN ZODRA WE KLAAR ZIJN","THE DOORS WILL OPEN WHEN WE'RE READY")}<span/></div>
    </section>
    <footer className="teaser-footer"><span>{t("EXPLORE · PLAY · BELONG","EXPLORE · PLAY · BELONG")} <ArrowUpRight size={12}/></span></footer>
  </main>;
}
