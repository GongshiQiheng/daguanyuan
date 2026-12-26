import {useEffect,useState} from 'react';
import {Volume2,VolumeX} from 'lucide-react';
import {create} from 'zustand';
import {useRamble} from './ramble';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/store';
import {useCourt} from '../repertory/court';
import {useReplay} from '../repertory/navigation';
import eaves from '../../assets/demo/audio/eaves.ogg?url';
import pond from '../../assets/demo/audio/pond.ogg?url';
import trees from '../../assets/demo/audio/trees.ogg?url';

const key='garden.sound.volume.1';
function volume(){
  try{
    const stored=localStorage.getItem(key);
    if(stored&&Number(stored)>=1&&Number(stored)<=100)return Number(stored);
  }catch{/* private mode */}
  return 48;
}
const useMix=create<{enabled:boolean;level:number;error:boolean}>(()=>({enabled:false,level:volume(),error:false}));
const beds={trees,pond,eaves};
type Bed=keyof typeof beds;
type Layer={gain:GainNode;voice:AudioBufferSourceNode;bed:Bed};
const waterPlaces=['aojingxiguan','dicuiting','ouxiangxie','tubishanzhuang'];
let attempt=0;
let audio:AudioContext|undefined,layer:Layer|undefined,master:GainNode|undefined;
const library=new Map<Bed,AudioBuffer>();
function toggle(){
  const count=++attempt;
  if(useMix.getState().enabled){useMix.setState({enabled:false});return;}
  try{
    if(!audio){
      audio=new AudioContext();
      master=audio.createGain();
      master.gain.value=0;
      master.connect(audio.destination);
    }
    useMix.setState({enabled:true,error:false});
    void audio.resume().catch(()=>{if(count===attempt)unavailable();});
  }catch{useMix.setState({enabled:false,error:true});}
}
function unavailable(){if(useMix.getState().enabled||!audio)useMix.setState({enabled:false,error:true});}
function fade(){
  if(!layer||!audio)return;
  const now=audio.currentTime;
  layer.gain.gain.setTargetAtTime(0,now,.18);
  layer.voice.stop(now+1.05);
  layer=undefined;
}
function begin(ctx:AudioContext,bed:Bed,buf:AudioBuffer){
  fade();
  const voice=ctx.createBufferSource(),gain=ctx.createGain();
  voice.buffer=buf;
  voice.loop=true;
  voice.connect(gain);
  gain.connect(master!);
  gain.gain.value=0;
  voice.onended=()=>{voice.disconnect();gain.disconnect();};
  voice.start();
  gain.gain.setTargetAtTime(1,ctx.currentTime,.25);
  layer={voice,gain,bed};
}
// Reuse the performance's water cue, but only in an already opted-in walk.
export function playStone(ripple:number){
  const ctx=audio,bus=master;
  if(!ctx||!bus||!useMix.getState().enabled||ctx.state!=='running')return;
  void import('../repertory/sound').then(({stageSample})=>{
    const walk=useRamble.getState();
    if(walk.sightId!=='aojingxiguan'||walk.ripple!==ripple||performance.now()-ripple>300||
      ctx.state!=='running'||!useMix.getState().enabled||document.hidden||useGarden.getState().selectedPlaceId!=='aojingxiguan'||
      useCourt.getState().session||useReplay.getState().request)return;
    const samples=stageSample('splash');
    const clip=ctx.createBuffer(1,samples.length,24000);
    clip.copyToChannel(samples,0);
    const voice=ctx.createBufferSource(),gain=ctx.createGain();
    voice.buffer=clip;gain.gain.value=.48;
    voice.connect(gain);gain.connect(bus);
    voice.onended=()=>{voice.disconnect();gain.disconnect();};
    voice.start();
  }).catch(()=>{/* a silent drop still disturbs the water */});
}

export function SoundControl(){
  const {enabled,level}=useMix(),site=useGarden(s=>s.selectedPlaceId),night=useGarden(s=>s.timeOfDay==='night');
  const atPlay=useCourt(s=>!!s.session),atShow=useReplay(s=>!!s.request),theatre=useSimulation(s=>!!s.playback||s.immersive||!!s.comicCue);
  const [hidden,hide]=useState(document.hidden);
  const bed:Bed=night?'eaves':site&&waterPlaces.includes(site)?'pond':'trees';
  const audible=enabled&&!atPlay&&!atShow&&!theatre&&!hidden;
  const atShore=useRamble(s=>s.sightId==='aojingxiguan');
  useEffect(()=>{
    if(audible&&atShore)void import('../repertory/sound').catch(()=>{});
  },[audible,atShore]);
  useEffect(()=>{
    const listener=()=>hide(document.hidden);
    document.addEventListener('visibilitychange',listener);
    return ()=>{document.removeEventListener('visibilitychange',listener);fade();};
  },[]);
  useEffect(()=>{
    const ctx=audio;
    if(!ctx||!master)return;
    master.gain.setTargetAtTime(audible?level*.006:0,ctx.currentTime,.05);
    if(!audible){
      const timer=setTimeout(()=>{
        if(ctx.state==='running')void ctx.suspend().catch(()=>{});
      },300);
      return ()=>clearTimeout(timer);
    }
    // A pending suspend can settle after this effect. Queue resume even
    // if the state change has not reached the main thread yet.
    let cancelled=false;
    void ctx.resume().catch(()=>{if(!cancelled)unavailable();});
    return ()=>{cancelled=true;};
  },[audible,level]);
  useEffect(()=>{
    const ctx=audio;
    if(!ctx||!audible||layer?.bed===bed)return;
    const buf=library.get(bed);
    if(buf){begin(ctx,bed,buf);return;}
    const task=new AbortController();
    void fetch(beds[bed],{signal:task.signal}).then(r=>{
      if(!r.ok)throw Error('ambience');
      return r.arrayBuffer();
    }).then(bytes=>ctx.decodeAudioData(bytes)).then(decoded=>{
      if(task.signal.aborted)return;
      library.set(bed,decoded);
      begin(ctx,bed,decoded);
    }).catch(()=>{if(!task.signal.aborted)unavailable();});
    return ()=>task.abort();
  },[audible,bed]);
  return <SoundButton/>;
}

export function SoundButton(){
  const {enabled,error}=useMix();
  const label=enabled?'关闭园中环境声':'开启园中环境声';
  return <><button className="garden-mute" title={label} aria-label={label} aria-pressed={enabled} onClick={toggle}>
    {enabled?<Volume2 size={18}/>:<VolumeX size={18}/>}
  </button>{error&&<button role="alert" className="sound-unavailable" onClick={()=>useMix.setState({error:false})}>未能播放环境声，点此收起</button>}</>;
}

export function SoundSettings(){
  const {enabled,level}=useMix();
  return <>
    <label className="check-row"><input type="checkbox" onChange={toggle} checked={enabled}/>园中环境声</label>
    <label>风声、水声与檐声&emsp;{level}%<input aria-label="园中环境音量" type="range" min={1} max={100} value={level} onChange={e=>{
      useMix.setState({level:+e.target.value});
      try{localStorage.setItem(key,e.target.value);}catch{/* session only */}
    }}/></label>
  </>;
}
