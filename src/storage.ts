import type{AfterHoursState,AfterHoursNotification,SessionHistoryEntry}from"./types";
import { levelFromXp } from "./progression";

const KEY="afterhours.state.v1";
const TIMER_KEY="afterhours.timer.v1";
const PROFILE_ID="local-profile";

export const defaultState=():AfterHoursState=>{
 const now=new Date().toISOString();
 return {
  ageConfirmed:false,
  ageConfirmedFor:null,
  consent:{status:"pending",confirmedAt:null,revokedAt:null},
  safety:"green",
  profile:{id:PROFILE_ID,displayName:"Night Walker",
   username:"nightwalker",avatarStyle:"sigil",level:1,xp:0,sessions:0,createdAt:now},
  session:{id:crypto.randomUUID(),profileId:PROFILE_ID,status:"ready",round:0,startedAt:null,updatedAt:now},
  history:[],
  notifications:[]
 };
};

function isTimestamp(value:unknown):value is string{
 return typeof value==="string"&&value.trim().length>0&&Number.isFinite(Date.parse(value));
}

function isSessionHistoryEntry(value:unknown):value is SessionHistoryEntry{
 if(!value||typeof value!=="object")return false;
 const entry=value as Partial<SessionHistoryEntry>;
 return typeof entry.id==="string"
  &&entry.id.trim().length>0
  &&isTimestamp(entry.completedAt)
  &&typeof entry.xpEarned==="number"
  &&Number.isFinite(entry.xpEarned)
  &&entry.xpEarned>=0
  &&typeof entry.rounds==="number"
  &&Number.isInteger(entry.rounds)
  &&entry.rounds>0
  &&entry.rounds<=20;
}

function isAfterHoursNotification(value:unknown):value is AfterHoursNotification{
 if(!value||typeof value!=="object")return false;
 const notification=value as Partial<AfterHoursNotification>;
 return typeof notification.id==="string"
  &&notification.id.trim().length>0
  &&(notification.kind==="message"||notification.kind==="checkin"||notification.kind==="safety")
  &&typeof notification.title==="string"
  &&notification.title.trim().length>0
  &&typeof notification.body==="string"
  &&notification.body.trim().length>0
  &&isTimestamp(notification.createdAt)
  &&typeof notification.read==="boolean";
}

function isState(value:unknown):value is AfterHoursState{
 if(!value||typeof value!=="object")return false;
 const v=value as Partial<AfterHoursState>;
 const consent=v.consent as Partial<AfterHoursState["consent"]>|undefined;
 const profile=v.profile as Partial<AfterHoursState["profile"]>|undefined;
 const session=v.session as Partial<AfterHoursState["session"]>|undefined;
 return typeof v.ageConfirmed==="boolean"
  &&(v.ageConfirmedFor===null||typeof v.ageConfirmedFor==="string")
  &&(v.safety==="green"||v.safety==="amber")
  &&!!consent
  &&(consent.status==="pending"||consent.status==="active"||consent.status==="revoked")
  &&(consent.confirmedAt===null||isTimestamp(consent.confirmedAt))
  &&(consent.revokedAt===null||isTimestamp(consent.revokedAt))
  &&!!profile
  &&typeof profile.id==="string"
  &&typeof profile.displayName==="string"
  &&typeof profile.username==="string"
  &&(profile.avatarStyle===undefined||profile.avatarStyle==="sigil"||profile.avatarStyle==="collar"||profile.avatarStyle==="key"||profile.avatarStyle==="crown")
  &&Number.isInteger(profile.level)
  &&Number(profile.level)>=1
  &&Number.isInteger(profile.xp)
  &&Number(profile.xp)>=0
  &&Number.isInteger(profile.sessions)
  &&Number(profile.sessions)>=0
  &&isTimestamp(profile.createdAt)
  &&!!session
  &&typeof session.id==="string"
  &&session.id.trim().length>0
  &&typeof session.profileId==="string"
  &&session.profileId===profile.id
  &&(session.status==="ready"||session.status==="active"||session.status==="paused"||session.status==="completed"||session.status==="stopped")
  &&typeof session.round==="number"
  &&Number.isInteger(session.round)
  &&session.round>=0
  &&session.round<3
  &&(session.startedAt===null||isTimestamp(session.startedAt))
  &&isTimestamp(session.updatedAt)
  &&Array.isArray(v.history)
  &&Array.isArray(v.notifications);
}

