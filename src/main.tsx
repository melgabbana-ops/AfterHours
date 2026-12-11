import React,{useEffect,useMemo,useRef,useState}from"react";
import UnderConstruction from "./UnderConstruction";
import MaintenanceBootstrap from "./MaintenanceBootstrap";
import Teaser from "./Teaser";
import ColdOpenIntro from "./ColdOpenIntro";

import BadgeShowcase from "./BadgeShowcase";
import { recordAchievement } from "./achievements";
import{createRoot}from"react-dom/client";
import{Shield,Lock,Play,Pause,RotateCcw,ChevronRight,User,Settings,Home,Timer,CheckCircle2,Square,Activity,LogOut,Sparkles,Radio,Bell,BookOpen,EyeOff,ShoppingBag,MessageCircle,CalendarDays,Droplet,Flower2,Leaf,Headphones,NotebookPen,Clapperboard,Gamepad2}from"lucide-react";
import"./styles.css";
import"./approved-cinematic.css";
import"./reference-home.css";
import"./reference-pages.css";
import"./cinematic-world.css";
import"./tablet-layout.css";
import"./layout-finish.css";
import"./visual-polish.css";
import ConsentScreen from "./ConsentScreen";











import MoodCheckIn from "./MoodCheckIn";
import AftercareNote from "./AftercareNote";
import AftercareJournal from "./AftercareJournal";
import AftercareHistoryNote from "./AftercareHistoryNote";
import AftercareMeditation from "./AftercareMeditation";
import SessionSummary from "./SessionSummary";
import type { SessionCompletionSummary } from "./sessionSummary";



import { recordSessionMoodRemote, type MoodCode, type MoodPhase } from "./services/moods";
import type{AfterHoursState,AvatarStyle,Screen,Safety,SessionHistoryEntry}from"./types";
import {initialScreenFromSearch, shouldShowColdIntro, shouldShowMaintenancePreview, shouldShowTeaser} from "./navigation";
import { isNotificationBackdropClick } from "./notificationOverlay";
import{loadState,saveState,loadTimer,saveTimer,clearTimer,defaultState}from"./storage";
import{loadRemoteState,loadRemoteRounds,syncRemoteState,updateRemoteUsername,completeRemoteSession,revokeRemoteConsent}from"./services/backend";
import{supabase,supabaseConfigured}from"./services/supabase";
import{getCurrentUser,sendMagicLink,signInWithProvider,signInWithPassword,signUpWithPassword,resetPassword,updatePassword,signOut}from"./services/auth";
import{playNotificationSound,primeNotificationAudio}from"./services/notificationSound";
import{levelFromXp,rankFromXp,rankIndexFromXp,rankNames,rankThresholds}from"./progression";
import { isSessionCompletionOwner } from "./sessionOwnership";
import{notificationEvents}from"./services/notifications";
import { applyLocalEmergencyStop, createEmergencyStoppedState, getEmergencyStopStatusMessage, hasVerifiedRemoteSessionContext } from "./emergencyStop";
import{canStartSessionWithVerifiedState,getPendingStopTimestamp,getSessionSafetyAnnouncement,getTaskChoiceFeedback,isTaskPassed,PASS_TASK_SELECTION,shouldResumeSession,shouldResumeSessionBeforeHydration}from"./services/sessionSafety";
import { shouldShowSafetyPlanEmergencyStop } from "./safetyPlanEmergency";
import { shouldShowColdOpenEmergencyStop } from "./coldOpenSafety";
import {getMaintenanceStatus,formatMaintenanceDate,type MaintenanceConfig} from "./maintenance";
import { getGuidedExperienceBlockReason } from "./experienceAccess";
import { getKinkTestSessionKey, type KinkTestResult } from "./kinkTest";
import { isBDSMProfileName } from "./profileName";
import { stopActiveExperienceRunsForAccount } from "./experienceEmergencyStop";
import { enqueuePendingExperienceStop, removePendingExperienceStop, type PendingExperienceStopStorage } from "./pendingExperienceStop";
function pendingWorldStopStorages(): PendingExperienceStopStorage[] {
 const storages: PendingExperienceStopStorage[] = [];
 try { storages.push(window.localStorage); } catch { /* Browser storage may be disabled. */ }
 try { storages.push(window.sessionStorage); } catch { /* Try the other browser store. */ }
 return storages;
}
function queuePendingWorldStop(runId: string, ownerId: string): boolean {
 for (const storage of pendingWorldStopStorages()) {
  if (enqueuePendingExperienceStop(storage, runId, ownerId)) return true;
 }
 return false;
}
function clearPendingWorldStop(runId: string, ownerId: string): void {
 for (const storage of pendingWorldStopStorages()) removePendingExperienceStop(storage, runId, ownerId);
}
async function stopRemoteWorldRunsForAccount(ownerId: string) {
 const worldRecords = await import("./services/worldRecords");
 return stopActiveExperienceRunsForAccount({
  ownerId,
  loadRuns: worldRecords.loadExperienceRuns,
  withdrawConsent: worldRecords.withdrawExperienceConsent,
  updateRun: worldRecords.updateExperienceRun,
  queuePendingStop: queuePendingWorldStop,
  clearPendingStop: clearPendingWorldStop,
 });
}

const PromptLibrary = React.lazy(() => import("./PromptLibrary"));
const Insights = React.lazy(async () => ({ default: (await import("./Insights")).Insights }));
const RadioRoom = React.lazy(async () => ({ default: (await import("./RadioRoom")).RadioRoom }));
const MediaVault = React.lazy(() => import("./MediaVault"));
const SafetyPlan = React.lazy(() => import("./SafetyPlan"));
const Monetization = React.lazy(() => import("./Monetization"));
const CharacterStudio = React.lazy(() => import("./CharacterStudio"));
const KinkPersonalityTest = React.lazy(() => import("./KinkPersonalityTest"));
const Onboarding = React.lazy(() => import("./Onboarding"));
const Missions = React.lazy(() => import("./Missions"));
const AdminDashboard = React.lazy(() => import("./AdminDashboard"));
const LegalCenter = React.lazy(() => import("./LegalCenter"));
const SocialStudio = React.lazy(() => import("./SocialStudio"));
const MoodHistory = React.lazy(() => import("./MoodHistory"));
const LovenseControl = React.lazy(() => import("./LovenseControl"));
const DailyAfterHours = React.lazy(() => import("./DailyAfterHours"));
const CinematicWorld = React.lazy(() => import("./CinematicWorld"));
const CouplesPlay = React.lazy(() => import("./CouplesPlay"));
const SettingsScreen = React.lazy(() => import("./SettingsScreen"));

class AppErrorBoundary extends React.Component<React.PropsWithChildren, {hasError:boolean;stopApplied:boolean;stopSaveFailed:boolean;remoteStopStatus:"idle"|"pending"|"confirmed"|"failed"|"local-only";remoteStopError:string}>{
 state: {hasError:boolean;stopApplied:boolean;stopSaveFailed:boolean;remoteStopStatus:"idle"|"pending"|"confirmed"|"failed"|"local-only";remoteStopError:string} = {hasError:false,stopApplied:false,stopSaveFailed:false,remoteStopStatus:"idle",remoteStopError:""};
 static getDerivedStateFromError(){return {hasError:true};}
 componentDidCatch(){try{localStorage.setItem("afterhours.last-ui-error",new Date().toISOString())}catch{}}
 handleEmergencyStop=()=>{
  const now=new Date().toISOString();
  // Capture the pre-STOP context first. applyLocalEmergencyStop intentionally
  // changes consent/session to revoked/stopped, so its result cannot prove
  // whether a remote session existed before the emergency action.
  let remoteContext:AfterHoursState|null=null;
  try { remoteContext=loadState(); } catch { /* Never invent a remote session when local state is unreadable. */ }
  const localStop=applyLocalEmergencyStop({loadState,saveState,clearTimer},now);
  const current=localStop.stoppedState;
  const saved=localStop.saved;
  const remoteAvailable=supabaseConfigured&&Boolean(supabase)&&hasVerifiedRemoteSessionContext(remoteContext);
  if(!current){
   this.setState({stopApplied:false,stopSaveFailed:true,remoteStopStatus:"failed",remoteStopError:"De lokale sessiestatus kon niet worden gelezen. Serverintrekking kan zonder sessiecontext niet veilig worden gekoppeld."});
   return;
  }
  this.setState({
   stopApplied:saved,
   stopSaveFailed:!saved,
   remoteStopStatus:remoteAvailable?"pending":"local-only",
   remoteStopError:"",
  });
  // Local STOP is always committed first. Remote revocation is attempted only
  // when the pre-STOP snapshot proves an account-owned remote session exists.
  if(!remoteAvailable||!remoteContext)return;
  void revokeRemoteConsent(remoteContext.session.id,now).then(error=>{
   this.setState({remoteStopStatus:error?"failed":"confirmed",remoteStopError:error??""});
  }).catch(error=>{
   this.setState({
    remoteStopStatus:"failed",
    remoteStopError:error instanceof Error?error.message:"Serverintrekking kon niet worden bevestigd.",
   });
  });
  void supabase!.auth.getUser().then(({data,error})=>{
   if(error||!data.user)return undefined;
   return stopRemoteWorldRunsForAccount(data.user.id);
  }).then(result=>{
   if(!result||result.unpersisted===0&&result.queued===0)return;
   const detail=result.unpersisted>0
    ?"Experience Engine STOP kon niet volledig worden bevestigd of lokaal worden vastgelegd."
    :"Experience Engine STOP is lokaal bewaard en wacht op serverbevestiging.";
   this.setState(previous=>({remoteStopError:previous.remoteStopError?previous.remoteStopError+" "+detail:detail}));
  }).catch(()=>{
   const detail="Experience Engine STOP kon niet op de server worden gecontroleerd.";
   this.setState(previous=>({remoteStopError:previous.remoteStopError?previous.remoteStopError+" "+detail:detail}));
  });
 };
 render(){
  if(this.state.hasError){
   let alreadyStopped=false;
   try {
    const localState=loadState();
    alreadyStopped=localState.session.status==="stopped"&&localState.consent.status==="revoked";
   } catch {
    // Storage can be unavailable in the crash fallback; keep the local STOP control available.
   }
   return <div className="gate"><div className="gate-card" role="alert"><img className="gate-logo" src={`${import.meta.env.BASE_URL}after-hours-brand-logo-transparent.svg`} alt="AFTER HOURS" /><h1>Veilige herstelmodus</h1><p>Er ging iets mis in de interface. Je lokale sessiestatus blijft behouden.</p>{!alreadyStopped&&!this.state.stopApplied&&<button type="button" className="safety-stop-action" aria-label={this.state.remoteStopStatus==="confirmed"?"Lokale STOP-opslag opnieuw proberen":"STOP: sessie onmiddellijk stoppen"} onClick={this.handleEmergencyStop}>{this.state.remoteStopStatus==="confirmed"?"LOKAAL OPNIEUW PROBEREN":"STOP NU"}</button>}{(alreadyStopped||this.state.stopApplied||this.state.remoteStopStatus!=="idle")&&<p role={this.state.remoteStopStatus==="failed"?"alert":"status"}>{getEmergencyStopStatusMessage(this.state.remoteStopStatus,this.state.stopSaveFailed,this.state.remoteStopError)}</p>}{this.state.stopSaveFailed&&<p role="alert">De lokale opslag kon STOP niet bevestigen. Houd de app open en controleer de opslaginstellingen.</p>}{this.state.remoteStopStatus==="failed"&&(alreadyStopped||this.state.stopApplied)&&<button type="button" className="gate-safety-link" onClick={this.handleEmergencyStop}>Serverintrekking opnieuw proberen</button>}<button onClick={()=>window.location.reload()}>Opnieuw laden</button></div></div>;
  }
  return this.props.children;
 }
}



const roundTasks=[
 {label:"CHECK-IN · INTENTIE",question:"Welke energie past vandaag bij je?",choices:["Rustig opbouwen","Bewust leiden","Eerst afstemmen"]},
 {label:"DYNAMIEK · REGIE",question:"Wat staat deze ronde centraal?",choices:["Tempo","Grenzen","Vertrouwen"]},
 {label:"AFTERCARE · SIGNALEN",question:"Welk signaal krijgt vandaag voorrang?",choices:["Pauze","Stop","Opnieuw afstemmen"]}
];
const roundTasksEnglish=[
 {label:"CHECK-IN · INTENTION",question:"What kind of energy feels right for you today?",choices:["Build slowly","Lead with intention","Check in first"]},
 {label:"DYNAMIC · LEADERSHIP",question:"What should guide this round?",choices:["Pace","Boundaries","Trust"]},
 {label:"AFTERCARE · SIGNALS",question:"Which signal takes priority today?",choices:["Pause","Stop","Check in again"]}
];

