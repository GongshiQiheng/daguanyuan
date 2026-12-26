import {hasLocalPaintings} from './albumStorage';

const identityKey = 'daguanyuan.dream-owner.v1';
const activityKey = 'daguanyuan.dream-activity.v1';
let identity = '';
// Reading and walking should never mint an album identity. A returning
// visitor may still have a drawing in progress while the garden opens.
export function hasDreamAlbum() {
  try {return !!identity || /^[a-f0-9]{64}$/.test(localStorage.getItem(identityKey) || '');}
  catch {return false;}
}
export function owner() {
  if (identity) return identity;
  try {identity = localStorage.getItem(identityKey) || '';} catch { /* Memory-only capability. */ }
  if (!/^[a-f0-9]{64}$/.test(identity)) {
    identity = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
    try {localStorage.setItem(identityKey, identity);noteDreamActivity(false);} catch { /* Local images can still be exported. */ }
  }
  return identity;
}

function activity(){
  try{
    const value=localStorage.getItem(activityKey);
    return value==='empty'||value==='active'?value:null;
  }
  catch{return null;}
}
export function noteDreamActivity(active:boolean){
  try{localStorage.setItem(activityKey,active?'active':'empty');}
  catch{ /* Old albums can still be recovered from the local vault. */ }
}

/** Before the activity flag existed even an empty visit could mint an
 * identifier. Check locally first. A legacy job may also have been accepted
 * by the server just before the tab closed, before IndexedDB was written. */
export async function needsDreamResume(signal:AbortSignal){
  if(signal.aborted||!hasDreamAlbum())return false;
  const known=activity();
  if(known)return known==='active';
  let checkedLocal=false;
  try{
    if(await hasLocalPaintings()){
      noteDreamActivity(true);
      return !signal.aborted;
    }
    checkedLocal=true;
  }catch{ /* Check the remote album when the local vault is unavailable. */ }
  if(signal.aborted)return false;
  try{
    const saved=identity||localStorage.getItem(identityKey);
    if(!saved||!/^[a-f0-9]{64}$/.test(saved))return false;
    const response=await fetch('/api/dreams/jobs',{headers:{'X-Dream-Album':saved},signal});
    if(!response.ok)return false;
    const list=await response.json();
    if(!Array.isArray(list?.jobs)||signal.aborted)return false;
    const active=list.jobs.length>0;
    // A new submission in another tab takes precedence over this old GET.
    if(!activity()&&(active||checkedLocal))noteDreamActivity(active);
    return active||activity()==='active';
  }catch{return false;}
}

export function resumeAfterArrival(loaded:boolean,resume:()=>void){
  if(!hasDreamAlbum()||activity()==='empty')return;
  const controller=new AbortController();
  const timer=window.setTimeout(()=>{
    void needsDreamResume(controller.signal).then(needed=>{
      if(needed&&!controller.signal.aborted)resume();
    });
  },loaded?800:12000);
  return ()=>{window.clearTimeout(timer);controller.abort();};
}
