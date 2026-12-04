import React, { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import { rankProgressFromXp } from "./progression";
import "./CharacterRankEvolution.css";

type Language = "nl" | "en";
type Gender = "female" | "male";
export const CHARACTER_PERSONAS = [
  { id: "dominant", nl: "De Dominant", en: "The Dominant" },
  { id: "submissive", nl: "De Submissive", en: "The Submissive" },
  { id: "switch", nl: "De Switch", en: "The Switch" },
  { id: "brat", nl: "De Brat", en: "The Brat" },
  { id: "devotee", nl: "De Devotee", en: "The Devotee" },
  { id: "ritualist", nl: "De Ritualist", en: "The Ritualist" },
  { id: "sensualist", nl: "De Sensual Sub", en: "The Sensual Sub" },
  { id: "mistress", nl: "De Mistress", en: "The Mistress" },
  { id: "master", nl: "De Master", en: "The Master" },
  { id: "domme", nl: "De Domme", en: "The Domme" },
  { id: "pet", nl: "De Pet", en: "The Pet" },
  { id: "rope_muse", nl: "De Rope Muse", en: "The Rope Muse" },
  { id: "primal", nl: "De Primal", en: "The Primal" },
  { id: "service_sub", nl: "De Service Sub", en: "The Service Sub" },
  { id: "brat_tamer", nl: "De Brat Tamer", en: "The Brat Tamer" },
  { id: "rigger", nl: "De Rigger", en: "The Rigger" },
  { id: "rope_bunny", nl: "De Rope Bunny", en: "The Rope Bunny" },
  { id: "sadist", nl: "De Sadist", en: "The Sadist" },
  { id: "masochist", nl: "De Masochist", en: "The Masochist" },
  { id: "pet_handler", nl: "De Pet Handler", en: "The Pet Handler" },
] as const;
export type CharacterPersona = typeof CHARACTER_PERSONAS[number]["id"];
type CharacterLook = {
  gender: Gender;
  persona: CharacterPersona;
  faceShape: string;
  skin: string;
  hair: string;
  hairStyle: string;
  outfit: string;
  mask: boolean;
  tattoos: boolean;
  neckDetail: string;
  accessory: string;
};
const DEFAULT_LOOK: CharacterLook = {
  gender: "female", persona: "switch", faceShape: "oval", skin: "#B97855", hair: "#21151B", hairStyle: "waves",
  outfit: "#100e0a", mask: false, tattoos: true, neckDetail: "collar", accessory: "crescent",
};
const SKINS = [
  { label: "Porcelain", color: "#F1D4C2" }, { label: "Warm", color: "#DCA889" },
  { label: "Bronze", color: "#B97855" }, { label: "Deep", color: "#784833" },
  { label: "Ebony", color: "#4D3028" },
];
const HAIRS = [
  { label: "Midnight", color: "#21151B" }, { label: "Espresso", color: "#4A2B22" },
  { label: "Auburn", color: "#793B2B" }, { label: "Platinum", color: "#C6B5A1" },
  { label: "Bronze", color: "#8D744C" },
];
const OUTFITS = [
  { label: "Obsidian", color: "#100e0a" }, { label: "Espresso", color: "#241b11" },
  { label: "Warm umber", color: "#3b2a1b" }, { label: "Gold accent", color: "#332711" },
];
const FACE_SHAPES = [
  { id: "oval", nl: "Ovaal", en: "Oval" },
  { id: "angular", nl: "Hoekig", en: "Angular" },
  { id: "heart", nl: "Hartvormig", en: "Heart" },
  { id: "round", nl: "Rond", en: "Round" },
  { id: "long", nl: "Lang", en: "Long" },
];
const HAIR_STYLES = [
  { id: "waves", nl: "Golvend", en: "Waves" }, { id: "sleek", nl: "Strak", en: "Sleek" },
  { id: "short", nl: "Kort", en: "Short" }, { id: "curls", nl: "Krullen", en: "Curls" },
];

export const PERSONA_AVATAR_PRESETS: Record<CharacterPersona, Partial<CharacterLook>> = {
  dominant: { gender: "female", faceShape: "angular", skin: "#B97855", hair: "#21151B", hairStyle: "sleek", outfit: "#100e0a", mask: false, accessory: "earring" },
  submissive: { gender: "male", faceShape: "oval", skin: "#784833", hair: "#4A2B22", hairStyle: "short", outfit: "#241b11", mask: false, accessory: "crescent" },
  switch: { gender: "female", faceShape: "heart", skin: "#DCA889", hair: "#793B2B", hairStyle: "curls", outfit: "#100e0a", mask: false, accessory: "sigil" },
  brat: { gender: "female", faceShape: "round", skin: "#F1D4C2", hair: "#C6B5A1", hairStyle: "waves", outfit: "#241b11", mask: false, accessory: "earring" },
  devotee: { gender: "male", faceShape: "long", skin: "#B97855", hair: "#21151B", hairStyle: "sleek", outfit: "#100e0a", mask: false, accessory: "crescent" },
  ritualist: { gender: "female", faceShape: "long", skin: "#4D3028", hair: "#21151B", hairStyle: "waves", outfit: "#332711", mask: true, accessory: "sigil" },
  sensualist: { gender: "female", faceShape: "oval", skin: "#DCA889", hair: "#4A2B22", hairStyle: "curls", outfit: "#241b11", mask: false, accessory: "crescent" },
  mistress: { gender: "female", faceShape: "angular", skin: "#784833", hair: "#21151B", hairStyle: "sleek", outfit: "#100e0a", mask: true, accessory: "earring" },
  master: { gender: "male", faceShape: "angular", skin: "#4D3028", hair: "#21151B", hairStyle: "short", outfit: "#100e0a", mask: false, accessory: "sigil" },
  domme: { gender: "female", faceShape: "heart", skin: "#B97855", hair: "#793B2B", hairStyle: "waves", outfit: "#332711", mask: false, accessory: "earring" },
  pet: { gender: "male", faceShape: "round", skin: "#DCA889", hair: "#4A2B22", hairStyle: "curls", outfit: "#241b11", mask: true, accessory: "crescent" },
  rope_muse: { gender: "female", faceShape: "oval", skin: "#F1D4C2", hair: "#21151B", hairStyle: "waves", outfit: "#100e0a", mask: false, accessory: "sigil" },
  primal: { gender: "male", faceShape: "angular", skin: "#784833", hair: "#21151B", hairStyle: "short", outfit: "#241b11", mask: false, accessory: "crescent" },
  service_sub: { gender: "female", faceShape: "long", skin: "#B97855", hair: "#4A2B22", hairStyle: "sleek", outfit: "#100e0a", mask: false, accessory: "crescent" },
  brat_tamer: { gender: "male", faceShape: "round", skin: "#4D3028", hair: "#793B2B", hairStyle: "short", outfit: "#332711", mask: false, accessory: "earring" },
  rigger: { gender: "male", faceShape: "long", skin: "#B97855", hair: "#21151B", hairStyle: "waves", outfit: "#100e0a", mask: false, accessory: "sigil" },
  rope_bunny: { gender: "female", faceShape: "heart", skin: "#DCA889", hair: "#C6B5A1", hairStyle: "curls", outfit: "#241b11", mask: false, accessory: "crescent" },
  sadist: { gender: "female", faceShape: "angular", skin: "#4D3028", hair: "#21151B", hairStyle: "short", outfit: "#100e0a", mask: true, accessory: "sigil" },
  masochist: { gender: "male", faceShape: "oval", skin: "#F1D4C2", hair: "#793B2B", hairStyle: "waves", outfit: "#241b11", mask: false, accessory: "crescent" },
  pet_handler: { gender: "male", faceShape: "long", skin: "#784833", hair: "#4A2B22", hairStyle: "sleek", outfit: "#332711", mask: false, accessory: "earring" },
};

const KEY = "afterhours.character-look.v1";

export function normalizeCharacterLook(value: unknown): CharacterLook {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...DEFAULT_LOOK };
  const candidate = value as Partial<CharacterLook>;
  return {
    gender: candidate.gender === "male" ? "male" : "female",
    persona: CHARACTER_PERSONAS.some((item) => item.id === candidate.persona) ? candidate.persona! : DEFAULT_LOOK.persona,
    faceShape: ["oval", "angular", "heart", "round", "long"].includes(candidate.faceShape || "") ? candidate.faceShape! : DEFAULT_LOOK.faceShape,
    skin: SKINS.some((item) => item.color === candidate.skin) ? candidate.skin! : DEFAULT_LOOK.skin,
    hair: HAIRS.some((item) => item.color === candidate.hair) ? candidate.hair! : DEFAULT_LOOK.hair,
    hairStyle: HAIR_STYLES.some((item) => item.id === candidate.hairStyle) ? candidate.hairStyle! : DEFAULT_LOOK.hairStyle,
    outfit: OUTFITS.some((item) => item.color === candidate.outfit) ? candidate.outfit! : DEFAULT_LOOK.outfit,
    mask: typeof candidate.mask === "boolean" ? candidate.mask : DEFAULT_LOOK.mask,
    tattoos: typeof candidate.tattoos === "boolean" ? candidate.tattoos : DEFAULT_LOOK.tattoos,
    neckDetail: ["collar", "chain", "none"].includes(candidate.neckDetail || "") ? candidate.neckDetail! : DEFAULT_LOOK.neckDetail,
    accessory: ["crescent", "earring", "sigil"].includes(candidate.accessory || "") ? candidate.accessory! : DEFAULT_LOOK.accessory,
  };
}