const fallbackRounds=[
 {title:"De Eerste Stap",text:"Neem even de tijd. Spreek af wat vandaag welkom is, wat niet past en wat openblijft voor overleg.",time:1200},
 {title:"De Richting",text:"Kies een opdracht binnen de afgesproken grenzen. Communiceer helder en geef ruimte om van richting te veranderen.",time:1200},
 {title:"De Verdieping",text:"Blijf aanwezig, check bij elkaar in en gebruik het afgesproken stopwoord als dat nodig is. Sluit af met aftercare.",time:1200}
];
const fallbackRoundsEnglish=[
 {title:"The First Step",text:"Take a moment. Agree on what feels welcome today, what is off-limits, and what remains open for discussion.",time:1200},
 {title:"Choose Your Direction",text:"Choose a prompt within the agreed boundaries. Communicate clearly and leave room to change direction.",time:1200},
 {title:"Go Deeper, Stay Present",text:"Stay present, check in with each other, and use the agreed safeword when needed. Finish with aftercare.",time:1200}
];

const supportItems=[
 {title:"Consent & grenzen",body:"Stoppen mag altijd. Een eerdere afspraak is nooit belangrijker dan een huidige grens."},
 {title:"Veiligheidscheck",body:"Gebruik Pauze bij twijfel en Stop zodra je niet verder wilt."},
 {title:"Account & privacy",body:"Je profiel en sessiegegevens horen bij je eigen account. Deel nooit een wachtwoord of magic-link."}
];

const guidePrompts=[
 {title:"Voor je begint",body:"Check wat vandaag welkom is, wat niet, en welk stopwoord je afspreekt.",action:"Open consent"},
 {title:"Kies de energie",body:"Wil je rustig opbouwen, bewust tempo houden of eerst praten?",action:"Start Experience"},
 {title:"Check de grens",body:"Een grens hoeft niet verdedigd te worden. Vraag, luister en pas de richting aan.",action:"Open Insights"},
 {title:"Na de ervaring",body:"Neem tijd voor aftercare. Sta stil bij wat goed voelde en wat je wilt meenemen.",action:"Open profiel"}
];