export function loadState():AfterHoursState{
 try{
  const raw=localStorage.getItem(KEY);
  if(!raw)return defaultState();
  const parsed:unknown=JSON.parse(raw);
  if(!isState(parsed))return defaultState();
  return {
   ...parsed,
   // Level is derived from XP. Reconcile stale persisted counters on read so
   // the profile header, rank ladder and progression bar cannot disagree.
   profile: { ...parsed.profile, level: levelFromXp(parsed.profile.xp) },
   history:parsed.history.filter(isSessionHistoryEntry).slice(0,12),
   notifications:parsed.notifications.filter(isAfterHoursNotification).slice(0,20)
  };
 }catch{return defaultState()}
}

export function saveState(state:AfterHoursState){localStorage.setItem(KEY,JSON.stringify(state))}

type TimerSnapshot={profileId:string;round:number;seconds:number;savedAt:number;running:boolean};

const timerKey=(profileId:string)=>`${TIMER_KEY}:${profileId}`;

export function loadTimer(profileId:string,round:number,initialSeconds:number):number{
 if(typeof profileId!=="string"||!profileId.trim()||!Number.isInteger(round)||round<0||round>=3||!Number.isInteger(initialSeconds)||initialSeconds<0)return 0;
 try{
  const raw=localStorage.getItem(timerKey(profileId));
  if(raw===null)return initialSeconds;
  let parsed:Partial<TimerSnapshot>|null;
  try{parsed=JSON.parse(raw) as Partial<TimerSnapshot>|null}catch{return 0;}
  if(!parsed||typeof parsed!=="object"||typeof parsed.profileId!=="string"||typeof parsed.round!=="number"||!Number.isInteger(parsed.round))return 0;
  // A profile-scoped key containing another profile's snapshot is corrupt, not a fresh timer.
  if(parsed.profileId!==profileId)return 0;
  // A valid snapshot for another round is stale and must not affect this round.
  if(parsed.round!==round)return initialSeconds;
  // Corrupt data for the active profile and round must never restore a full countdown.
  if(typeof parsed.seconds!=="number"
   ||!Number.isInteger(parsed.seconds)
   ||parsed.seconds<0
   ||parsed.seconds>initialSeconds
   ||typeof parsed.savedAt!=="number"
   ||!Number.isFinite(parsed.savedAt)
   ||parsed.savedAt<0
   ||typeof parsed.running!=="boolean"
  )return 0;
  // A device clock rollback must never restore extra active session time.
  // Fail closed at zero so the app transitions the active round to PAUSE.
  if(parsed.running&&parsed.savedAt>Date.now())return 0;
  const elapsed=parsed.running?Math.floor((Date.now()-parsed.savedAt)/1000):0;
  return Math.max(0,Math.min(initialSeconds,parsed.seconds-elapsed));
 }catch{return 0}
}

export function saveTimer(profileId:string,round:number,seconds:number,running=true):boolean{
 if(typeof profileId!=="string"||!profileId.trim()||!Number.isInteger(round)||round<0||round>=3||!Number.isInteger(seconds)||seconds<0||typeof running!=="boolean")return false;
 const key=timerKey(profileId);
 let previous:string|null=null;
 let previousRead=false;
 try{
  previous=localStorage.getItem(key);
  previousRead=true;
  const serialized=JSON.stringify({profileId,round,seconds,savedAt:Date.now(),running} satisfies TimerSnapshot);
  localStorage.setItem(key,serialized);
  if(localStorage.getItem(key)===serialized)return true;
 }catch{/* A failed write must never be reported as saved. */}
 // Restore the last known-good snapshot if storage silently drops or corrupts the write.
 if(previousRead){
  try{
   if(previous===null)localStorage.removeItem(key);
   else localStorage.setItem(key,previous);
  }catch{/* Storage may remain unavailable. */}
 }
 return false;
}
export function clearTimer(profileId:string):boolean{try{localStorage.removeItem(timerKey(profileId));return true}catch{return false}}
