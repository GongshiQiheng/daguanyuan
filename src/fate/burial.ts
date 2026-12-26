import type {Repertory,RepertoryActor,RepertoryBeat} from '../repertory/data';
import type {SiteShot} from '../repertory/court';
import type {Performance} from '../repertory/stagePlan';
import {compose,ease,type Frame} from '../repertory/staging';
import {poetryMark,flowerFold} from '../repertory/poetryActions';
import {sitePoint} from '../scene/sitePlacements';
import {story} from './script';
import {slopeSite} from './slope';
import type {Scripted} from './program';

const beats=['carry','stop','verse','mourn'] as const;
const lengths=[8000,5800,8500,8500];
const id='thread.027.burial';

// The listener does not know who is speaking. The camera stays on this
// side of the bank until the final line. The next chapter opens on the
// same hands, still holding the hem of the robe.
function listen(p:Performance,t:number):Frame{
  const a=poetryMark(p,p.visible[0],t)!;
  const r=ease(t,.055,.924);
  const {center}=flowerFold(p,t);
  switch(p.beat.id){
    case 'carry':{
      const open=ease(t,.152,.844);
      return compose([a.x+.995+.539*open,1.795+.174*open,a.z+1.42+1.612*open],
        [center[0]-.071*open,1.001+.122*open,center[2]-.18*open],27+6*open);
    }
    case 'stop':return compose([-1.373-.338*r,1.495+.302*r,2.781+.373*r],
      [-.309+.198*r,1.211+.111*r,.131-.172*r],34-2*r);
    case 'verse':return compose([1.531-.221*r,1.511+.04*r,1.869-.207*r],
      [-.385+.049*r,1.34+.039*r,.181],30-5*r);
    default:return compose([1.69-.215*r,1.512-.064*r,.387+.201*r],
      [-.393,1.396+.041*r,.166],25-4*r);
  }
}
export function burial(book:Repertory,adapted:boolean):Scripted{
  const anchor=story.anchors.burial;
  const {source,lines}=story.burial;
  const scene=book.scenes.find(s=>s.id===anchor.sceneId);
  if(!scene||scene.chapter!==27||scene.chapterSha256!==anchor.chapterSha256||scene.certainty!=='unmodeled'||scene.placeId!==null||
    !book.characters.some(c=>c.id==='baoyu'&&c.modelId)||!scene.paragraphIds.includes(source.paragraphId)||
    source.end-source.start!==source.quote.length)throw Error('未能核对葬花一段');
  const {paragraphId,start,end}=source;
  const passage={scene:{...scene,beats:[{...scene.beats[2],highlight:{paragraphId,start,end}}]},beatId:'verse'};
  const played=beats.map((key,i):RepertoryBeat=>{
    const listener:RepertoryActor={id:'baoyu',cue:i?'listen':'walk',slot:'center'};
    return {id:key,actors:[listener],text:lines[i],durationMs:lengths[i],direction:'花冢旁 · 借景',
      paragraphIds:[],voices:i>0?['daiyu']:[],observations:[]};
  });
  const episode={...scene,id,beats:played,paragraphIds:[]};
  const scores=played.map((beat):Performance=>({id:id+'/'+beat.id,beat,scene:episode,set:'peach',
    visible:beat.actors,away:[],second:false,night:false}));
  const shots=scores.map((p,i):SiteShot=>({
    sceneId:id,beatId:p.beat.id,chapter:27,placeId:'qujingtongyou',label:'隔坡闻吟 · 借景',
    fiction:{after:'carry',optionId:'burial',blocking:slopeSite,camera(place,shot,w,h,t){
      const {eye,aim,fov}=listen(p,t),ratio=w/Math.max(1,h);
      if(i===0){
        const lift=(1-ease(ratio,.57,.97))*(1-ease(t,.104,.686));
        aim[1]+=.146*lift;eye[2]+=.211*lift;
      }
      const span=i===0?.23+.038*ease(t,.105,.832):i===1?.265:.139;
      const vertical=Math.max(fov,Math.min(77,2*Math.atan(span/ratio)*180/Math.PI));
      return {position:sitePoint(place,shot,eye),target:sitePoint(place,shot,aim),vertical};
    }}
  }));
  return {run:{shots,scores,start:0},passage,adapted};
}