function App({maintenanceConfig}:{maintenanceConfig:MaintenanceConfig}){
 const [maintenanceNow,setMaintenanceNow]=useState(()=>Date.now());
 useEffect(()=>{const id=window.setInterval(()=>setMaintenanceNow(Date.now()),30_000);return()=>window.clearInterval(id)},[]);
 const maintenanceStatus=useMemo(()=>getMaintenanceStatus(maintenanceConfig,maintenanceNow),[maintenanceConfig,maintenanceNow]);
 const [appUpdateReady,setAppUpdateReady]=useState(false);
 useEffect(()=>{
  if(!("serviceWorker" in navigator))return;
  let active=true;
  const announceUpdate=(registration:ServiceWorkerRegistration)=>{if(active&&registration.waiting&&navigator.serviceWorker.controller)setAppUpdateReady(true);};
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(registration=>{
   announceUpdate(registration);
   registration.addEventListener("updatefound",()=>{
    const installing=registration.installing;
    if(!installing)return;
    installing.addEventListener("statechange",()=>{if(installing.state==="installed"&&navigator.serviceWorker.controller)announceUpdate(registration);});
   });
   void registration.update().catch(()=>{});
  }).catch(()=>{});
  const onControllerChange=()=>{if(active)window.location.reload();};
  navigator.serviceWorker.addEventListener("controllerchange",onControllerChange);
  return()=>{active=false;navigator.serviceWorker.removeEventListener("controllerchange",onControllerChange);};
 },[]);
 const applyAppUpdate=()=>{setAppUpdateReady(false);navigator.serviceWorker?.getRegistration().then(registration=>registration?.waiting?.postMessage({type:"SKIP_WAITING"}));};
 const [language,setLanguage]=useState<"nl"|"en">(()=>{try{const saved=localStorage.getItem("afterhours.language");return saved==="en"?"en":"nl"}catch{return "nl"}});
 useEffect(()=>{try{localStorage.setItem("afterhours.language",language);document.documentElement.lang=language}catch{}},[language]);
 const t=(nl:string,en:string)=>language==="nl"?nl:en;
 const shareWhatsAppInvite=()=>{const invite=new URL(window.location.href);invite.search="";invite.hash="";const text=language==="en"?"Discover AFTER HOURS, a private 18+ interactive experience.":"Ontdek AFTER HOURS, een privé interactieve ervaring voor 18+.";window.open("https://wa.me/?text="+encodeURIComponent(text+" "+invite.origin+invite.pathname),"_blank","noopener,noreferrer");};
 const localizedRoundTasks=language==="en"?roundTasksEnglish:roundTasks;
 const[state,setState]=useState<AfterHoursState>(()=>loadState());
 const stateRef=useRef(state);
 stateRef.current=state;
 const[authReady,setAuthReady]=useState(!supabaseConfigured);
 const[rounds,setRounds]=useState(fallbackRounds);
 useEffect(()=>{let active=true;const refreshRounds=async()=>{if(!supabaseConfigured){setRounds(language==="en"?fallbackRoundsEnglish:fallbackRounds);return;}try{const remote=await loadRemoteRounds(language);if(!active)return;setRounds(remote.length===3?remote.map(item=>({title:item.title,text:item.body,time:item.durationSeconds})):(language==="en"?fallbackRoundsEnglish:fallbackRounds));}catch{if(active)setRounds(language==="en"?fallbackRoundsEnglish:fallbackRounds);}};void refreshRounds();return()=>{active=false}},[language]);
 const initialScreen=initialScreenFromSearch(window.location.search);
 const[screen,setScreen]=useState<Screen>(initialScreen);
 const[showColdIntro,setShowColdIntro]=useState(()=>shouldShowColdIntro(window.location.search));
 const[completionSummary,setCompletionSummary]=useState<SessionCompletionSummary|null>(null);
 const[insightsInitialTab,setInsightsInitialTab]=useState<"tarot"|"oracle"|"astro">("tarot");
 const [captureAssignment,setCaptureAssignment]=useState<{title:string;task:string}|null>(null);
 const[privacyMode,setPrivacyMode]=useState(false);
 useEffect(()=>{const params=new URLSearchParams(window.location.search);const safetyEntry=params.has("stop")||params.get("screen")==="safety";if(params.has("screen")||params.has("stop")){params.delete("screen");params.delete("stop");if(safetyEntry)params.delete("couple");const query=params.toString();window.history.replaceState({},document.title,window.location.pathname+(query?"?"+query:"")+window.location.hash)}},[]);
 const[running,setRunning]=useState(()=>shouldResumeSessionBeforeHydration(supabaseConfigured,state.session.status,state.consent.status));
 const[seconds,setSeconds]=useState(()=>loadTimer(state.profile.id,state.session.round,rounds[state.session.round]?.time||rounds[0].time));
 const[userEmail,setUserEmail]=useState<string|null>(null);
 const[authEmail,setAuthEmail]=useState("");
 const[authPassword,setAuthPassword]=useState("");
 const[authMode,setAuthMode]=useState<"magic"|"password">("magic");
 const[authBusy,setAuthBusy]=useState(false);
 const[authMessage,setAuthMessage]=useState("");
 const[passwordRecovery,setPasswordRecovery]=useState(false);
 const[syncUserId,setSyncUserId]=useState<string|null>(null);
 const syncUserIdRef=useRef(syncUserId);
 syncUserIdRef.current=syncUserId;
 const kinkTestSessionKey = getKinkTestSessionKey(syncUserId, state.profile.id);
 const [kinkTestSnapshot, setKinkTestSnapshot] = useState<{ sessionKey: string; result: KinkTestResult } | null>(null);
 const activeKinkTestResult = kinkTestSnapshot?.sessionKey === kinkTestSessionKey ? kinkTestSnapshot.result : null;
 useEffect(() => {
  setKinkTestSnapshot(current => current?.sessionKey === kinkTestSessionKey ? current : null);
 }, [kinkTestSessionKey]);
 const handleKinkTestResultChange = (result: KinkTestResult | null) => {
  setKinkTestSnapshot(result ? { sessionKey: kinkTestSessionKey, result } : null);
 };
 const[remoteStateVerified,setRemoteStateVerified]=useState(!supabaseConfigured);
 const[isBusinessAdmin,setIsBusinessAdmin]=useState(false);
 useEffect(()=>{let active=true;const checkAdmin=async()=>{if(!syncUserId||!supabaseConfigured||!supabase){setIsBusinessAdmin(false);return;}try{const{data,error}=await supabase.from("app_admins").select("user_id").eq("user_id",syncUserId).maybeSingle();if(active)setIsBusinessAdmin(!error&&Boolean(data));}catch{if(active)setIsBusinessAdmin(false);}};void checkAdmin();return()=>{active=false}},[syncUserId]);
 useEffect(()=>{if(syncUserId)recordAchievement("login",{profileId:syncUserId})},[syncUserId]);
 const[checkIn,setCheckIn]=useState<"clear"|"pause"|"stop">("clear");
 const[moodBefore,setMoodBefore]=useState<MoodCode|null>(null);
 const[moodDuring,setMoodDuring]=useState<MoodCode|null>(null);
 const[moodAfter,setMoodAfter]=useState<MoodCode|null>(null);
 const[moodMessage,setMoodMessage]=useState("");
 const[aftercareChoice,setAftercareChoice]=useState<"land"|"talk"|"space"|"hydrate"|"relax"|"ground"|"music"|"notes"|"meditation"|null>(null);
 const[aftercareNoteStatus,setAftercareNoteStatus]=useState<"pending"|"saved"|"skipped">("pending");
 const[finishing,setFinishing]=useState(false);
 const finishingSession=useRef(false);
 const[displayNameDraft,setDisplayNameDraft]=useState(()=>state.profile.displayName);
 const[usernameDraft,setUsernameDraft]=useState(()=>state.profile.username);
 const[profileMessage,setProfileMessage]=useState("");
 const[profileNameMessage,setProfileNameMessage]=useState("");
 const[safetySyncMessage,setSafetySyncMessage]=useState("");
 const[safetyAnnouncement,setSafetyAnnouncement]=useState<{message:string;priority:"polite"|"assertive"}>({message:"",priority:"polite"});
 const[aftercareMessage,setAftercareMessage]=useState("");
 useEffect(()=>{setDisplayNameDraft(state.profile.displayName);setUsernameDraft(state.profile.username)},[state.profile.displayName,state.profile.username]);
 const[selectedTask,setSelectedTask]=useState<string|null>(null);
 const[notificationsOpen,setNotificationsOpen]=useState(false);
 const[soundTestFeedback,setSoundTestFeedback]=useState("");
 useEffect(()=>{if(!notificationsOpen)return;const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape")setNotificationsOpen(false)};window.addEventListener("keydown",closeOnEscape);return()=>window.removeEventListener("keydown",closeOnEscape)},[notificationsOpen]);
 const[guideIndex,setGuideIndex]=useState(()=>Math.floor(Math.random()*guidePrompts.length));
 const hydrateGeneration=useRef(0);
 useEffect(()=>{let active=true;
  const hydrate=async()=>{
   const generation=++hydrateGeneration.current;
   const localState=loadState();
   if(supabaseConfigured)setRemoteStateVerified(false);
   if(!supabaseConfigured){
    if(!active||generation!==hydrateGeneration.current)return;
    const localRound=Math.min(Math.max(0,localState.session.round),fallbackRounds.length-1);
    setUserEmail(null);
    setSyncUserId(null);
    setRemoteStateVerified(true);
    setState(localState);
    setRunning(shouldResumeSession(localState.session.status,localState.consent.status));
    setSeconds(loadTimer(localState.profile.id,localRound,fallbackRounds[localRound].time));
    setAuthReady(true);
    return;
   }
   let user;
   try{
    user=await getCurrentUser();
   }catch{
    if(!active||generation!==hydrateGeneration.current)return;
    setRemoteStateVerified(false);
    setProfileMessage(t("Accountstatus kon niet worden gecontroleerd door een verbindingsfout. Je lokale gegevens blijven behouden; controleer je verbinding en laad opnieuw.","Account status could not be checked because of a connection error. Your local data is preserved; check your connection and reload."));
    setAuthReady(true);
    return;
   }
   if(!active||generation!==hydrateGeneration.current)return;
   setUserEmail(user?.email??null);
   setSyncUserId(null);
   if(!user){
    const pendingStopAt=getPendingStopTimestamp(localState.session.status,localState.consent.status,localState.consent.revokedAt,localState.session.updatedAt);
    setRemoteStateVerified(false);
    clearTimer(localState.profile.id);
    setRunning(false);
    setSeconds(fallbackRounds[0].time);
    if(pendingStopAt){
     setState(localState);
     setCheckIn("stop");
     setProfileMessage(t("Je STOP blijft lokaal bewaard. Meld je opnieuw aan en maak verbinding om de serverintrekking te bevestigen.","Your STOP remains saved locally. Sign in again and reconnect to confirm server revocation."));
    }else{
     setState(current=>({...defaultState(),ageConfirmed:current.ageConfirmed,ageConfirmedFor:current.ageConfirmedFor,safety:current.safety}));
    }
    setAuthReady(true);
    return;
   }
   setAuthReady(false);
   const pendingStopAt=getPendingStopTimestamp(localState.session.status,localState.consent.status,localState.consent.revokedAt,localState.session.updatedAt);
   if(pendingStopAt){
    const revocationError=await revokeRemoteConsent(localState.session.id,pendingStopAt);
    let worldStopMessage="";
    try{
     const worldStopResult=await stopRemoteWorldRunsForAccount(user.id);
     if(worldStopResult.unpersisted>0){
      worldStopMessage=t("Niet iedere Experience Engine-stop kon worden bevestigd of veilig voor herhaling worden opgeslagen.","Not every Experience Engine stop could be confirmed or safely queued for retry.");
     }else if(worldStopResult.queued>0){
      worldStopMessage=t("Sommige Experience Engine-stops wachten op serverbevestiging; de herhaling is veilig voor dit account bewaard.","Some Experience Engine stops are awaiting server confirmation; a retry has been safely saved for this account.");
     }else if(worldStopResult.stopped>0){
      worldStopMessage=t("Openstaande Experience Engine-ervaringen zijn ook gestopt.","Unfinished Experience Engine experiences have also been stopped.");
     }
    }catch{
     worldStopMessage=t("Openstaande Experience Engine-ervaringen konden niet worden gecontroleerd.","Unfinished Experience Engine experiences could not be checked.");
    }
    if(!active||generation!==hydrateGeneration.current)return;
    if(revocationError){
     setRemoteStateVerified(false);
     setState(localState);
     setRunning(false);
     setCheckIn("stop");
     setSyncUserId(null);
     const consentFailure=t("Je STOP is lokaal opgeslagen, maar de server heeft de intrekking nog niet bevestigd. De sessie blijft gestopt. Controleer je verbinding; de intrekking wordt automatisch opnieuw geprobeerd zodra je weer online bent.","Your STOP is saved locally, but the server has not confirmed revocation. The session remains stopped. Check your connection; revocation will be retried automatically when you are back online.");
     setSafetySyncMessage(worldStopMessage?consentFailure+" "+worldStopMessage:consentFailure);
     setAuthReady(true);
     return;
    }
    setSafetySyncMessage(worldStopMessage);
   }
   let remoteRounds:Awaited<ReturnType<typeof loadRemoteRounds>>=[];
   try{
    remoteRounds=await loadRemoteRounds(language);
   }catch{
    setProfileMessage(t("De online ervaringsrondes konden niet worden geladen. De standaardrondes blijven beschikbaar.","Online experience rounds could not be loaded. The default rounds remain available."));
   }
   if(!active||generation!==hydrateGeneration.current)return;
   const availableRounds=remoteRounds.length===3?remoteRounds.map(r=>({title:r.title,text:r.body,time:r.durationSeconds})):fallbackRounds;
   if(remoteRounds.length===3)setRounds(availableRounds);
   let remote:AfterHoursState|null=null;
   let remoteLoadFailed=false;
   try{
    remote=await loadRemoteState(localState.session.id,user.id);
   }catch{
    remoteLoadFailed=true;
    setProfileMessage(t("Online sessiegegevens zijn tijdelijk niet bereikbaar. Je lokale gegevens blijven behouden, maar de sessie wordt uit veiligheid niet hervat. Controleer je verbinding en laad opnieuw voordat je verdergaat.","Online session data is temporarily unavailable. Your local data is preserved, but the session is not resumed for safety. Check your connection and reload before continuing."));
   }
   if(!active||generation!==hydrateGeneration.current)return;
   if(remoteLoadFailed){
    setRemoteStateVerified(false);
    setState(localState);
    const restoredRound=Math.min(Math.max(0,localState.session.round),availableRounds.length-1);
    setRunning(shouldResumeSession(localState.session.status,localState.consent.status,false));
    setSeconds(loadTimer(localState.profile.id,restoredRound,availableRounds[restoredRound].time));
    // Keep syncUserId unset: do not resume or push unverified local consent/session state to the server.
    setAuthReady(true);
    return;
   }else if(remote){
    // The verified server session and consent are authoritative. A device clock
    // or stale local snapshot must never override a newer server revocation.
    setState(current=>({...remote,ageConfirmed:current.ageConfirmed&&(current.ageConfirmedFor===user.id),ageConfirmedFor:current.ageConfirmedFor===user.id?user.id:null,safety:current.safety,profile:{...remote.profile,username:remote.profile.username||current.profile.username}}));
    const restoredRound=Math.min(Math.max(0,remote.session.round),availableRounds.length-1);
    setRunning(shouldResumeSession(remote.session.status,remote.consent.status,true));
    setSeconds(loadTimer(user.id,restoredRound,availableRounds[restoredRound].time));
    setRemoteStateVerified(true);
   }else{
    const sameAccount=localState.profile.id===user.id;
    const hasRecoverableLocalSession=localState.session.status!=="ready"||localState.session.round!==0;
    if(sameAccount&&hasRecoverableLocalSession){
     setState(localState);
     setRunning(false);
     const restoredRound=Math.min(Math.max(0,localState.session.round),availableRounds.length-1);
     setSeconds(loadTimer(localState.profile.id,restoredRound,availableRounds[restoredRound].time));
     setRemoteStateVerified(false);
     setSyncUserId(null);
     setProfileMessage(t("Er is geen serverprofiel gevonden voor deze account. Je lokale gegevens zijn behouden, maar de sessie kan niet veilig worden hervat. Herstel eerst het accountprofiel en laad opnieuw.","No server profile was found for this account. Your local data has been preserved, but the session cannot safely resume. Restore the account profile and reload."));
     setAuthReady(true);
     return;
    }else{
     clearTimer(localState.profile.id);
     setRunning(false);
     setSeconds(availableRounds[0].time);
     setState(current=>({...defaultState(),ageConfirmed:current.ageConfirmed,ageConfirmedFor:current.ageConfirmedFor,safety:current.safety}));
     setRemoteStateVerified(false);
    }
   }
   setSyncUserId(user.id);
   setAuthReady(true);
  };
  const handleOnline=()=>{if(active)void hydrate()};
  window.addEventListener("online",handleOnline);
  void hydrate();
  const sub=supabase?.auth.onAuthStateChange((event,session)=>{
   if(!active)return;
   setUserEmail(session?.user?.email??null);
   setSyncUserId(null);
   if(event==="PASSWORD_RECOVERY"){
    setPasswordRecovery(true);
    setAuthMessage("");
    setAuthBusy(false);
    setScreen("admin");
   }
   if(event==="SIGNED_OUT"){
    const localState=loadState();
    const pendingStopAt=getPendingStopTimestamp(localState.session.status,localState.consent.status,localState.consent.revokedAt,localState.session.updatedAt);
    setRemoteStateVerified(false);
    clearTimer(state.profile.id);
    clearTimer("local-profile");
    setUserEmail(null);
    setSyncUserId(null);
    setPasswordRecovery(false);
    setAuthMessage("");
    setAuthBusy(false);
    setRunning(false);
    if(pendingStopAt){
     setState(localState);
     setCheckIn("stop");
     setProfileMessage(t("Je STOP blijft lokaal bewaard. Meld je opnieuw aan en maak verbinding om de serverintrekking te bevestigen.","Your STOP remains saved locally. Sign in again and reconnect to confirm server revocation."));
    }else{
     setState(defaultState());
    }
    window.dispatchEvent(new Event("afterhours:auth-session-ended"));
    setScreen("home");
   }
   if(session?.user){
    window.setTimeout(()=>{if(active)void hydrate()},0);
   }
  });
  return()=>{active=false;window.removeEventListener("online",handleOnline);sub?.data.subscription.unsubscribe()};
 },[]);

 useEffect(()=>{try{saveState(state)}catch{setProfileMessage(t("Lokale opslag is niet beschikbaar. Gebruik een ingelogd account om sessiegegevens server-side op te slaan.","Local storage is unavailable. Sign in to save session data on the server."))}if(!supabaseConfigured||syncUserId){void syncRemoteState(state,syncUserId??"").then(message=>{if(message){setProfileMessage(message);if(supabaseConfigured&&syncUserId)setRemoteStateVerified(false)}else if(supabaseConfigured&&syncUserId)setRemoteStateVerified(true)}).catch(()=>{if(supabaseConfigured&&syncUserId)setRemoteStateVerified(false);setProfileMessage(t("Synchronisatie is tijdelijk niet beschikbaar. Controleer je verbinding voordat je verdergaat.","Sync is temporarily unavailable. Check your connection before continuing."))})}if(!syncUserId)return;},[state,syncUserId]);
 useEffect(()=>{if(!running)return;const profileId=state.profile.id;const roundIndex=state.session.round;const initialSeconds=rounds[roundIndex]?.time??rounds[0].time;const id=setInterval(()=>setSeconds(loadTimer(profileId,roundIndex,initialSeconds)),1000);return()=>clearInterval(id)},[running,state.session.round,state.profile.id,rounds]);
 useEffect(()=>{if(seconds!==0||state.session.status!=="active")return;clearTimer(state.profile.id);setRunning(false);setSafetyAnnouncement(getSessionSafetyAnnouncement("timer-paused",language));saveTimer(state.profile.id,state.session.round,0,false);void playNotificationSound("checkin");setState(s=>({...s,notifications:[notificationEvents.checkIn(t("De tijd van deze ronde is voorbij. De sessie staat op pauze en kan veilig worden hervat.","Time is up for this round. The session is paused and can be safely resumed.")),...s.notifications].slice(0,20),session:{...s.session,status:"paused",updatedAt:new Date().toISOString()}}))},[seconds,state.session.status,rounds,language]);

 const round=state.session.round;
 const consent=state.consent.status==="active";
 const experienceStartBlockedReason = getGuidedExperienceBlockReason({
  consentActive: consent,
  supabaseConfigured,
  authenticated: Boolean(syncUserId),
  remoteStateVerified,
 });
 const safety=state.safety;
 const unreadNotifications=state.notifications.filter(item=>!item.read).length;
 const markNotificationRead=(id:string)=>setState(s=>({...s,notifications:s.notifications.map(item=>item.id===id?{...item,read:true}:item)}));
 const markAllNotificationsRead=()=>setState(s=>({...s,notifications:s.notifications.map(item=>({...item,read:true}))}));
 const testNotificationSound=async()=>{setSoundTestFeedback("");primeNotificationAudio();const played=await playNotificationSound("message");setSoundTestFeedback(played?t("AFTER HOURS-geluid afgespeeld. Hoor je niets? Controleer het volume en de stille modus van je iPhone.","AFTER HOURS sound scheduled. If you hear nothing, check your phone volume and silent mode."):t("Audio is door je browser geblokkeerd. Tik nogmaals op Test eigen geluid en controleer je browserinstellingen.","Your browser blocked audio. Tap Test signature sound again and check your browser settings."));};
 useEffect(()=>{if(showColdIntro||screen==="home"||screen==="legal"||screen==="safety")return;if(!state.ageConfirmed){setScreen("home");return}if(screen==="game"&&state.consent.status!=="active"){setScreen("home")}},[showColdIntro,screen,state.ageConfirmed,state.consent.status]);
 useEffect(()=>{if(state.ageConfirmed&&screen==="home"&&new URLSearchParams(window.location.search).has("couple"))setScreen("couples")},[state.ageConfirmed,screen]);
 const xp=state.profile.xp;
 const currentLevel=Math.max(1,state.profile.level);
 const levelFloor=(currentLevel-1)*200;
 const nextLevelFloor=currentLevel*200;
 const levelProgress=Math.min(100,Math.max(0,Math.round(((xp-levelFloor)/(nextLevelFloor-levelFloor))*100)));
 const progress=Math.round(((round+1)/rounds.length)*100);
 const clock=useMemo(()=>String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0"),[seconds]);
 const persistTimer=(profileId:string,roundIndex:number,value:number,isRunning:boolean)=>{
  if(!saveTimer(profileId,roundIndex,value,isRunning)){
   setProfileMessage(t("Timer kon niet lokaal worden opgeslagen. Houd deze pagina open en controleer je opslaginstellingen.","The timer could not be saved locally. Keep this page open and check your storage settings."));
  }
 };

 const updateSession=(patch:Partial<AfterHoursState["session"]>)=>setState(s=>({...s,session:{...s.session,...patch,updatedAt:new Date().toISOString()}}));
 const pauseRound=()=>{setSafetyAnnouncement(getSessionSafetyAnnouncement("paused",language));setRunning(false);persistTimer(state.profile.id,round,seconds,false);updateSession({status:"paused"})};
 const startRound=()=>{
  if(!canStartSessionWithVerifiedState(supabaseConfigured,Boolean(syncUserId),remoteStateVerified)){
   if(supabaseConfigured&&!syncUserId&&!userEmail){setAuthMessage(t("Log in voordat je een sessie start, zodat consent en actieve speeltijd veilig worden opgeslagen.","Sign in before starting a session so consent and active play time can be saved securely."));setScreen("admin");return}
   setSafetySyncMessage(t("De serverstatus van deze sessie is niet geverifieerd. De sessie blijft gepauzeerd. Controleer je verbinding en laad opnieuw voordat je verdergaat.","The server status of this session has not been verified. The session remains paused. Check your connection and reload before continuing."));
   setRunning(false);
   setScreen("home");
   return;
  }
  if(!consent){setScreen("home");return}
  const resume=state.session.status==="paused"||state.session.status==="active";
  setSafetyAnnouncement(getSessionSafetyAnnouncement(resume?"resumed":"started",language));
  const remaining=resume&&seconds>0?seconds:rounds[round].time;
  setSeconds(remaining);
  setRunning(true);
  persistTimer(state.profile.id,round,remaining,true);
  updateSession({status:"active",startedAt:state.session.startedAt||new Date().toISOString()});
 };
 const finishSession=async()=>{
  if(finishingSession.current||!aftercareChoice)return;
  if(aftercareNoteStatus==="pending"){setAftercareMessage(t("Sla je notitie op of kies overslaan voordat je afrondt.","Save your note or choose skip before finishing."));return;}
  if(!syncUserId){setAftercareMessage(t("Log in om deze sessie veilig af te ronden en XP op te slaan. Je sessie blijft bewaard totdat je bent ingelogd.","Sign in to finish this session safely and save XP. Your session remains saved until you sign in."));return;}
  const expectedUserId=syncUserId;
  const expectedProfileId=state.profile.id;
  finishingSession.current=true;
  setFinishing(true);
  try{
   const completedAt=new Date().toISOString();
   const completedSessionId=state.session.id;
   const remoteResult=await completeRemoteSession(completedSessionId,rounds.length);
   if(!isSessionCompletionOwner({
    userId:syncUserIdRef.current,
    profileId:stateRef.current.profile.id,
    sessionId:stateRef.current.session.id
   },{
    userId:expectedUserId,
    profileId:expectedProfileId,
    sessionId:completedSessionId
   })){
    setAftercareMessage(t("De actieve account, het profiel of de sessie is tijdens het afronden gewijzigd. De lokale voortgang is niet aan het nieuwe profiel gekoppeld. Controleer de oorspronkelijke sessie opnieuw.","The active account, profile, or session changed while finishing. Local progress was not attached to the new profile. Recheck the original session."));
    return;
   }
   if(remoteResult.error){setAftercareMessage(t("Sessie kon niet veilig worden afgerond: ","The session could not be finished safely: ")+remoteResult.error);return;}
   if(remoteResult.alreadyCompleted){
    const remote=await loadRemoteState(completedSessionId,expectedUserId);
    if(!isSessionCompletionOwner({
     userId:syncUserIdRef.current,
     profileId:stateRef.current.profile.id,
     sessionId:stateRef.current.session.id
    },{
     userId:expectedUserId,
     profileId:expectedProfileId,
     sessionId:completedSessionId
    })){
     setAftercareMessage(t("De actieve account, het profiel of de sessie is tijdens het opnieuw laden gewijzigd. De nieuwe profielstatus is niet overschreven.","The active account, profile, or session changed during reload. The new profile state was not overwritten."));
     return;
    }
    if(remote)setState(current=>({...remote,ageConfirmed:current.ageConfirmed,ageConfirmedFor:current.ageConfirmedFor,safety:current.safety,consent:{status:"pending",confirmedAt:null,revokedAt:null}}));
    else setState(current=>({...current,consent:{status:"pending",confirmedAt:null,revokedAt:null},session:{...current.session,round:0,status:"completed",startedAt:null,updatedAt:completedAt}}));
    setRunning(false);
    clearTimer(state.profile.id);
    setProfileMessage(t("Deze sessie was al server-side afgerond. De opgeslagen status is opnieuw geladen; er is geen nieuwe XP toegekend.","This session was already completed on the server. Its saved state was reloaded; no extra XP was awarded."));
    setScreen("home");
    return;
   }
   const earned=remoteResult.xpEarned;
   setCompletionSummary({earned,level:levelFromXp(state.profile.xp+earned),rounds:rounds.length,completedAt,startedAt:state.session.startedAt,moodBefore,moodDuring,moodAfter,aftercareChoice,noteStatus:aftercareNoteStatus==="saved"?"saved":"skipped"});
   recordAchievement("session_complete",{completedSessions:state.profile.sessions+1,profileId:syncUserId});
   void playNotificationSound("message");
   setState(s=>{const nextXp=s.profile.xp+earned;return {...s,consent:{status:"pending",confirmedAt:null,revokedAt:null},profile:{...s.profile,xp:nextXp,level:levelFromXp(nextXp),sessions:s.profile.sessions+1},history:[{id:completedSessionId,completedAt,xpEarned:earned,rounds:rounds.length},...s.history].slice(0,12),notifications:[notificationEvents.message(t("Sessie voltooid","Session complete"),t("De volledige Experience is afgerond en veilig opgeslagen. +","The full experience has been completed and saved securely. +")+earned+" XP "+t("is toegevoegd.","has been awarded.")),...s.notifications].slice(0,20),session:{...s.session,round:0,status:"completed",startedAt:null,updatedAt:completedAt}}});
   setSeconds(rounds[0].time);
   setAftercareChoice(null);
   setScreen("complete");
  }catch(error){
   setAftercareMessage(t("Sessie kon niet veilig worden afgerond: ","The session could not be finished safely: ")+(error instanceof Error?error.message:t("onbekende fout","unknown error")));
  }finally{
   finishingSession.current=false;
   setFinishing(false);
  }
 };
 const next=()=>{
  if(!consent){setRunning(false);setScreen("home");return}
  if(running||state.session.status!=="paused")return;
  if(roundTasks[round]?.choices?.length&&!selectedTask)return;
  setRunning(false);
  clearTimer(state.profile.id);
  if(round<rounds.length-1){
   const n=round+1;
   const now=new Date().toISOString();
   setState(s=>({...s,session:{...s.session,round:n,status:"paused",updatedAt:now}}));
   setSelectedTask(null);
   setSeconds(rounds[n].time);
   persistTimer(state.profile.id,n,rounds[n].time,false);
  }else{
   setAftercareChoice(null);
   setAftercareNoteStatus("pending");
   setAftercareMessage("");
   setScreen("aftercare");
  }
 };

 const stopActiveWorldRuns = async (ownerId: string) => {
  try {
   const result = await stopRemoteWorldRunsForAccount(ownerId);
   if (result.unpersisted > 0) {
    setSafetySyncMessage(t(
     "STOP is direct lokaal toegepast, maar niet iedere serverstop kon worden bevestigd of veilig lokaal worden vastgelegd. Blijf gestopt en controleer de Experience Engine zodra je verbinding hebt.",
     "STOP was applied locally, but not every server stop could be confirmed or safely saved for retry. Stay stopped and check the Experience Engine when connected."
    ));
   } else if (result.queued > 0) {
    setSafetySyncMessage(t(
     "STOP is direct lokaal toegepast. De serverbevestiging is nog niet binnen; de herhaling is veilig opgeslagen voor het oorspronkelijke account.",
     "STOP was applied locally. Server confirmation is pending; a retry is safely saved for the original account."
    ));
   } else if (result.stopped > 0) {
    setSafetySyncMessage(t(
     "De openstaande Experience Engine-ervaring(en) zijn ook op de server gestopt.",
     "The unfinished Experience Engine experience(s) have also been stopped on the server."
    ));
   }
  } catch {
   setSafetySyncMessage(t(
    "STOP is direct lokaal toegepast. De openstaande Experience Engine-ervaringen konden niet worden gecontroleerd. Blijf gestopt en open de Experience Engine opnieuw zodra je verbinding hebt.",
    "STOP was applied locally. Unfinished Experience Engine experiences could not be checked. Stay stopped and reopen the Experience Engine when connected."
   ));
  }
 };

 const reset=async()=>{
  const now=new Date().toISOString();
  if(state.consent.status==="active"){
   const error=await revokeRemoteConsent(state.session.id,now);
   if(error){setProfileMessage("Consent kon niet veilig worden ingetrokken op de server. De sessie is niet gereset; probeer opnieuw. "+error);return}
  }
  if(syncUserId)void stopActiveWorldRuns(syncUserId);
  clearTimer(state.profile.id);setSeconds(rounds[0].time);setRunning(false);setSelectedTask(null);persistTimer(state.profile.id,0,rounds[0].time,false);
  setState(s=>({...s,consent:{status:"pending",confirmedAt:null,revokedAt:null},session:{...s.session,id:crypto.randomUUID(),round:0,status:"ready",startedAt:null,updatedAt:now}}))
 };
 const revokeConsentRemotely=(sessionId:string,revokedAt:string)=>{setSafetySyncMessage("");void revokeRemoteConsent(sessionId,revokedAt).then(error=>{if(error)setSafetySyncMessage(t("Lokaal gestopt, maar intrekken op de server is niet bevestigd. Blijf gestopt en controleer je verbinding voordat je opnieuw start. ","Stopped locally, but server revocation was not confirmed. Stay stopped and check your connection before starting again. ")+error)}).catch(()=>setSafetySyncMessage(t("Lokaal gestopt, maar intrekken op de server is niet bevestigd. Blijf gestopt en controleer je verbinding voordat je opnieuw start.","Stopped locally, but server revocation was not confirmed. Stay stopped and check your connection before starting again.")))};
 const persistStoppedState=(now:string,notice?:string,stopWorldRuns=true)=>{
  const stoppedState=createEmergencyStoppedState(state,now,notice);
  let localSaveFailed=false;
  try{saveState(stoppedState)}catch{localSaveFailed=true}
  clearTimer(state.profile.id);
  setRunning(false);
  setCheckIn("stop");
  setState(stoppedState);
  revokeConsentRemotely(stoppedState.session.id,now);
  if(stopWorldRuns){if(syncUserId)void stopActiveWorldRuns(syncUserId);else if(state.consent.status==="active")setSafetySyncMessage(t("STOP is lokaal toegepast. Meld je opnieuw aan en open de Experience Engine om openstaande serverervaringen te laten stoppen.","STOP was applied locally. Sign in again and open the Experience Engine to stop unfinished server experiences."));}
  if(localSaveFailed)setSafetySyncMessage(t("STOP is direct toegepast, maar kon niet lokaal worden opgeslagen. Houd de app open en controleer de opslaginstellingen.","STOP was applied immediately, but could not be saved locally. Keep the app open and check storage settings."));
 };
 const stop=(stopWorldRuns=true)=>{setSafetyAnnouncement(getSessionSafetyAnnouncement("stopped",language));void playNotificationSound("safety");const now=new Date().toISOString();persistStoppedState(now,t("De sessie is veilig gestopt. Bevestig consent opnieuw voordat je opnieuw start.","The session has been safely stopped. Confirm consent again before restarting."),stopWorldRuns);setScreen("home")};
 const revokeConsent=()=>{setSafetyAnnouncement(getSessionSafetyAnnouncement("consent-revoked",language));void playNotificationSound("safety");const now=new Date().toISOString();persistStoppedState(now);setSeconds(rounds[round].time);persistTimer(state.profile.id,round,rounds[round].time,false);setScreen("home")};
 const confirmConsent=()=>{if(supabaseConfigured&&!syncUserId){setAuthMessage(t("Log in om consent en sessievoortgang veilig aan je account te koppelen.","Sign in to securely link consent and session progress to your account."));setScreen("admin");return;}setSafetyAnnouncement(getSessionSafetyAnnouncement("consent-confirmed",language));setCheckIn("clear");recordAchievement("consent_confirmed",{profileId:syncUserId});void playNotificationSound("checkin");setState(s=>({...s,notifications:[notificationEvents.checkIn(t("Je toestemming is bevestigd. Je kunt de experience veilig starten.","Your consent is confirmed. You can safely start the experience.")),...s.notifications].slice(0,20),consent:{status:"active",confirmedAt:new Date().toISOString(),revokedAt:null}}));};
 const handleCheckIn=(choice:"clear"|"pause"|"stop")=>{setCheckIn(choice);if(choice!=="stop")void playNotificationSound("checkin");if(choice==="pause"){setSafetyAnnouncement(getSessionSafetyAnnouncement("paused",language));setRunning(false);persistTimer(state.profile.id,round,seconds,false);updateSession({status:"paused"})}if(choice==="stop"){stop()}};
 const handleMoodChoice=(phase:MoodPhase,mood:MoodCode)=>{
  if(phase==="before")setMoodBefore(mood);
  if(phase==="during")setMoodDuring(mood);
  if(phase==="after")setMoodAfter(mood);
  setMoodMessage("");
  try{
   const key="afterhours.moodhistory."+state.profile.id;
   const previous=JSON.parse(localStorage.getItem(key)||"[]");
   const events=Array.isArray(previous)?previous:[];
   localStorage.setItem(key,JSON.stringify([{id:crypto.randomUUID(),session_id:state.session.id,phase,mood,created_at:new Date().toISOString()},...events].slice(0,100)));
  }catch{/* Local mood history is an optional fallback. */}
  if(supabaseConfigured&&syncUserId){
   void recordSessionMoodRemote(state.session.id,phase,mood).then(error=>{
    if(error)setMoodMessage(t("Stemming lokaal bewaard; serveropslag nog niet bevestigd.","Mood saved locally; server storage is not confirmed.")+" "+error);
   }).catch(()=>setMoodMessage(t("Stemming lokaal bewaard; synchronisatie is niet gelukt.","Mood saved locally; synchronisation failed.")));
  }
  if(phase==="during"&&mood==="STOP"){stop();return}
  if(phase==="during"&&(mood==="NEED A PAUSE"||mood==="OVERWHELMED")){
   setMoodMessage(t("Je bent in controle. Neem je tijd.","You are in control. Take your time."));
   handleCheckIn("pause");
  }
 };
 const saveDisplayName=()=>{const name=displayNameDraft.trim().replace(/\s+/g," ");if(name.length<2)return;if(!isBDSMProfileName(name)){setProfileNameMessage(t("Gebruik een BDSM-gerelateerde profielnaam, bijvoorbeeld Mistress, Domme, Sub, Brat of Rigger.","Use a BDSM-related profile name, such as Mistress, Domme, Sub, Brat or Rigger."));return;}setState(s=>({...s,profile:{...s.profile,displayName:name}}));setDisplayNameDraft(name);setProfileNameMessage(t("Profielnaam opgeslagen.","Profile name saved."))};
 const saveUsername=async()=>{
  const username=usernameDraft.trim().toLowerCase().replace(/[^a-z0-9_]/g,"").slice(0,20);
  if(username.length<3){setProfileMessage(t("Username moet minimaal 3 tekens bevatten.","Your username must contain at least 3 characters."));return;}
  setProfileMessage("");
  try{
   if(supabaseConfigured&&syncUserId){
    const message=await updateRemoteUsername(username);
    if(message){setProfileMessage(message);return;}
   }
   setState(s=>({...s,profile:{...s.profile,username}}));
   setUsernameDraft(username);
   setProfileMessage(t("Username opgeslagen.","Username saved."));
  }catch{
   setProfileMessage(t("Username kon niet worden opgeslagen. Controleer je verbinding en probeer het opnieuw.","Your username could not be saved. Check your connection and try again."));
  }
 };
 const setAvatarStyle=(avatarStyle:AvatarStyle)=>setState(s=>({...s,profile:{...s.profile,avatarStyle}}));
 const avatarStyle=state.profile.avatarStyle??"sigil";
 const avatarSymbols:{style:AvatarStyle,label:string,symbol:string}[]=[
  {style:"sigil",label:"Sigil",symbol:"✦"},
  {style:"collar",label:"Collar",symbol:"◉"},
  {style:"key",label:"Key",symbol:"⌁"},
  {style:"crown",label:"Crown",symbol:"♛"}
 ];
 const setSafety=(next:Safety)=>{if(next===state.safety)return;void playNotificationSound("safety");setState(s=>({...s,notifications:[notificationEvents.safety(next==="green"?"Veiligheidsniveau bevestigd als GOED.":"Veiligheidsniveau staat op CHECK. Neem de afspraken opnieuw door."),...s.notifications].slice(0,20),safety:next}));};
 const signInProvider=async(provider:"google"|"apple")=>{setAuthMessage("");setAuthBusy(true);try{await signInWithProvider(provider)}catch(error){setAuthMessage(error instanceof Error?error.message:t("Aanmelden mislukt.","Sign-in failed."))}finally{setAuthBusy(false)}};
 const requestMagicLink=async()=>{setAuthMessage("");setAuthBusy(true);try{await sendMagicLink(authEmail.trim());setAuthMessage(t("Check je e-mail voor je veilige toegang.","Check your email for your secure sign-in link."));}catch(error){setAuthMessage(error instanceof Error?error.message:t("Aanmelden mislukt.","Sign-in failed."))}finally{setAuthBusy(false)}};
 const submitPasswordAuth=async(createAccount:boolean)=>{setAuthMessage("");setAuthBusy(true);try{if(createAccount){await signUpWithPassword(authEmail.trim(),authPassword);setAuthMessage(t("Account aangemaakt. Bevestig je e-mail als Supabase e-mailbevestiging actief is.","Account created. Confirm your email if Supabase email confirmation is enabled."));}else{await signInWithPassword(authEmail.trim(),authPassword);}}catch(error){setAuthMessage(error instanceof Error?error.message:t("Aanmelden mislukt.","Sign-in failed."))}finally{setAuthBusy(false)}};
 const handleSignOut=async()=>{setAuthMessage("");try{await signOut()}catch(error){setAuthMessage(error instanceof Error?error.message:t("Uitloggen mislukt.","Sign-out failed."))}};
 const requestPasswordReset=async()=>{setAuthMessage("");setAuthBusy(true);try{await resetPassword(authEmail.trim());setAuthMessage(t("Als dit e-mailadres bekend is, ontvang je een link om je wachtwoord opnieuw in te stellen.","If this email address is registered, you will receive a link to reset your password."));}catch(error){setAuthMessage(error instanceof Error?error.message:"Resetten mislukt.")}finally{setAuthBusy(false)}};
 const saveRecoveredPassword=async()=>{setAuthMessage("");setAuthBusy(true);try{await updatePassword(authPassword);setAuthMessage(t("Je wachtwoord is bijgewerkt.","Your password has been updated."));setAuthPassword("");setPasswordRecovery(false);}catch(error){setAuthMessage(error instanceof Error?error.message:"Wachtwoord bijwerken mislukt.")}finally{setAuthBusy(false)}};

 // Emergency safety access must render before maintenance, auth hydration and the cold-open.
 // STOP is handled locally first; any remote synchronization remains asynchronous.
 if(screen==="safety")return <React.Suspense fallback={<main className="safety-screen ah-editorial-screen"><p role="status">{t("Veiligheidsplan laden…","Loading safety plan…")}</p>{shouldShowSafetyPlanEmergencyStop(state.session.status,state.consent.status==="active")&&<div className="safety-emergency-controls" aria-label={t("Directe sessiebediening","Immediate session controls")}><button type="button" className="safety-stop-action" onClick={()=>handleCheckIn("stop")}>{t("STOP NU","STOP NOW")}</button></div>}</main>}><main className="safety-screen ah-editorial-screen">{safetySyncMessage&&<p className="safety-plan-message" role="status">{safetySyncMessage}</p>}<SafetyPlan key={state.profile.id} profileId={state.profile.id} language={language} sessionStatus={state.session.status} consentActive={state.consent.status==="active"} onPause={()=>handleCheckIn("pause")} onResume={startRound} onStopNow={()=>handleCheckIn("stop")}/><button className="back" onClick={()=>setScreen("home")}>← {t("Terug","Back")}</button></main></React.Suspense>;
 if(maintenanceStatus.active)return <UnderConstruction
  config={maintenanceConfig}
  language={language}
  sessionStatus={state.session.status}
  consentActive={state.consent.status==="active"}
  onPause={()=>handleCheckIn("pause")}
  onStopNow={()=>handleCheckIn("stop")}
  onOpenSafety={()=>setScreen("safety")}
 />;
 if(screen==="legal")return <React.Suspense fallback={<div className="gate"><div className="gate-card"><p>{t("Scherm laden…","Loading screen…")}</p></div></div>}><LegalCenter language={language} onBack={()=>setScreen("home")}/></React.Suspense>;
 if(!authReady)return <div className="gate"><div className="gate-card">
  <img className="gate-logo" src={`${import.meta.env.BASE_URL}after-hours-brand-logo-transparent.svg`} alt="AFTER HOURS" />
  <h1>{t("Sessie herstellen…","Restoring session…")}</h1>
  <p>{t("Beveiligde toegang wordt gecontroleerd.","Checking secure access.")}</p>
  {shouldShowColdOpenEmergencyStop(state.session.status,state.consent.status==="active")&&<button type="button" className="safety-stop-action" aria-label={t("STOP: sessie onmiddellijk stoppen","STOP: stop session immediately")} onClick={()=>handleCheckIn("stop")}>{t("STOP NU","STOP NOW")}</button>}
  <button type="button" className="gate-safety-link" onClick={()=>setScreen("safety")}>{t("Open veiligheidsplan","Open safety plan")}</button>
  <div className="ah-sr-only" role="alert" aria-live="assertive" aria-atomic="true">{safetyAnnouncement.priority==="assertive"?safetyAnnouncement.message:""}</div>
  {safetySyncMessage&&<p role="alert">{safetySyncMessage}</p>}
 </div></div>;
 if(showColdIntro)return <ColdOpenIntro language={language} ageConfirmed={state.ageConfirmed} sessionStatus={state.session.status} consentActive={state.consent.status==="active"} onEnter={()=>{if(!state.ageConfirmed)setState(s=>({...s,ageConfirmed:true,ageConfirmedFor:syncUserId??"local"}));setShowColdIntro(false)}} onPause={()=>{setShowColdIntro(false);handleCheckIn("pause")}} onOpenSafety={()=>{setShowColdIntro(false);setScreen("safety")}} onStopNow={()=>{setShowColdIntro(false);handleCheckIn("stop")}} />;
 if(!state.ageConfirmed)return <div className="gate"><img className="gate-logo" src={`${import.meta.env.BASE_URL}after-hours-brand-logo-transparent.svg`} alt="AFTER HOURS" /><span className="eyebrow">PRIVATE EXPERIENCE · 18+</span><h1>AFTER<br/><i>HOURS</i></h1><p>{t("Een premium interactieve ervaring voor volwassenen. Bewust. Afgesproken. Veilig.","A premium interactive experience for adults. Mindful. Agreed. Safe.")}</p>{shouldShowColdOpenEmergencyStop(state.session.status,state.consent.status==="active")&&<button type="button" className="safety-stop-action" aria-label={t("STOP: toestemming onmiddellijk intrekken en sessie stoppen","STOP: immediately revoke consent and stop the session")} onClick={()=>handleCheckIn("stop")}>{t("STOP NU","STOP NOW")}</button>}<button onClick={()=>setState(s=>({...s,ageConfirmed:true,ageConfirmedFor:syncUserId??"local"}))}>{t("Ik ben 18+","I am 18+")} <ChevronRight/></button><small>{t("Dit is een zelfverklaring, geen officiële leeftijdsverificatie. Consent wordt afzonderlijk gevraagd.","This is a self-declaration, not formal age verification. Consent is requested separately.")}</small><div className="gate-legal-links"><button type="button" onClick={()=>setScreen("legal")}>{t("Juridische informatie / Privacy","Legal information / Privacy")}</button></div></div>;


 return <div className={`app ${privacyMode?"privacy-mode":""}`}>
 {appUpdateReady&&<aside className="app-update-notice" role="status"><span>{t("Een nieuwe versie van AFTER HOURS staat klaar.","A new version of AFTER HOURS is ready.")}</span><button type="button" onClick={applyAppUpdate}>{t("Nu vernieuwen","Refresh now")}</button><button type="button" aria-label={t("Melding sluiten","Dismiss update notice")} onClick={()=>setAppUpdateReady(false)}>×</button></aside>}
 {maintenanceStatus.warning&&<aside className="maintenance-warning" role="status" aria-live="polite"><div><strong>{t("Gepland onderhoud komt eraan","Scheduled maintenance is coming up")}</strong><span>{language==="nl"?maintenanceStatus.messageNL:maintenanceStatus.messageEN}</span><small>{t("Start: ","Starts: ")}{maintenanceStatus.startsAtMs===null?"":formatMaintenanceDate(maintenanceStatus.startsAtMs,language)}{maintenanceStatus.endsAtMs!==null?" · "+t("verwacht einde: ","expected finish: ")+formatMaintenanceDate(maintenanceStatus.endsAtMs,language):""}</small></div></aside>}
 <header><button className="wordmark brand-nav" onClick={()=>setScreen("home")} aria-label="AFTER HOURS home"><img src={`${import.meta.env.BASE_URL}after-hours-wordmark-transparent.svg`} alt="AFTER HOURS" /></button><div className="header-tools"><button type="button" className="safety-shortcut" aria-label={t("Veiligheidsplan openen","Open safety plan")} title={t("Veiligheidsplan","Safety plan")} onClick={()=>setScreen("safety")}><Shield size={17}/></button><button type="button" className="privacy-shortcut" aria-label={privacyMode?t("Privémodus uitschakelen","Turn privacy mode off"):t("Privémodus inschakelen","Turn privacy mode on")} title={privacyMode?t("Privémodus uitschakelen","Turn privacy mode off"):t("Privémodus","Privacy mode")} aria-pressed={privacyMode} onClick={()=>setPrivacyMode(value=>!value)}><EyeOff size={16}/></button><button type="button" className="settings-shortcut" aria-label={t("Instellingen openen","Open settings")} title={t("Instellingen","Settings")} onClick={()=>setScreen("settings")}><Settings size={16}/></button><div className="language-toggle" role="group" aria-label={t("Kies de taal","Choose language")}><button type="button" className={language==="nl"?"language-active":""} aria-pressed={language==="nl"} aria-label="Nederlands" onClick={()=>setLanguage("nl")}><span className="language-label-full">Nederlands</span><span className="language-label-short">NL</span></button><span className="language-divider" aria-hidden="true">|</span><button type="button" className={language==="en"?"language-active":""} aria-pressed={language==="en"} aria-label="English" onClick={()=>setLanguage("en")}><span className="language-label-full">English</span><span className="language-label-short">EN</span></button></div><div className="status"><span></span> {t("privé sessie","private session")}</div></div></header>

 {screen==="home"&&<main className="ah-home-screen ah-reference-home">
  <div className={`notification-bar ${notificationsOpen?"is-open":""}`} onClick={event=>{if(isNotificationBackdropClick(event.target,event.currentTarget))setNotificationsOpen(false)}}>
   <button className="notification-button" aria-label={unreadNotifications?unreadNotifications+" "+t("ongelezen meldingen","unread notifications"):t("Meldingen","Notifications")} aria-expanded={notificationsOpen} aria-controls="after-hours-notifications" onClick={()=>setNotificationsOpen(open=>!open)}>
    <Bell size={16}/>{unreadNotifications>0&&<span>{unreadNotifications>9?"9+":unreadNotifications}</span>}
   </button>
   {notificationsOpen&&<div id="after-hours-notifications" className="notification-panel" role="dialog" aria-label={t("Meldingen","Notifications")} onClick={event=>event.stopPropagation()}>
    <div className="notification-head"><strong>{t("MELDINGEN","NOTIFICATIONS")}</strong><div className="notification-head-actions"><button type="button" className="notification-close" aria-label={t("Meldingen sluiten","Close notifications")} onClick={()=>setNotificationsOpen(false)}>×</button><button type="button" onClick={()=>void testNotificationSound()}>{t("Test eigen geluid","Test signature sound")}</button><button onClick={markAllNotificationsRead} disabled={!unreadNotifications}>{t("Alles gelezen","Mark all read")}</button></div><small className="notification-sound-note">{t("Het AFTER HOURS-geluid werkt wanneer de app actief is. iOS bepaalt het geluid van systeem- en pushmeldingen.","The AFTER HOURS sound plays while the app is active. iOS controls system and push notification sounds.")}</small>{soundTestFeedback&&<small className="notification-sound-feedback" role="status" aria-live="polite">{soundTestFeedback}</small>}</div>
    {state.notifications.length?state.notifications.slice(0,8).map(item=><button key={item.id} className={"notification-item "+(item.read?"":"unread")} onClick={()=>markNotificationRead(item.id)}><b>{item.title}</b><span>{item.body}</span></button>):<small>{t("Geen nieuwe meldingen.","No new notifications.")}</small>}
   </div>}
  </div>
  <section className="hero home-hero">
   <img className="home-wordmark" src={`${import.meta.env.BASE_URL}after-hours-wordmark-transparent.svg`} alt="AFTER HOURS"/>
   <span className="eyebrow">{t("WELCOME BACK","WELCOME BACK")}</span>
   <h2>{state.profile.displayName||"Mistress"}</h2>
   <p className="home-intro">{t("Vervolg je reis, ontdek nieuwe ervaringen en verleg je grenzen.","Continue your journey, explore new experiences and push boundaries.")}</p>
   <div className="home-level" aria-label={t("Voortgang: niveau "+currentLevel+", rang "+rankFromXp(xp)+", "+xp+" XP en "+state.profile.sessions+" sessies","Progress: level "+currentLevel+", rank "+rankFromXp(xp)+", "+xp+" XP and "+state.profile.sessions+" sessions")}>
    <span>{String(currentLevel).padStart(2,"0")}</span>
    <div className="home-level-copy">
     <strong>{rankFromXp(xp)}</strong>
     <small>{xp} XP · {state.profile.sessions} {t("sessies","sessions")}</small>
     <div className="home-xp" role="progressbar" aria-label={t("Voortgang naar volgend niveau","Progress to next level")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={levelProgress}><i style={{width:levelProgress+"%"}}/></div>
    </div>
   </div>
   <button className="home-start gold" onClick={()=>setScreen(consent?"gameSelect":"consent")}><Play size={15}/>{t("START EXPERIENCE","START EXPERIENCE")} <ChevronRight size={16}/></button>
  </section>
  <section className="grid home-shortcuts" aria-label={t("Snel naar","Quick access")}>
   <button className="tile" onClick={()=>setScreen("gameSelect")}><Gamepad2/><span>{t("Games","Games")}</span><ChevronRight className="shortcut-arrow"/></button>
   <button className="tile" onClick={()=>{setInsightsInitialTab("tarot");setScreen("insights")}}><Sparkles/><span>Tarot</span><ChevronRight className="shortcut-arrow"/></button>
   <button className="tile" onClick={()=>setScreen("radio")}><Headphones/><span>Radio</span><ChevronRight className="shortcut-arrow"/></button><button className="tile" onClick={()=>setScreen("profile")}><User/><span>{t("Profiel","Profile")}</span><ChevronRight className="shortcut-arrow"/></button>
  </section>
  <details className="home-more">
   <summary>{t("Meer ontdekken","Explore more")}</summary>
   <div className="home-more-grid">
    <button onClick={()=>{setInsightsInitialTab("astro");setScreen("insights")}}>{t("Horoscoop","Horoscope")}</button>
    <button onClick={()=>setScreen("prompts")}>{t("Het Deck","The Deck")}</button>
    <button onClick={()=>setScreen("missions")}>{t("Missies","Missions")}</button>
    <button onClick={()=>setScreen("daily")}>{t("Dagelijks ritueel","Daily ritual")}</button>
    <button onClick={()=>setScreen("cinematic")}>{t("The Midnight Experience","The Midnight Experience")}</button>
    <button onClick={()=>setScreen("profile")}>{t("Kink persoonlijkheidstest","Kink personality test")}</button>
     <button onClick={()=>setScreen("journal")}>{t("Aftercare Journal","Aftercare Journal")}</button>
    <button onClick={()=>setScreen("store")}>{t("Collecties & prijzen","Collections & pricing")}</button>
    <button onClick={()=>setScreen("social")}>{t("Social studio","Social studio")}</button>
    <button onClick={()=>setScreen("lovense")}>Lovense Connect</button>
    <button onClick={()=>setScreen("settings")}>{t("Instellingen","Settings")}</button>
    <button onClick={()=>setScreen("legal")}>{t("Juridische info","Legal information")}</button>
    <button onClick={shareWhatsAppInvite}>{t("Deel via WhatsApp","Invite via WhatsApp")}</button>
    {isBusinessAdmin&&<button onClick={()=>setScreen("controlroom")}>{t("Beheerpaneel","Admin dashboard")}</button>}
   </div>
  </details>
  {!consent&&<section id="consent" className="consent-panel"><Shield/><div><strong>{t("Consent is vereist","Consent is required")}</strong><span>{t("Bevestig je vrijwillige toestemming voordat je een ervaring start.","Confirm your voluntary consent before starting an experience.")}</span></div><button onClick={()=>setScreen("consent")}>{t("Bevestigen","Confirm")}</button></section>}
  {(consent&&(state.session.status==="active"||state.session.status==="paused"))&&<section className="resume-panel"><Activity/><div><strong>{state.session.status==="active"?t("Sessie hervatbaar","Session ready to resume"):t("Sessie gepauzeerd","Session paused")}</strong><span>{state.session.status==="active"?t("De timer loopt verder vanaf de opgeslagen positie.","The timer resumes from its saved position."):t("Je kunt doorgaan vanaf de opgeslagen positie.","You can continue from the saved position.")}</span></div><button onClick={()=>setScreen("game")}>{state.session.status==="active"?t("Ga verder","Continue"):t("Hervatten","Resume")} <ChevronRight/></button></section>}
  <MoodCheckIn phase="before" language={language} selected={moodBefore} onSelect={mood=>handleMoodChoice("before",mood)}/>
  {authReady&&(!supabaseConfigured||!syncUserId)&&<section className="consent-panel home-auth-panel" role="status"><Lock/><div><strong>{supabaseConfigured?t("Niet ingelogd","Not signed in"):t("Lokale demo-modus","Local demo mode")}</strong><span>{supabaseConfigured?t("Log in om je voortgang en XP aan je account te koppelen.","Sign in to link progress and XP to your account."):t("Voortgang blijft lokaal op dit apparaat; sessies worden niet server-side opgeslagen.","Progress stays on this device; sessions are not saved server-side.")}</span></div>{supabaseConfigured&&!syncUserId&&<button onClick={()=>setScreen("admin")}>{t("Inloggen","Sign in")}</button>}</section>}
  {safetySyncMessage&&<section className="safety-sync-alert" role="alert"><Shield/><span>{safetySyncMessage}</span><button onClick={()=>setSafetySyncMessage("")}>{t("Begrepen","Dismiss")}</button></section>}
 </main>}

 {screen==="consent"&&<ConsentScreen language={language} onBack={()=>setScreen("home")} onConfirm={()=>{confirmConsent();if(!(supabaseConfigured&&!syncUserId))setScreen("gameSelect");}}/>}\n\n {screen==="gameSelect"&&<main className="game-select-screen ah-editorial-screen"><section className="game-select-head"><span className="eyebrow">AFTER HOURS · EXPERIENCE COLLECTION</span><h2>{t("Kies jouw ervaring","Choose your experience")}</h2><p>{t("Vijf manieren om jouw avond vorm te geven. Kies wat vandaag goed voelt.","Five ways to shape your evening. Choose what feels right today.")}</p></section><div className="game-select-grid"><button className="experience-choice featured" onClick={()=>setScreen(consent?"game":"consent")}><span className="choice-symbol">⌛</span><span className="eyebrow">SIGNATURE EXPERIENCE</span><strong>THE 60-MINUTE GAME</strong><small>{t("Een complete ervaring in drie rondes, met check-ins en aftercare.","A complete three-round experience with check-ins and aftercare.")}</small><span className="choice-action">{t("Start ervaring","Start experience")} <ChevronRight/></span></button><button className="experience-choice" onClick={()=>{setInsightsInitialTab("tarot");setScreen("insights")}}><span className="choice-symbol">✧</span><span className="eyebrow">DAILY INSIGHT</span><strong>KINKY TAROT</strong><small>{t("Trek een kaart en ontdek een reflectie voor vandaag.","Draw a card and discover a reflection for today.")}</small><span className="choice-action">{t("Open tarot","Open tarot")} <ChevronRight/></span></button><button className="experience-choice" onClick={()=>{setInsightsInitialTab("astro");setScreen("insights")}}><span className="choice-symbol">♓</span><span className="eyebrow">COSMIC PLAY</span><strong>{t("KINKY HOROSCOOP","KINKY ASTROLOGY")}</strong><small>{t("Ontdek de astrologische invalshoek van jouw dag.","Explore the astrological angle of your day.")}</small><span className="choice-action">{t("Ontdek meer","Explore")} <ChevronRight/></span></button><button className="experience-choice" onClick={()=>{setInsightsInitialTab("oracle");setScreen("insights")}}><span className="choice-symbol">◇</span><span className="eyebrow">INNER COMPASS</span><strong>AFTER HOURS ORACLE</strong><small>{t("Ontvang een reflectie en een vraag om samen bij stil te staan.","Receive a reflection and a question to explore together.")}</small><span className="choice-action">{t("Open het orakel","Open the oracle")} <ChevronRight/></span></button><button className="experience-choice couple-choice" onClick={()=>setScreen("couples")}><span className="choice-symbol">Ⅱ</span><span className="eyebrow">DUO EXPERIENCE</span><strong>{t("SAMEN SPELEN","PLAY TOGETHER")}</strong><small>{t("Speel samen op één apparaat of verbind twee apparaten op afstand via een privékamer.","Play on one device or connect two devices remotely through a private room.")}</small><span className="choice-action">{t("Open koppelspel","Open couple play")} <ChevronRight/></span></button></div><button className="back" onClick={()=>setScreen("home")}>← {t("Terug naar home","Back home")}</button></main>}

 {screen==="couples"&&<React.Suspense fallback={<main className="feature-loading" role="status"><p>{t("Koppelspel wordt geladen…","Loading couple play…")}</p></main>}><CouplesPlay language={language} onBack={()=>setScreen("gameSelect")}/></React.Suspense>}

 {screen==="complete"&&<main className="completion-screen ah-editorial-screen"><section className="completion-card"><div className="completion-seal"><CheckCircle2/></div><span className="eyebrow">AFTER HOURS · EXPERIENCE COMPLETE</span><h2>{t("Ervaring voltooid","Experience complete")}</h2><p>{t("Je hebt de tijd genomen om bewust af te stemmen, te ervaren en af te ronden.","You took the time to check in, experience, and close with intention.")}</p><div className="completion-xp"><span>✧</span><div><strong>+{completionSummary?.earned??0} XP</strong><small>LEVEL {completionSummary?.level??state.profile.level}</small></div></div><div className="completion-stats"><div><strong>{completionSummary?.rounds??rounds.length}/{completionSummary?.rounds??rounds.length}</strong><small>{t("RONDES","ROUNDS")}</small></div><div><strong>100%</strong><small>{t("VOLTOOID","COMPLETE")}</small></div><div><strong>✓</strong><small>{t("AFTERCARE","AFTERCARE")}</small></div></div>{completionSummary&&<SessionSummary summary={completionSummary} language={language}/>}<button className="completion-primary" onClick={()=>setScreen("home")}>{t("Terug naar home","Back to home")}</button><button className="completion-secondary" onClick={()=>setScreen("gameSelect")}>{t("Nieuwe ervaring","New experience")}</button></section></main>}

 {screen==="game"&&<main className="experience-shell ah-session-screen">{!consent?<section className="round"><span className="eyebrow">TOEGANG VEREIST</span><h2>{t("Consent eerst.","Consent first.")}</h2><p>{t("Bevestig je vrijwillige toestemming voordat je de experience opent.","Confirm your voluntary consent before opening the experience.")}</p><button className="gold" onClick={()=>setScreen("home")}>{t("Naar consent","Go to consent")} <ChevronRight/></button></section>:<><div className="game-top"><button onClick={()=>stop()} aria-label={t("Sessie verlaten","Leave session")}><LogOut/></button><span className={`session-state ${running?"live":"paused"}`}>{running?t("SESSIE LOOPT","SESSION LIVE"):state.session.status==="paused"?t("SESSIE GEPAUZEERD","SESSION PAUSED"):t("KLAAR OM TE STARTEN","READY TO START")}</span><span>ROUND {String(round+1).padStart(2,"0")} / {String(rounds.length).padStart(2,"0")}</span></div><div className="round-steps">{rounds.map((item,index)=><span key={item.title} className={index===round?"current":index<round?"done":""}>{String(index+1).padStart(2,"0")} · {item.title}</span>)}</div><div className="progress"><span style={{width:progress+"%"}}/></div><section className="round"><span className="eyebrow">AFTER HOURS</span><h2>{rounds[round].title}</h2><p>{rounds[round].text}</p><div className="task-card"><span className="eyebrow">{localizedRoundTasks[round]?.label}</span><strong>{localizedRoundTasks[round]?.question}</strong><div>{localizedRoundTasks[round]?.choices.map(choice=><button key={choice} className={selectedTask===choice?"selected":""} aria-pressed={selectedTask===choice} onClick={()=>setSelectedTask(choice)}>{choice}</button>)}</div><button type="button" className="pass-task" aria-pressed={isTaskPassed(selectedTask)} onClick={()=>{setSelectedTask(PASS_TASK_SELECTION);setSafetyAnnouncement(getSessionSafetyAnnouncement("task-passed",language));}}>{t("PASS · Deze vraag overslaan","PASS · Skip this question")}</button><small>{getTaskChoiceFeedback(selectedTask,language)}</small></div><div className="timer"><Timer/><strong>{clock}</strong><small>{t("TIJD OVER","TIME LEFT")}</small></div><div className="actions"><button className="gold" onClick={()=>running?pauseRound():startRound()}>{running?<Pause/>:<Play/>}{running?t("Pauzeren","Pause"):t("Start ronde","Start round")}</button><button onClick={reset}><RotateCcw/> {t("Reset","Reset")}</button><button className="stop" onClick={()=>stop()}><Square/> {t("Stop sessie","Stop session")}</button></div><div className="consent"><CheckCircle2/><div><strong>{t("Consent bevestigd","Consent confirmed")}</strong><span>{t("Je kunt op elk moment stoppen.","You can stop at any time.")}</span></div></div><MoodCheckIn phase="during" language={language} selected={moodDuring} onSelect={mood=>handleMoodChoice("during",mood)}/>{moodMessage&&<p className="mood-save-message" role="status">{moodMessage}</p>}</section><button className="next" onClick={next}>{round===rounds.length-1?t("Afronden","Finish"):t("Volgende ronde","Next round")} <ChevronRight/></button></>}</main>}

 {screen==="aftercare"&&<main className="aftercare-screen ah-editorial-screen"><section className="aftercare-card"><span className="eyebrow">AFTER HOURS · AFTERCARE</span><h2>{t("Rustig landen","Land softly.")}</h2><p>{t("De Experience is voorbij. Kies wat nu het beste past. Niets hoeft meteen.","The Experience is over. Choose what feels right now. Nothing has to happen immediately.")}</p><MoodCheckIn phase="after" language={language} selected={moodAfter} onSelect={mood=>handleMoodChoice("after",mood)}/>{moodMessage&&<p className="mood-save-message" role="status">{moodMessage}</p>}{aftercareMessage&&<p className="aftercare-status" role="alert">{aftercareMessage}</p>}<div className="aftercare-options">
 <button aria-pressed={aftercareChoice==="hydrate"} className={aftercareChoice==="hydrate"?"selected":""} onClick={()=>setAftercareChoice("hydrate")}><Droplet/><strong>{t("Hydratatie","Hydration")}</strong><span>{t("Neem rustig wat water.","Have some water.")}</span></button>
 <button aria-pressed={aftercareChoice==="relax"} className={aftercareChoice==="relax"?"selected":""} onClick={()=>setAftercareChoice("relax")}><Flower2/><strong>{t("Ontspanning","Relaxation")}</strong><span>{t("Laat je ademhaling zakken.","Slow your breathing.")}</span></button>
 <button aria-pressed={aftercareChoice==="ground"} className={aftercareChoice==="ground"?"selected":""} onClick={()=>setAftercareChoice("ground")}><Leaf/><strong>{t("Grounding","Grounding")}</strong><span>{t("Kom rustig terug in het moment.","Reconnect with the present.")}</span></button>
 <button aria-pressed={aftercareChoice==="music"} className={aftercareChoice==="music"?"selected":""} onClick={()=>setAftercareChoice("music")}><Headphones/><strong>{t("Muziek","Music")}</strong><span>{t("Kies rustige muziek.","Choose calming music.")}</span></button>
 <button aria-pressed={aftercareChoice==="talk"} className={aftercareChoice==="talk"?"selected":""} onClick={()=>setAftercareChoice("talk")}><MessageCircle/><strong>{t("Napraten","Talk")}</strong><span>{t("Deel wat je wilt delen.","Share what you wish.")}</span></button>
 <button type="button" aria-pressed={aftercareChoice==="meditation"} className={aftercareChoice==="meditation"?"selected":""} onClick={()=>setAftercareChoice("meditation")}><Timer/><strong>{t("Meditatie · 30 minuten","Meditation · 30 minutes")}</strong><span>{t("Een optionele, rustige begeleide oefening.","An optional, gentle guided practice.")}</span></button><button aria-pressed={aftercareChoice==="notes"} className={aftercareChoice==="notes"?"selected":""} onClick={()=>setAftercareChoice("notes")}><NotebookPen/><strong>{t("Notities","Notes")}</strong><span>{t("Leg een gedachte vast.","Capture a thought.")}</span></button>
</div>{aftercareChoice==="meditation"&&<AftercareMeditation language={language}/>}<AftercareNote key={JSON.stringify([state.profile.id, state.session.id])} ownerId={state.profile.id} sessionId={state.session.id} language={language} onStatusChange={setAftercareNoteStatus}/><div className="aftercare-note"><Shield/><span>{t("Aftercare is geen verplichting om iets te delen. Een pauze, grens of stop blijft altijd geldig.","Aftercare never obliges you to share. A pause, boundary, or stop is always valid.")}</span></div><button className="gold aftercare-complete" onClick={()=>void finishSession()} disabled={!aftercareChoice||aftercareNoteStatus==="pending"||finishing}>{finishing?t("Veilig afronden…","Finishing safely…"):t("Sessie veilig afronden","Finish session safely")}</button><button className="back" onClick={()=>setScreen("home")}>← {t("Terug","Back")}</button></section></main>}

 <React.Suspense fallback={<main className="feature-loading" role="status"><p>{t("Scherm wordt geladen…","Loading screen…")}</p></main>}>
 {screen==="journal"&&<AftercareJournal ownerId={state.profile.id} language={language} onClose={()=>setScreen("home")}/>}
  {screen==="capture"&&<main className="aftercare-screen"><section className="aftercare-card"><span className="eyebrow">AFTER HOURS · ASSIGNMENT CAPTURE</span><h2>{t("Opdracht vastleggen","Capture this assignment")}</h2>{captureAssignment&&<div className="assignment-captions"><strong>{captureAssignment.title}</strong><p>{captureAssignment.task}</p></div>}<p>{t("De opname is optioneel. Vraag opnieuw expliciete toestemming aan iedereen die herkenbaar in beeld of geluid komt. Je ziet eerst een voorbeeld; opslaan gebeurt pas na jouw keuze.","Recording is optional. Renew explicit consent from everyone identifiable in image or audio. You will see a preview first; saving happens only if you choose it.")}</p><MediaVault key={`${syncUserId ?? "local"}:${state.session.id}`} sessionId={state.session.id} language={language} assignmentTitle={captureAssignment?.title} assignmentTask={captureAssignment?.task}/><button className="back" onClick={()=>setScreen("prompts")}>← {t("Terug naar opdracht","Back to assignment")}</button></section></main>}
 {screen==="prompts"&&<PromptLibrary playerId={state.profile.id} remoteProfileId={syncUserId} language={language} experienceStartBlockedReason={experienceStartBlockedReason} onRequestConsent={()=>{if(!consent)setScreen("consent");else if(!syncUserId)setScreen("admin");else window.location.reload();}} onBack={()=>setScreen("home")} onComplete={(chapterId)=>{recordAchievement("prompt_complete",{profileId:syncUserId});if(chapterId)recordAchievement("story_chapter_complete",{profileId:syncUserId,chapterId});}} onSafetyAction={(action)=>{if(action==="stop"){handleCheckIn("stop");return true;}if(action==="pause"){if(state.session.status==="active")handleCheckIn("pause");return true;}if(state.session.status==="paused"){const allowed=canStartSessionWithVerifiedState(supabaseConfigured,Boolean(syncUserId),remoteStateVerified)&&consent;startRound();return allowed;}return true;}} onCaptureAssignment={(assignment)=>{setCaptureAssignment(assignment);setScreen("capture")}}/>}
 {screen==="missions"&&<Missions key={`${syncUserId??"local"}:${state.profile.id}`} language={language} onBack={()=>setScreen("home")} onExplore={(destination)=>setScreen((destination==="aftercare"?"aftercare":destination==="safety"?"safety":destination==="insights"?"insights":destination==="prompts"?"prompts":"home"))}/> }
 {screen==="cinematic"&&<CinematicWorld language={language} remoteProfileId={syncUserId} consentActive={consent} canStartExperience={!experienceStartBlockedReason} reflectionStyles={activeKinkTestResult?.leadingStyles ?? []} onBack={()=>setScreen("home")} onRequestConsent={()=>{if(!consent)setScreen("consent");else if(!syncUserId)setScreen("admin");else window.location.reload();}} onSafetyPause={()=>{if(state.session.status==="active")handleCheckIn("pause")}} onSafetyResume={()=>{if(state.session.status==="paused")startRound()}} onSafetyStop={(message)=>{if(message)setProfileMessage(message);if(state.session.status==="active"||state.session.status==="paused")stop(false);setScreen("home")}} onOpenGameLibrary={()=>setScreen("prompts")} onOpenAftercare={()=>setScreen("aftercare")} onOpenSafetyPlan={()=>setScreen("safety")}/>}
 {screen==="daily"&&<DailyAfterHours profileId={state.profile.id} language={language} onBack={()=>setScreen("home")} onOpenMissions={()=>setScreen("missions")} onOpenInsights={()=>setScreen("insights")}/>}
 {screen==="social"&&<SocialStudio language={language} onBack={()=>setScreen("home")}/>}
 {screen==="lovense"&&<LovenseControl language={language} isAuthenticated={Boolean(supabaseConfigured&&syncUserId)} onBack={()=>setScreen("home")}/>}

 {screen==="insights"&&<Insights language={language} profileId={syncUserId} initialTab={insightsInitialTab} onBack={()=>setScreen("home")}/>}

 {screen==="radio"&&<RadioRoom language={language} onBack={()=>setScreen("home")}/>}

 

 {screen==="store"&&<Monetization language={language} onBack={()=>setScreen("home")} onStartFree={()=>setScreen("home")}/> }

 {screen==="onboarding"&&<Onboarding language={language} onComplete={()=>setScreen("home")}/> }

 {screen==="controlroom"&&<AdminDashboard language={language} onBack={()=>setScreen("profile")}/>}
 {screen==="settings"&&<SettingsScreen language={language} onLanguageChange={setLanguage} privacyMode={privacyMode} onPrivacyModeChange={setPrivacyMode} userEmail={userEmail} onSignOut={handleSignOut} onOpenAccount={()=>setScreen("admin")} onOpenSafety={()=>setScreen("safety")} onOpenLegal={()=>setScreen("legal")} onOpenOnboarding={()=>setScreen("onboarding")} onBack={()=>setScreen("home")}/>}
 {screen==="profile"&&<main className="ah-profile-screen"><section className="profile"><div className={`avatar identity-avatar avatar-${avatarStyle}`}><img className="profile-portrait" src={`${import.meta.env.BASE_URL}visuals/reference-profile.svg`} alt="" loading="lazy" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src=`${import.meta.env.BASE_URL}visuals/reference-profile.svg`}}/><span>{rankFromXp(xp)}</span></div><span className="eyebrow">{t("JOUW PROFIEL · AFTER HOURS IDENTITEIT","YOUR PROFILE · AFTER HOURS IDENTITY")}</span><h2>{state.profile.displayName}</h2><p>@{state.profile.username} · {t("Niveau","Level")} {state.profile.level} · {xp} XP</p><CharacterStudio profileId={state.profile.id} language={language} xp={xp}/><KinkPersonalityTest key={kinkTestSessionKey} language={language} initialResult={activeKinkTestResult} onResultChange={handleKinkTestResultChange}/><MoodHistory key={syncUserId ?? "local"} profileId={state.profile.id} accountId={syncUserId} language={language}/>
   <div className="avatar-picker" aria-label={t("Kies je AFTER HOURS identity","Choose your AFTER HOURS identity")}><span className="eyebrow">{t("IDENTITEITSSIGIL","IDENTITY SIGIL")}</span><div className="avatar-options">{avatarSymbols.map(item=><button key={item.style} className={avatarStyle===item.style?"selected":""} onClick={()=>setAvatarStyle(item.style)} aria-pressed={avatarStyle===item.style}><span>{item.symbol}</span><small>{item.label}</small></button>)}</div></div><MediaVault key={`${syncUserId ?? "local"}:${state.session.id}`} sessionId={state.session.id} language={language}/><div className="name-editor"><label htmlFor="display-name">{t("AFTER HOURS-NAAM","AFTER HOURS NAME")}</label><div><input id="display-name" value={displayNameDraft} onChange={e=>{setDisplayNameDraft(e.target.value);setProfileNameMessage("")}} maxLength={24} autoComplete="nickname" aria-describedby="display-name-help" aria-invalid={Boolean(profileNameMessage)&&!isBDSMProfileName(displayNameDraft)}/><button onClick={saveDisplayName} disabled={displayNameDraft.trim().length<2}>{t("Opslaan","Save")}</button></div><small id="display-name-help" className="profile-message" role="status">{profileNameMessage||t("Kies een naam met een BDSM-identiteit, los van roltoewijzing en toestemming.","Choose a name with a BDSM identity, separate from role assignment and consent.")}</small></div><div className="name-editor"><label htmlFor="after-hours-username">{t("AFTER HOURS-USERNAME","AFTER HOURS USERNAME")}</label><div><span className="username-prefix">@</span><input id="after-hours-username" value={usernameDraft} onChange={e=>setUsernameDraft(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,"").slice(0,20))} maxLength={20} autoComplete="username" aria-describedby="username-help"/><button onClick={saveUsername} disabled={usernameDraft.trim().length<3}>{t("Opslaan","Save")}</button><span id="username-help" className="username-help">{t("uniek","unique")}</span></div>{profileMessage&&<small className="profile-message" role="status">{profileMessage}</small>}</div><span className="profile-rank">{rankFromXp(xp)}</span><div className="xp"><span style={{width:levelProgress+"%"}}/></div><small className="xp-label">{Math.max(0,nextLevelFloor-xp)} XP {t("tot niveau","to Level")} {currentLevel+1}</small><div className="rank-ladder"><span className="eyebrow">{t("RANGLADDER","RANK LADDER")}</span><div>{rankNames.map((rank,index)=><span key={rank} className={index===rankIndexFromXp(xp)?"current":index<rankIndexFromXp(xp)?"passed":""}>{String(index+1).padStart(2,"0")} {rank} · {rankThresholds[index]} XP</span>)}</div></div><div className="stats"><div><b>{String(state.profile.level).padStart(2,"0")}</b><small>{t("NIVEAU","LEVEL")}</small></div><div><b>{String(state.profile.sessions).padStart(2,"0")}</b><small>{t("SESSIES","SESSIONS")}</small></div><div><b>{xp}</b><small>XP</small></div></div><div className="history"><span className="eyebrow">{t("RECENTE SESSIES","RECENT SESSIONS")}</span>{state.history.length===0?<small className="history-empty">{t("Nog geen afgeronde sessies.","No completed sessions yet.")}</small>:state.history.slice(0,4).map(item=><div className="history-row" key={item.id}><div><strong>AFTER HOURS Experience</strong><small>{new Date(item.completedAt).toLocaleDateString(language==="en"?"en-GB":"nl-NL")} · {item.rounds} {t("rondes","rounds")}</small></div><b>+{item.xpEarned} XP</b><AftercareHistoryNote ownerId={state.profile.id} sessionId={item.id} language={language}/></div>)}</div><BadgeShowcase profileId={syncUserId}/></section><button className="back" onClick={()=>setScreen("home")}>← {t("Terug","Back")}</button></main>}

 {screen==="admin"&&<main><section className="admin"><span className="eyebrow">SESSION CONTROL</span><h2>{t("Sessie & veiligheid","Session & safety")}</h2><div className="adminrow"><Activity/><div><b>{t("Sessie status","Session status")}</b><span>{state.session.status==="active"?t("Actief","Active"):state.session.status==="paused"?t("Gepauzeerd","Paused"):state.session.status==="completed"?t("Afgerond","Completed"):state.session.status==="stopped"?t("Gestopt","Stopped"):t("Gereed","Ready")}</span></div><i/></div><div className="adminrow"><Shield/><div><b>Consent</b><span>{consent?t("Bevestigd voor deze sessie","Confirmed for this session"):t("Nog niet bevestigd","Not confirmed yet")}</span></div><i/></div><div className="safety-controls"><span className="eyebrow">{t("VEILIGHEIDSNIVEAU","SAFETY LEVEL")}</span><strong>{safety==="green"?t("Alles volgens afspraak","Within agreed limits"):t("Extra check aanbevolen","Additional check recommended")}</strong><div><button className={safety==="green"?"selected":""} aria-pressed={safety==="green"} onClick={()=>setSafety("green")}>{t("Groen","Green")}</button><button className={safety==="amber"?"selected":""} aria-pressed={safety==="amber"} onClick={()=>setSafety("amber")}>{t("Amber","Amber")}</button></div></div><div className="adminrow"><Lock/><div><b>{t("Privacy","Privacy")}</b><span>{userEmail?t("Beveiligde sessie via Supabase","Secure session via Supabase"):t("Lokale sessiedata op dit apparaat","Session data stored locally on this device")}</span></div><i/></div>{supabaseConfigured&&!userEmail&&<div className="auth-panel"><span className="eyebrow">{passwordRecovery?"PASSWORD RECOVERY":"PRIVATE ACCESS"}</span><strong>{passwordRecovery?t("Nieuw wachtwoord instellen","Set a new password"):t("Veilige toegang","Secure access")}</strong><p>{passwordRecovery?t("Kies een nieuw wachtwoord voor je AFTER HOURS-account.","Choose a new password for your AFTER HOURS account."):t("Kies je manier van aanmelden. Google en Apple vereisen eenmalige provider-configuratie in Supabase.","Choose how to sign in. Google and Apple require one-time provider setup in Supabase.")}</p>{passwordRecovery?null:<div className="auth-providers"><button onClick={()=>void signInProvider("google")} disabled={authBusy}>Google</button><button onClick={()=>void signInProvider("apple")} disabled={authBusy}>Apple</button></div>}<div className="auth-tabs"><button className={authMode==="magic"?"selected":""} onClick={()=>setAuthMode("magic")}>Magic link</button><button className={authMode==="password"?"selected":""} onClick={()=>setAuthMode("password")}>E-mail + wachtwoord</button></div><input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder={t("jij@email.nl","you@email.com")} autoComplete="email"/>{(authMode==="password"&&!passwordRecovery)&&<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder={t("Minimaal 8 tekens","At least 8 characters")} autoComplete="current-password"/>}{passwordRecovery&&<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder={t("Nieuw wachtwoord, minimaal 8 tekens","New password, at least 8 characters")} autoComplete="new-password"/>}{passwordRecovery?<button onClick={()=>void saveRecoveredPassword()} disabled={authBusy||authPassword.length<8}>{authBusy?t("Opslaan…","Saving…"):t("Nieuw wachtwoord opslaan","Save new password")}</button>:(
 authMode==="magic"
  ?<button onClick={requestMagicLink} disabled={authBusy||!authEmail.trim()}>{authBusy?t("Versturen…","Sending…"):t("Magic link sturen","Send magic link")}</button>
  :<div className="password-actions"><div className="auth-actions"><button onClick={()=>void submitPasswordAuth(false)} disabled={authBusy||!authEmail.trim()||authPassword.length<8}>{t("Inloggen","Sign in")}</button><button onClick={()=>void submitPasswordAuth(true)} disabled={authBusy||!authEmail.trim()||authPassword.length<8}>{t("Account maken","Create account")}</button></div><button className="text-button" onClick={()=>void requestPasswordReset()} disabled={authBusy||!authEmail.trim()}>{t("Wachtwoord vergeten?","Forgot password?")}</button></div>
 )}{authMessage&&<small>{authMessage}</small>}</div>}{userEmail&&<div className="auth-panel"><span className="eyebrow">SIGNED IN</span><strong>{userEmail}</strong><button onClick={()=>void handleSignOut()}>{t("Uitloggen","Sign out")}</button></div>}<div className="admin-actions"><button className="secondary" onClick={()=>{reset();setScreen("home")}}>{t("Sessie resetten","Reset session")}</button><button className="danger-action" onClick={revokeConsent}>{t("Consent intrekken","Revoke consent")}</button></div></section><button className="back" onClick={()=>setScreen("home")}>← {t("Terug","Back")}</button></main>}
 </React.Suspense>

 <div className="ah-sr-only" role="status" aria-live="polite" aria-atomic="true">{safetyAnnouncement.priority==="polite"?safetyAnnouncement.message:""}</div>
 <div className="ah-sr-only" role="alert" aria-live="assertive" aria-atomic="true">{safetyAnnouncement.priority==="assertive"?safetyAnnouncement.message:""}</div>

 {(state.session.status==="active"||state.session.status==="paused"||state.consent.status==="active")&&screen!=="game"&&<aside className="stop-controller" aria-label={t("Snelle sessiebediening","Quick session controls")}><div><span>SESSION CONTROL</span><strong>{state.session.status==="active"?t("Sessie loopt","Session active"):state.session.status==="paused"?t("Sessie gepauzeerd","Session paused"):t("Consent actief","Consent active")}</strong></div>{(state.session.status==="active"||state.session.status==="paused")&&<button className="stop-controller-pause" onClick={()=>state.session.status==="active"?pauseRound():startRound()} aria-label={state.session.status==="active"?t("Sessie pauzeren","Pause session"):t("Sessie hervatten","Resume session")}>{state.session.status==="active"?<Pause/>:<Play/>}{state.session.status==="active"?t("Pauze","Pause"):t("Hervat","Resume")}</button>}<button className="stop-controller-stop" onClick={()=>handleCheckIn("stop")} aria-label={t("Stop de sessie onmiddellijk","Stop the session now")}><Square/> STOP NU</button></aside>}

 <nav aria-label="Hoofdnavigatie"><button className={screen==="home"?"active":""} onClick={()=>setScreen("home")} aria-current={screen==="home"?"page":undefined}><Home/><span>{t("Home","Home")}</span></button><button className={screen==="game"||screen==="gameSelect"||screen==="complete"||screen==="consent"||screen==="cinematic"||screen==="prompts"||screen==="couples"||screen==="insights"?"active":""} onClick={()=>setScreen("gameSelect")} aria-current={screen==="game"||screen==="gameSelect"||screen==="complete"||screen==="consent"||screen==="cinematic"||screen==="prompts"||screen==="couples"||screen==="insights"?"page":undefined}><Gamepad2/><span>{t("Games","Games")}</span></button><button className={screen==="radio"?"active":""} onClick={()=>setScreen("radio")} aria-current={screen==="radio"?"page":undefined}><Radio/><span>Radio</span></button><button className={screen==="profile"||screen==="settings"||screen==="admin"?"active":""} onClick={()=>setScreen("profile")} aria-current={screen==="profile"||screen==="settings"||screen==="admin"?"page":undefined}><User/><span>{t("Profiel","Profile")}</span></button></nav>
 </div>
}
const root=createRoot(document.getElementById("root")!);
const entryParams=new URLSearchParams(window.location.search);
const maintenancePreview=shouldShowMaintenancePreview(window.location.search);
const teaserPreview=shouldShowTeaser(window.location.search);
if(teaserPreview){
 root.render(<Teaser/>);
}else if(maintenancePreview){
 root.render(<UnderConstruction/>);
}else{
 root.render(
  <MaintenanceBootstrap>
   {config=><AppErrorBoundary><App maintenanceConfig={config}/></AppErrorBoundary>}
  </MaintenanceBootstrap>
 );
}
