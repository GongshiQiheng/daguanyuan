import {story} from './script';
import type {Door} from './save';
import type {Scripted} from './program';
import type {Repertory,RepertoryActor,RepertoryBeat} from '../repertory/data';
import type {SiteShot} from '../repertory/court';
import type {Performance} from '../repertory/stagePlan';
import {between,compose,ease,forward,mix,type Frame} from '../repertory/staging';
import {sitePoint,type Placement} from '../scene/sitePlacements';

// A temporary flower slope outside the path. Do not promote an inferred
// location to the public map or attribute the new shots to the original list.
export const slopeSite:Placement={base:[-11,.24,-18],yaw:.19,eye:[.012,1.61,4],aim:[0,1,.3],night:false,season:'spring'};
const beats=['fall','return','ask','answer','part'] as const;
type Beat=typeof beats[number];
const lengths=[8800,7600,6800,6500,7100];
const id='thread.028.hillside';
function blocking(beat:Beat):Performance['siteMark']{
  return (actor,t)=>{
    if(beat==='fall')return forward(-.48,.13,.65,0,.174,.04);
    const she=actor.id==='daiyu',start=beat==='return',last=beat==='part';
    const head=start?ease(t,.156,.489):1;
    const give=start?ease(t,.218,.75):1;
    const release=last?ease(t,.516,.952):0;
    if(she){
      const turn=mix(-.891,1.224,give)-1.23*release;
      const pause=beat==='ask'?between(t,.014,.605,.243):0;
      return forward(-.681+.109*give,.217-.074*give+.28*release,turn,
        start?between(t,.194,.735,.208):last?between(t,.51,.998,.164):0,
        .29*(head-give)+.173-.11*release,.195*(1-head)+pause*.169-.024*head+.042*release);
    }
    const walk=start?ease(t,.058,.547):1;
    const bow=beat==='answer'?between(t,.34,.867,.237):0;
    return forward(.99-.361*walk-.117*release,.017+.129*walk+.248*release,-1.27+.113*walk+.393*release,
      start?between(t,.051,.566,.173):last?between(t,.543,.989,.157):0,
      -.141-.119*release,.258*(1-walk)+.107+.086*bow);
  };
}
function camera(beat:Beat,t:number,ratio:number):Frame{
  const step=ease(t,.046,.936),narrow=1-ease(ratio,.49,1.12);
  if(beat==='fall'){
    const drop=ease(t,.225,.743);
    return compose([1.18-.634*step,1.532-.694*drop,2.214+.758*step],
      [-.324+.236*drop,1.251-.832*drop,.313+.157*drop],34+3*step);
  }
  if(beat==='return'){
    const rise=ease(t,.032,.582);
    return compose([.457-.531*step,1.467+.257*rise,2.72+1.172*rise],
      [.07-.082*rise,.079+1.035*rise,.559-.381*rise],27+7*rise);
  }
  if(beat==='part'){
    return compose([-.278+.627*step,1.511+.228*step,2.97+1.268*step],
      [.014,1.264-.183*step,.17+step*.194],32+4*step);
  }
  const sign=beat==='ask'?-1:1;
  return compose([-.893*sign+.255*sign*step,1.485+.092*step,2.552-.201*step],
    [sign*(.329+.146*step+.085*narrow),1.379+.03*step,.137],29-3*step);
}

export function hillside(book:Repertory,door:Door,adapted:boolean):Scripted{
  const anchor=story.anchors.hillside,{source,lines,baoyu}=story.hillside;
  const scene=book.scenes.find(s=>s.id===anchor.sceneId);
  if(!scene||scene.chapter!==28||scene.chapterSha256!==anchor.chapterSha256||scene.placeId!==null||scene.certainty!=='unmodeled'||
    !['daiyu','baoyu'].every(key=>book.characters.some(c=>c.id===key&&c.modelId))||
    source.end-source.start!==source.quote.length||!baoyu[door])throw Error('未能核对花阴一段');
  const {paragraphId,start,end}=source;
  const highlight={paragraphId,start,end};
  const passage={scene:{...scene,paragraphIds:[paragraphId],beats:[{...scene.beats[0],id:'question',paragraphIds:[paragraphId],highlight}]},beatId:'question'};
  const shots:SiteShot[]=[],scores:Performance[]=[];
  const performance=beats.map((key,i):RepertoryBeat=>{
    if(key==='fall')return {id:key,durationMs:lengths[0],text:story.hillside.fall,direction:'听吟恸倒 · 借景',
      actors:[{id:'baoyu',cue:'listen',slot:'center'}],paragraphIds:[],voices:[],observations:[]};
    const actors:RepertoryActor[]=[
      {id:'daiyu',targetId:'baoyu',cue:key==='return'?'turn':key==='ask'?'talk':key==='part'?'leave':'listen',slot:'left'},
      {id:'baoyu',targetId:'daiyu',cue:key==='return'?'walk':key==='answer'?'talk':key==='part'?'turn':'listen',slot:'right'}];
    return {id:key,actors,text:lines[door][i-1],durationMs:lengths[i],direction:'花阴相问 · 借景',paragraphIds:[],voices:[],observations:[]};
  });
  const episode={...scene,id,title:'花阴相问',beats:performance,paragraphIds:[]};
  beats.forEach((key,i)=>{
    const beat=performance[i],one=key==='ask'||key==='answer';
    scores.push({id:id+'/'+key,scene:episode,beat,set:'stream',night:false,visible:beat.actors,away:[],second:false,siteMark:blocking(key)});
    shots.push({sceneId:id,chapter:28,placeId:'qujingtongyou',beatId:key,label:'花阴相问 · 借景',fiction:{
      after:'moment',optionId:'hillside',blocking:slopeSite,camera(place,shot,w,h,t){
        const ratio=w/Math.max(h,1);
        const {eye,aim,fov}=camera(key,t,ratio);
        const span=key==='fall'?.233:one?.144:key==='return'?.206+.128*ease(t,.05,.51):.345;
        const vertical=Math.min(82,Math.max(fov,2*Math.atan(span/ratio)*180/Math.PI));
        return {position:sitePoint(place,shot,eye),target:sitePoint(place,shot,aim),vertical};
      }
    }});
  });
  return {run:{shots,scores,start:0},passage,adapted};
}
