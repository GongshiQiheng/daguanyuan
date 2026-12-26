import {validAlbum,type Composition} from './walk/album';
import {first,restore,story,type Move,type Run} from './journey';

export type Settings={music:number;effects:number;mute:boolean;large:boolean;still:boolean;quality:'soft'|'full';hints:boolean};
export const defaults:Settings={music:55,effects:70,mute:false,large:false,still:false,quality:'full',hints:true};
export type Slot={log:Move[];date:number};
export type Profile={completed?:boolean;album?:Composition[];studied?:string[];sequence:number;settings:Settings;active:Slot|null;bookmarks:(Slot|null)[];archive:Slot[]};
export const emptyProfile=():Profile=>({sequence:0,settings:{...defaults},active:null,bookmarks:[null,null,null],archive:[]});
export const snapshot=(run:Run,now=Date.now()):Slot=>({log:run.log,date:now});
const checked=new WeakMap<Slot,string>();
function slot(s:Slot|null){
  if(s===null)return true;
  if(!s||!Number.isSafeInteger(s.date)||s.date<0||s.date>8640000000000000||!Array.isArray(s.log))return false;
  // Replaying every archived story on each turn repeatedly clones the log.
  // Recheck only slots whose serialized actions have really changed.
  const payload=JSON.stringify(s.log);
  if(checked.get(s)===payload)return true;
  if(!restore(s.log))return false;
  checked.set(s,payload);
  return true;
}
function upgrade(d:Profile){
  // The early desktop playtest put the warning after Baochai's recognition.
  // On that revision move the warning first (or leave it as the next beat).
  for(const old of [d.active,...d.bookmarks,...d.archive]){
    if(!old||!Array.isArray(old.log))continue;
    const a=old.log.findIndex(row=>row[0]==='voice-test');
    if(a<0||old.log[a-1]?.[0]!=='heard')continue;
    const end=old.log.findIndex(row=>row[0]==='warn');
    if(end>a&&old.log[end][1]==='next')old.log.splice(a,0,...old.log.splice(end,1));
    else if(end===-1&&old.log.slice(a).every(row=>row[0]==='voice-test'))old.log.splice(a);
  }
}
function valid(data:Profile){
  const s=data?.settings;
  return !!s&&(data.completed===undefined||typeof data.completed==='boolean')&&(data.album===undefined||validAlbum(data.album))&&
    (data.studied===undefined||Array.isArray(data.studied)&&data.studied.length===new Set(data.studied).size&&data.studied.every(k=>story.proofs.some(q=>q.key===k)))&&['soft','full'].includes(s.quality)&&[s.music,s.effects].every(n=>Number.isInteger(n)&&n>=0&&n<=100)&&
    [s.mute,s.large,s.still,s.hints].every(b=>typeof b==='boolean')&&
    Number.isSafeInteger(data.sequence)&&data.sequence>0&&data.sequence<Number.MAX_SAFE_INTEGER&&slot(data.active)&&
    Array.isArray(data.bookmarks)&&data.bookmarks.length===3&&data.bookmarks.every(slot)&&
    Array.isArray(data.archive)&&data.archive.length<=12&&data.archive.every(a=>a&&slot(a));
}
export const storageKeys=['garden.demo.1.a','garden.demo.1.b'] as const;
export type Disk=Pick<Storage,'getItem'|'setItem'>;
export function readProfile(disk:Disk){
  let best=emptyProfile(),damaged=false,blocked=false;
  for(const k of storageKeys){
    let text;
    try{text=disk.getItem(k);}catch{blocked=true;continue;}
    if(text===null)continue;
    try{
      if(text.length>1500000)throw Error();
      const data=JSON.parse(text);
      if(!valid(data)){upgrade(data);if(!valid(data))throw Error();}
      if(data.sequence>best.sequence)best=data;
    }catch{damaged=true;}
  }
  return {profile:best,blocked,damaged};
}
// A corrupt old pair can belong to a later version of the game. Keep the
// exact strings, without attempting a destructive reset or an upload.
export function secureRecovery(disk:Disk){
  try{
    for(const key of storageKeys){
      const raw=disk.getItem(key);
      if(raw===null)continue;
      const backup=key+'.unreadable';
      const previous=disk.getItem(backup);
      if(previous!==null&&previous!==raw)return false;
      if(previous===null)disk.setItem(backup,raw);
      if(disk.getItem(backup)!==raw)return false;
    }
    return true;
  }catch{return false;}
}
export function persist(disk:Disk,profile:Profile){
  const next={...profile,sequence:profile.sequence+1};
  if(!valid(next))return null;
  const payload=JSON.stringify(next);
  try{
    if(payload.length>1500000)return null;
    // Alternate complete snapshots. Never remove the previous good save,
    // even if the next write runs out of space or is interrupted.
    const k=storageKeys[(next.sequence-1)%2];
    disk.setItem(k,payload);
    return disk.getItem(k)===payload?next:null;
  }catch{return null;}
}
export function remember(p:Profile,s:Slot|null){
  if(!s?.log.length)return p;
  const key=JSON.stringify(s.log);
  return {...p,archive:[s,...p.archive.filter(x=>JSON.stringify(x.log)!==key)].slice(0,12)};
}
export function resume(s:Slot|null){return s&&restore(s.log)||first()}
