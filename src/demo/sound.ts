import {soundsFor,stereo,type Contact} from './foley';
import type {Pair} from './counterpoint';
import {gardenOf,type Beat} from './journey';
import type {Settings} from './profile';
const tracks=['gate','stream','blossom'] as const;
const ambience=['eaves','pond','trees'] as const;
type Track=Contact['track']|typeof tracks[number]|typeof ambience[number]|'knock'|'bolt'|'wood'|'cloth'|'shutter'|'room';
type Playing={source:AudioBufferSourceNode;gain:GainNode;name:Track};
let ctx:AudioContext|undefined,music:GainNode|undefined,fx:GainNode|undefined;
const buffers=new Map<Track,Promise<AudioBuffer>>();
let bed:Playing|undefined,melody:Playing|undefined,once:Playing|undefined;
let next=0,request=0,muted=false;
function load(id:Track){
  if(!buffers.has(id))buffers.set(id,fetch('./audio/'+id+'.ogg').then(r=>{
    if(!r.ok)throw Error('Missing track '+id);
    return r.arrayBuffer();
  }).then(data=>ctx!.decodeAudioData(data)).catch(error=>{buffers.delete(id);throw error;}));
  return buffers.get(id)!;
}
const ramp=(g:GainNode|undefined,target:number,life=.1)=>{
  if(g&&ctx)g.gain.setTargetAtTime(target,ctx.currentTime,life);
};
export function levels(s:Settings,paused=false){
  muted=s.mute;
  ramp(music,s.mute?0:s.music/100*(paused?.26:.66));
  ramp(fx,s.mute?0:s.effects/100*(paused?.28:.94));
}
export function unlock(s:Settings){
  if(!window.AudioContext)return;
  try{
    if(!ctx){
      const audio=new AudioContext();
      const score=audio.createGain(),effects=audio.createGain();
      score.connect(audio.destination);effects.connect(audio.destination);
      score.gain.value=0;effects.gain.value=0;
      ctx=audio;music=score;fx=effects;
      document.addEventListener('visibilitychange',()=>{
        void (document.hidden?audio.suspend():audio.resume()).catch(()=>{});
      });
    }
    void ctx.resume().catch(()=>{});levels(s);
  }catch{/* A missing audio device should never prevent entering the garden. */}
}
function stop(layer?:Playing,time=.16){
  if(!layer||!ctx)return;
  ramp(layer.gain,0,time);
  layer.source.stop(ctx.currentTime+time*6);
}
type Spatial={pan:number;offset?:number;duration?:number;rate?:number};
function play(id:Track,buf:AudioBuffer,bus:GainNode,vol:number,loop=false,offset=0,fade=.2,space?:Spatial){
  const a=ctx!,source=a.createBufferSource(),gain=a.createGain();
  gain.gain.value=fade?0:vol;
  source.buffer=buf;source.loop=loop;source.connect(gain);
  const panner=space&&a.createStereoPanner?.();
  if(panner){panner.pan.value=space.pan;gain.connect(panner);panner.connect(bus);}
  else gain.connect(bus);
  source.onended=()=>{
    // Leave a natural rest if the reader stays on a line. Start a fresh
    // phrase on the next beat, but never discard a newer crossfade.
    if(melody?.source===source)melody=undefined;
    if(once?.source===source)once=undefined;
    if(bed?.source===source)bed=undefined;
    source.disconnect();gain.disconnect();panner?.disconnect();
  };
  const when=a.currentTime+offset;
  if(space?.duration){
    const rate=space.rate??1;
    source.playbackRate.value=rate;
    const stopAt=when+space.duration/rate;
    gain.gain.setValueAtTime(0,when);
    gain.gain.linearRampToValueAtTime(vol,when+.008);
    gain.gain.setValueAtTime(vol,stopAt-.065);
    gain.gain.linearRampToValueAtTime(0,stopAt);
    source.start(when,space.offset??0);
    source.stop(stopAt);
  }else{
    source.start(when);if(fade)ramp(gain,vol,fade);
  }
  return {source,gain,name:id};
}
// Do not queue late footsteps in a different shot if loading stalls.
export function footfall(contact:Contact){
  if(!ctx||!fx||muted||document.hidden)return;
  const version=next,bus=fx,now=ctx.currentTime;
  void load(contact.track).then(buf=>{
    if(ctx&&!muted&&!document.hidden&&version===next&&ctx.currentTime-now<.085)
      play(contact.track,buf,bus,contact.gain,false,0,0,contact);
  }).catch(()=>{});
}

export function duetSound(pair:Pair){
  const active:Playing[]=[];
  const spots=soundsFor(pair);
  let closed=false;
  if(ctx)for(const {track} of spots)void load(track).catch(()=>{});
  return {
    tick:(from:number,to:number)=>{
      if(!ctx||!fx||muted||document.hidden||to<=from)return;
      const bus=fx;
      for(const spot of spots){
        if(spot.frame<=from||spot.frame>to)continue;
        void load(spot.track).then(buf=>{
          if(closed||muted||document.hidden)return;
          if(pair.snapshot().frame-spot.frame>6)return;
          const pan=stereo(spot.side,pair.snapshot().divide);
          active.push(play(spot.track,buf,bus,spot.gain,false,0,0,{pan}));
        }).catch(()=>{});
      }
    },
    close:()=>{closed=true;for(const layer of active)stop(layer,.026);},
  };
}

export async function cue(sound?:string){
  const id=++request;stop(once,.027);once=undefined;
  if(!ctx||!fx||muted||!sound)return;
  if(['knock','again','bolt','shutter','room','cloth','wood'].includes(sound)){
    const k:Track=sound==='again'?'knock':sound as Track;
    const buf=await load(k);
    if(request!==id)return;
    const strength=sound==='again'?.6:sound==='room'?.35:sound==='wood'?.78:sound==='shutter'?.72:.54;
    once=play(k,buf,fx,strength,false,k==='knock'?.09:0,0);
    if(sound==='again')once.source.playbackRate.value=1.14;
  }
}
export async function soundscape(node:Beat|null,end=false){
  if(!ctx||!music||!fx)return;
  const id=++next;
  if(!node&&!end){stop(bed);stop(melody);bed=melody=undefined;void cue();return;}
  const loc=end?2:({gate:0,pavilion:1,peach:2} as const)[gardenOf(node!)];
  const m=tracks[loc],a=ambience[loc];
  const [score,ambient]=await Promise.all([load(m),load(a)]);
  if(id!==next)return;
  if(bed?.name!==a){stop(bed);bed=play(a,ambient,fx,[.48,.51,.25][loc],true);}
  if(melody?.name!==m||end){
    stop(melody,.35);
    melody=play(m,score,music,[.64,.4,.31][loc],false,end?.2:1,.65);
  }
}