export function getCharacterPersonaLabel(persona: CharacterPersona, language: Language): string {
  const selected = CHARACTER_PERSONAS.find((item) => item.id === persona) ?? CHARACTER_PERSONAS[2];
  return selected[language];
}

function loadLook(profileId: string): CharacterLook {
  try {
    const raw = localStorage.getItem(KEY + ":" + profileId);
    if (!raw) return { ...DEFAULT_LOOK };
    return normalizeCharacterLook(JSON.parse(raw));
  } catch { return { ...DEFAULT_LOOK }; }
}
export function resolveCharacterLookForProfile(
  currentProfileId: string,
  currentLook: CharacterLook,
  activeProfileId: string,
  loadProfileLook: (profileId: string) => CharacterLook = loadLook,
): CharacterLook {
  return currentProfileId === activeProfileId ? currentLook : loadProfileLook(activeProfileId);
}

function AvatarArt({ look }: { look: CharacterLook }) {
  const masculine = look.gender === "male";
  const facePath = ({ oval: "M82 76 C93 56 147 56 158 76 L157 140 C155 168 139 187 120 190 C101 187 85 168 83 140Z", angular: "M82 76 C91 55 149 55 158 76 L155 139 L142 174 L120 194 L98 174 L85 139Z", heart: "M82 76 C94 55 146 55 158 76 L158 137 C151 163 137 181 120 191 C103 181 89 163 82 137Z", round: "M78 83 C84 52 156 52 162 83 L159 143 C154 173 139 190 120 192 C101 190 86 173 81 143Z", long: "M84 74 C94 54 146 54 156 74 L153 148 C150 177 136 194 120 197 C104 194 90 177 87 148Z" } as Record<string,string>)[look.faceShape] || "M82 76 C93 56 147 56 158 76 L157 140 C155 168 139 187 120 190 C101 187 85 168 83 140Z";
  const faceFeatures = ({
    oval: { brow: "M91 117 Q103 110 114 116 M126 116 Q137 110 149 117", eyes: "M94 126 Q104 121 113 126 M127 126 Q136 121 146 126", nose: "M120 127 Q116 143 120 148", mouth: "M108 160 Q120 165 132 160" },
    angular: { brow: "M90 116 L114 113 M126 113 L150 116", eyes: "M93 126 L114 124 M126 124 L147 126", nose: "M120 126 L114 148 L122 150", mouth: "M108 160 L120 163 L132 160" },
    heart: { brow: "M91 115 Q102 108 114 116 M126 116 Q138 108 149 115", eyes: "M94 126 Q104 118 114 126 M126 126 Q136 118 146 126", nose: "M120 127 Q118 140 120 148", mouth: "M108 159 Q120 167 132 159" },
    round: { brow: "M90 117 Q103 112 114 117 M126 117 Q137 112 150 117", eyes: "M93 127 Q104 120 115 127 M125 127 Q136 120 147 127", nose: "M120 128 Q116 141 120 148", mouth: "M107 160 Q120 164 133 160" },
    long: { brow: "M91 116 Q103 112 114 116 M126 116 Q137 112 149 116", eyes: "M94 126 Q104 123 114 126 M126 126 Q136 123 146 126", nose: "M120 126 L118 149 L122 151", mouth: "M109 162 Q120 165 131 162" },
  } as Record<string, { brow: string; eyes: string; nose: string; mouth: string }>)[look.faceShape] || { brow: "M91 117 Q103 110 114 116 M126 116 Q137 110 149 117", eyes: "M94 126 Q104 121 113 126 M127 126 Q136 121 146 126", nose: "M120 127 Q116 143 120 148", mouth: "M108 160 Q120 165 132 160" };
  const longHair = look.hairStyle === "waves" || look.hairStyle === "curls";
  const shortHair = look.hairStyle === "short" || (masculine && look.hairStyle === "sleek");
  const hairShape = shortHair
    ? "M62 125 C55 65 80 29 119 25 C163 21 187 60 178 125 L163 105 C151 82 133 72 119 70 C103 75 83 91 76 119Z"
    : "M59 142 C48 72 72 23 119 20 C171 17 194 66 181 144 L176 217 C169 230 158 211 157 182 L153 123 C145 91 132 77 119 72 C101 81 86 101 82 129 L78 207 C68 222 59 202 59 142Z";
  return <svg className="character-art" viewBox="0 0 240 300" role="img" aria-label={masculine ? "AFTER HOURS masculine character portrait" : "AFTER HOURS feminine character portrait"}>
    <defs>
      <linearGradient id="ahPortraitBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#302113"/><stop offset=".48" stopColor="#100c08"/><stop offset="1" stopColor="#050403"/></linearGradient>
      <linearGradient id="ahPortraitGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f1d9ad"/><stop offset=".5" stopColor="#b58a50"/><stop offset="1" stopColor="#6f4a26"/></linearGradient>
      <linearGradient id="ahPortraitSkin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={look.skin}/><stop offset=".48" stopColor={look.skin}/><stop offset="1" stopColor="#20120e"/></linearGradient>
      <linearGradient id="ahPortraitCloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={look.outfit}/><stop offset="1" stopColor="#030303"/></linearGradient>
      <radialGradient id="ahPortraitLight" cx="50%" cy="35%" r="65%"><stop offset="0" stopColor="#d5a969" stopOpacity=".22"/><stop offset="1" stopColor="#080604" stopOpacity="0"/></radialGradient>
    </defs>
    <rect width="240" height="300" rx="8" fill="url(#ahPortraitBg)"/>
    <rect width="240" height="300" rx="8" fill="url(#ahPortraitLight)"/>
    <path d="M18 300 C22 242 47 218 83 204 L104 188 L136 188 L157 204 C193 218 218 242 222 300Z" fill="url(#ahPortraitCloth)"/>
    <path d="M78 218 L103 194 L120 219 L137 194 L162 218 L151 300 L89 300Z" fill="#090806" stroke="url(#ahPortraitGold)" strokeOpacity=".5" strokeWidth="1"/>
    <path d={hairShape} fill={look.hair}/>
    {longHair && <path d={look.hairStyle==="curls"?"M62 80 C49 101 69 118 57 143 C48 165 64 185 60 211 M178 78 C193 99 173 119 185 145 C195 168 177 190 181 211":"M65 78 C52 107 70 129 61 160 C57 180 69 196 67 211 M175 78 C188 106 170 129 179 160 C183 180 171 196 173 211"} fill="none" stroke={look.hair} strokeWidth={look.hairStyle==="curls"?13:10} strokeLinecap="round"/>}
    <path d={facePath} fill="url(#ahPortraitSkin)"/>
    <path d="M81 82 C91 56 146 53 159 82 C153 68 140 63 120 65 C102 65 91 72 81 93Z" fill={look.hair}/>
    <g fill="none" stroke="#21120f" strokeLinecap="round" strokeLinejoin="round">
      <path d={faceFeatures.brow} strokeWidth={masculine ? 2.8 : 2.1} strokeOpacity=".9"/>
      <path d={faceFeatures.eyes} strokeWidth={masculine ? 2.1 : 1.8} strokeOpacity=".88"/>
      <path d={faceFeatures.nose} strokeWidth="1.45" strokeOpacity=".55"/>
      <path d={faceFeatures.mouth} strokeWidth={masculine ? 1.8 : 2.2} stroke="#5d302b" strokeOpacity=".9"/>
    </g>
    {!masculine && <path d="M111 162 Q120 166 129 162" fill="none" stroke="#d59b83" strokeWidth="1.2" strokeLinecap="round"/>}
    {look.mask && <path d="M83 113 C105 105 135 105 157 113 L151 143 C132 150 108 150 89 143Z" fill="#0b0907" stroke="url(#ahPortraitGold)" strokeWidth="1.2"/>}
    {look.tattoos && <g fill="none" stroke="#171310" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" opacity=".82">
      {/* Chicano-inspired black-and-grey ornamental neck and collarbone ink */}
      <path d="M91 158 C88 166 91 174 98 180 C101 183 102 187 101 190 M149 158 C152 166 149 174 142 180 C139 183 138 187 139 190"/>
      <path d="M95 165 C99 160 104 162 105 167 C106 172 101 176 97 173 C94 171 94 168 97 166 C100 164 103 167 101 170"/>
      <path d="M145 165 C141 160 136 162 135 167 C134 172 139 176 143 173 C146 171 146 168 143 166 C140 164 137 167 139 170"/>
      <path d="M97 179 C101 177 104 180 103 184 M143 179 C139 177 136 180 137 184"/>
      <path d="M108 181 C112 176 116 177 120 182 C124 177 128 176 132 181 M108 184 C113 188 116 188 120 184 C124 188 127 188 132 184"/>
      <path d="M112 168 C115 164 118 164 120 168 C122 164 125 164 128 168 M120 168 L120 178"/>
      <path d="M89 173 l-4 4 5 2 M151 173 l4 4 -5 2"/>
      <path d="M106 190 C111 194 115 195 120 194 C125 195 129 194 134 190" strokeWidth="1"/>
      <path d="M117 174 l3 -3 3 3 -3 3Z" strokeWidth=".9"/>
    </g>}
    <path d="M101 188 L120 216 L139 188" fill="none" stroke="url(#ahPortraitGold)" strokeOpacity=".55" strokeWidth="1"/>
    {look.neckDetail==="collar"&&<><path d="M88 184 C105 201 135 201 152 184 L157 201 C137 219 103 219 83 201Z" fill="#090806" stroke="url(#ahPortraitGold)" strokeWidth="1.5"/><circle cx="120" cy="211" r="3" fill="#d8b477"/></>}
    {look.neckDetail==="chain"&&<><path d="M91 185 C108 220 132 220 149 185" fill="none" stroke="url(#ahPortraitGold)" strokeWidth="1.5"/><path d="M120 208 l4 5 -4 5 -4 -5Z" fill="#d8b477"/></>}
    {look.accessory==="crescent"&&<path d="M159 83 A10 10 0 1 0 171 99 A8 8 0 0 1 159 83Z" fill="#dfbd83"/>}
    {look.accessory==="earring"&&<><circle cx="82" cy="147" r="2.5" fill="#dfbd83"/><path d="M82 150v10l5 4" fill="none" stroke="#dfbd83" strokeWidth="1.2"/></>}
    {look.accessory==="sigil"&&<><path d="M120 238l8 9-8 9-8-9Z" fill="none" stroke="url(#ahPortraitGold)" strokeWidth="1.3"/><circle cx="120" cy="247" r="15" fill="none" stroke="#9b7445" strokeWidth=".7"/></>}
    <path d="M17 50V17H50 M190 17h33v33 M17 250v33h33 M190 283h33v-33" fill="none" stroke="url(#ahPortraitGold)" strokeOpacity=".9" strokeWidth="1.3"/>
    <rect x="8" y="8" width="224" height="284" rx="6" fill="none" stroke="url(#ahPortraitGold)" strokeOpacity=".55" strokeWidth=".8"/>
  </svg>;
}

