import script from '../../data/canon/garden-thread-later.json';
import type {RepertoryActor,RepertoryScene} from '../repertory/data';
import type {Performance} from '../repertory/stagePlan';
import {between,compose,ease,forward,mix,type Frame,type XYZ} from '../repertory/staging';
import type {SiteShot} from '../repertory/court';
import {sitePoint,type Placement} from '../scene/sitePlacements';
import {witnessPoints} from '../scene/nightWitnessMarks';
import type {Scripted} from './program';
import type {Sequel,Trace} from './sequel';

const story=script.inquiry;
const room:Placement={base:[.043,.587,-11.07],yaw:0,eye:[.063,2.397,-3.083],aim:[.061,1.524,-10.695],
  night:true,season:'autumn',indoor:true};
const near:Record<Trace,XYZ>={box:[.045,1.05,1.819],cup:[-1.037,.854,1.265],shoes:[.674,.392,1.296]};
const blend=(a:XYZ,b:XYZ,t:number):XYZ=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
// Each inspection starts and ends at the same wide view. The pins on
// the final frame are projected by the garden camera, including after orbit.
function framing(k:Trace|undefined,reply:boolean,i:number,t:number,ratio:number,h:number):Frame{
  const narrow=1-ease(ratio,.5,1.2);
  const x0=-.185-.164*narrow,short=1-ease(h,368,692);
  const eye:XYZ=[x0,1.71+1.03*narrow,4.39+.87*narrow],aim:XYZ=[x0,.45-.407*short,.275];
  const wide=Math.min(80,Math.max(40+14*short,2*Math.atan(.253/ratio)*180/Math.PI));
  if(k){
    const push=ease(t,0,.247)*(1-ease(t,.777,1));
    const subject=witnessPoints[k];
    return compose(blend(eye,near[k],push),blend(aim,subject,push),mix(wide,k==='box'?33+29*narrow:29+35*narrow,push));
  }
  const close=i&&!reply?1-ease(t,.56,1):i?1:reply?1:ease(t,0,.56);
  const x=i?.45:-.45;
  return compose(blend(eye,[-x*1.54,1.424,1.57+.37*narrow],close),
    blend(aim,[x,1.296,-.222],close),mix(wide,24+narrow*22,close));
}
function position(observing:boolean):Performance['siteMark']{
  return (a,t)=>{
    const left=a.id==='xiren',s=left?1:-1;
    const look=observing?between(t,0,1,.24):0;
    const pause=a.cue==='listen'?between(t,.353,.875,.2):0;
    return forward(left?-.49:.49,left?-.24:-.255,s*(1.16-look*.457),0,
      s*(.174-.227*look),.139+.24*look+.059*pause);
  };
}
export function witnessProgram(source:RepertoryScene,p:Sequel):Scripted{
  const clue=p.looked?.at(-1),reply=p.step==='testimony';
  const trace=clue?story.traces[clue]:undefined;
  const choice=p.word?story.words[p.word]:undefined;
  const texts=choice?[choice.line,choice.answer]:trace?[trace.line]:story.entrance;
  const sceneId='thread.074.witness';
  const beats=texts.map((text,i)=>{
    const actors:RepertoryActor[]=(['xiren','qingwen'] as const).map((id,index)=>({
      id,slot:index?'right':'left',targetId:index?'xiren':'qingwen',
      cue:clue?'observe':i===index?'talk':'listen',
    }));
    const id=clue??(reply?'promise-'+p.word:'ask')+'-'+(i+1);
    return {...source.beats[0],id,text,actors,voices:[],direction:'灯下问心 · 另演',paragraphIds:[],
      sides:undefined,highlight:undefined,observations:[],durationMs:clue?8300:Math.max(5500,Math.round(text.length*175))};
  });
  const scene={...source,id:sceneId,title:'灯下问心',beats,paragraphIds:[]};
  const scores:Performance[]=beats.map(beat=>({
    scene,id:scene.id+'/'+beat.id,beat,visible:beat.actors,away:[],set:'chamber',second:false,night:true,
    siteMark:position(!!clue),
  }));
  const shots:SiteShot[]=beats.map((beat,i)=>({
    sceneId,chapter:74,beatId:beat.id,placeId:'yihongyuan',label:'灯下问心 · 另演',
    fiction:{after:'empty',optionId:'witness',blocking:room,camera(place,shot,w,h,t){
      const {eye,aim,fov}=framing(clue,reply,i,t,w/Math.max(h,1),h);
      return {position:sitePoint(place,shot,eye),target:sitePoint(place,shot,aim),vertical:fov};
    }}
  }));
  // Use the actual search paragraph, never the fictional prop description.
  const excerpt=trace?{...source,beats:source.beats.map(b=>b.id==='empty'?{...b,highlight:trace.source}:b)}:source;
  return {run:{scores,shots,start:0},adapted:true,passage:{scene:excerpt,beatId:'empty'}};
}