export default function CharacterStudio({ profileId, language = "nl", xp = 0 }: { profileId: string; language?: Language; xp?: number }) {
  const [profileLook, setProfileLook] = useState(() => ({ profileId, look: loadLook(profileId) }));
  const look = useMemo(
    () => resolveCharacterLookForProfile(profileLook.profileId, profileLook.look, profileId),
    [profileLook, profileId],
  );
  const [expanded, setExpanded] = useState(true);
  const t = (nl: string, en: string) => language === "nl" ? nl : en;
  const rank = rankProgressFromXp(xp);
  const nextRankMessage = rank.isMaxRank ? t("Hoogste rang bereikt", "Highest rank reached") : t(`Nog ${rank.xpToNext} XP tot ${rank.nextRankName}`, `${rank.xpToNext} XP to ${rank.nextRankName}`);
  const personaLabel = getCharacterPersonaLabel(look.persona, language);
  useEffect(() => {
    if (profileLook.profileId !== profileId) {
      setProfileLook({ profileId, look: loadLook(profileId) });
    }
  }, [profileId, profileLook.profileId]);
  const update = (patch: Partial<CharacterLook>) => {
    const personaChanged = patch.persona && patch.persona !== look.persona;
    const next = { ...look, ...(personaChanged ? PERSONA_AVATAR_PRESETS[patch.persona!] : {}), ...patch };
    setProfileLook({ profileId, look: next });
    try { localStorage.setItem(KEY + ":" + profileId, JSON.stringify(next)); } catch { /* local-only fallback */ }
  };
  return <section className="character-studio">
    <button className="character-studio-toggle" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
      <span><Sparkles size={15}/><span><strong>{t("CHARACTER STUDIO", "CHARACTER STUDIO")}</strong><small>{t("Jouw identiteit. Jouw evolutie.", "Your identity. Your evolution.")}</small></span></span>
      <ChevronDown className={expanded ? "rotated" : ""} size={17}/>
    </button>
    {expanded && <div className="character-studio-body">
      <div className="character-preview">
        <div className={`character-art-frame character-art-rank-${rank.rankIndex}`} data-rank={rank.rankIndex}>
          <AvatarArt look={look}/>
        </div>
        <div className="character-preview-details">
          <div className="character-preview-caption"><span className="eyebrow">AFTER HOURS IDENTITY</span><strong>{personaLabel}</strong><small>{t("BDSM-profielnaam · geen roltoewijzing of toestemming", "BDSM profile name · not a role assignment or consent")}</small></div>
          <div className="character-rank-panel">
            <div className="character-rank-heading">
              <span className="eyebrow">{t("RANG-EVOLUTIE", "RANK EVOLUTION")}</span>
              <strong>{rank.rankName}</strong>
            </div>
            <div className="character-rank-progress-track" role="progressbar" aria-label={t("Voortgang naar volgende rang", "Progress to next rank")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={rank.progressPercent} aria-valuetext={nextRankMessage}>
              <span className="character-rank-progress-fill" style={{ width: `${rank.progressPercent}%` }}/>
            </div>
            <div className="character-rank-meta"><small>{nextRankMessage}</small><small>{Math.floor(rank.xp)} XP</small></div>
          </div>
        </div>
      </div>
      <div className="character-options">
        <div className="character-field"><span className="eyebrow">{t("KIES JE CHARACTER", "CHOOSE YOUR CHARACTER")}</span><div className="character-segment">
          <button className={look.gender === "female" ? "selected" : ""} aria-pressed={look.gender === "female"} onClick={() => update({ gender: "female" })}>{t("Vrouwelijk", "Feminine")}{look.gender === "female" && <Check size={14}/>}</button>
          <button className={look.gender === "male" ? "selected" : ""} aria-pressed={look.gender === "male"} onClick={() => update({ gender: "male" })}>{t("Mannelijk", "Masculine")}{look.gender === "male" && <Check size={14}/>}</button>
        </div></div>
        <div className="character-field">
          <span className="eyebrow">{t("KIES JE BDSM-PROFIELNAAM", "CHOOSE YOUR BDSM PROFILE NAME")}</span>
          <div className="character-segment wrap" role="group" aria-label={t("BDSM-profielnaam", "BDSM profile name")}>
            {CHARACTER_PERSONAS.map((persona) => (
              <button
                type="button"
                key={persona.id}
                className={look.persona === persona.id ? "selected" : ""}
                aria-pressed={look.persona === persona.id}
                onClick={() => update({ persona: persona.id })}
              >
                {persona[language]}
              </button>
            ))}
          </div>
          <small className="character-save-note">{t("Deze naam beschrijft je gekozen persona. Rollen, grenzen en toestemming spreek je steeds apart af.", "This name describes your chosen persona. Roles, boundaries and consent are always agreed separately.")}</small>
        </div>
        <div className="character-field"><span className="eyebrow">{t("GEZICHTSVORM", "FACE SHAPE")}</span><div className="character-segment wrap">{FACE_SHAPES.map((item) => <button key={item.id} className={look.faceShape === item.id ? "selected" : ""} aria-pressed={look.faceShape === item.id} onClick={() => update({ faceShape: item.id })}>{t(item.nl, item.en)}</button>)}</div></div>
        <div className="character-field"><span className="eyebrow">{t("HUIDTINT", "SKIN TONE")}</span><div className="character-swatches">{SKINS.map((item) => <button key={item.color} className={look.skin === item.color ? "selected" : ""} aria-pressed={look.skin === item.color} onClick={() => update({ skin: item.color })} aria-label={item.label} title={item.label} style={{ background: item.color }}>{look.skin === item.color && <Check size={13}/>}</button>)}</div></div>
        <div className="character-field"><span className="eyebrow">{t("HAARKLEUR", "HAIR COLOUR")}</span><div className="character-swatches">{HAIRS.map((item) => <button key={item.color} className={look.hair === item.color ? "selected" : ""} aria-pressed={look.hair === item.color} onClick={() => update({ hair: item.color })} aria-label={item.label} title={item.label} style={{ background: item.color }}>{look.hair === item.color && <Check size={13}/>}</button>)}</div></div>
        <div className="character-field"><span className="eyebrow">{t("HAARSTIJL", "HAIR STYLE")}</span><div className="character-segment wrap">{HAIR_STYLES.map((item) => <button key={item.id} className={look.hairStyle === item.id ? "selected" : ""} aria-pressed={look.hairStyle === item.id} onClick={() => update({ hairStyle: item.id })}>{t(item.nl, item.en)}</button>)}</div></div>
        <div className="character-field"><span className="eyebrow">{t("OUTFIT", "OUTFIT")}</span><div className="character-swatches outfit-swatches">{OUTFITS.map((item) => <button key={item.color} className={look.outfit === item.color ? "selected" : ""} aria-pressed={look.outfit === item.color} onClick={() => update({ outfit: item.color })} aria-label={item.label} title={item.label} style={{ background: item.color }}>{look.outfit === item.color && <Check size={13}/>}</button>)}</div></div>
        <div className="character-field"><span className="eyebrow">{t("DETAILS", "DETAILS")}</span><div className="character-segment wrap">
          <button className={look.neckDetail === "collar" ? "selected" : ""} aria-pressed={look.neckDetail === "collar"} onClick={() => update({ neckDetail: "collar" })}>{t("Collar", "Collar")}</button>
          <button className={look.neckDetail === "chain" ? "selected" : ""} aria-pressed={look.neckDetail === "chain"} onClick={() => update({ neckDetail: "chain" })}>{t("Ketting", "Chain")}</button>
          <button className={look.neckDetail === "none" ? "selected" : ""} aria-pressed={look.neckDetail === "none"} onClick={() => update({ neckDetail: "none" })}>{t("Geen", "None")}</button>
          <button className={look.accessory === "crescent" ? "selected" : ""} aria-pressed={look.accessory === "crescent"} onClick={() => update({ accessory: "crescent" })}>{t("Halvemaan", "Crescent")}</button>
          <button className={look.accessory === "earring" ? "selected" : ""} aria-pressed={look.accessory === "earring"} onClick={() => update({ accessory: "earring" })}>{t("Oorbel", "Earring")}</button>
          <button className={look.accessory === "sigil" ? "selected" : ""} aria-pressed={look.accessory === "sigil"} onClick={() => update({ accessory: "sigil" })}>Sigil</button>
        </div></div>
        <label className="character-mask-toggle"><input type="checkbox" checked={look.tattoos} onChange={(event) => update({ tattoos: event.target.checked })}/><span>{t("Chicano black-and-grey tattoo details", "Chicano black-and-grey tattoo details")}</span></label>
        <label className="character-mask-toggle"><input type="checkbox" checked={look.mask} onChange={(event) => update({ mask: event.target.checked })}/><span>{t("Voeg een elegant masker toe", "Add an elegant mask")}</span></label>
        <p className="character-save-note">{t("Je look wordt op dit apparaat bewaard. Spelvoortgang, XP en ranks blijven voor ieder character gelijk.", "Your look is saved on this device. Gameplay, XP and ranks remain the same for every character.")}</p>
      </div>
    </div>}
  </section>;
}
