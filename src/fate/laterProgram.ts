import script from '../../data/canon/garden-thread-later.json';
import {witnessProgram} from './witnessProgram';
import {stagePlan,type Performance} from '../repertory/stagePlan';
import {recordPoint,type Bearer} from '../repertory/appealRecord';
import {visitCamera,visitMark} from '../repertory/visitTea';
import {requiemFrame} from '../repertory/requiem';
import {between,compose,ease,forward,mix,type Frame} from '../repertory/staging';
import type {Repertory,RepertoryActor,RepertoryScene} from '../repertory/data';
import {courtProgram} from '../repertory/courtProgram';
import {siteShots,type SiteShot} from '../repertory/court';
import {fictionCue} from '../repertory/fictionCue';
import {variationFor} from '../repertory/alternatives';
import {placementFor,sitePoint,type Placement} from '../scene/sitePlacements';
import {alternatives,gone,ruling,settlement,times,witnesses,type Sequel,type Turning} from './sequel';
import type {Scripted} from './program';

export const tale=script;
type Anchor=keyof typeof script.anchors;
export const detail=(p:Sequel)=>p.step==='spring'&&!gone(p)?script.survived:script.parts[p.step];
export function response(where:Turning,key:string){
  const answers=script.answers[where];
  if(!(alternatives[where] as readonly string[]).includes(key))throw Error('没有这样的回话');
  return answers[key as keyof typeof answers] as string[];
}
const door=(spring:boolean)=>({...placementFor(siteShots.find(q=>q.sceneId==='original80.026.closed-door'&&q.beatId==='call-1')!),
  night:false,season:spring?'spring' as const:'autumn' as const});
const room:Placement={base:[-.27,.587,-10.32],yaw:0,eye:[.24,2.08,-6.68],aim:[0,1.69,-10.07],night:false,season:'autumn',indoor:true};
const sickroom:Placement={...room,base:[0,.587,-10.53],night:true,season:'winter'};
const cottage:Placement={base:[-15,.24,-15],yaw:.19,aim:[-15,1.29,-15],eye:[-14.44,1.53,-12.05],night:false,season:'autumn',indoor:true};
const flowers:Placement={base:[-.38,.226,8.9],yaw:Math.PI,eye:[0,1.4,5.5],aim:[0,1,9],night:true,season:'autumn'};
type Camera=(t:number,aspect:number)=>Frame;
function local(shot:Omit<SiteShot,'fiction'>,blocking:Placement,camera:Camera,span=.33):SiteShot{
  return {...shot,fiction:{after:shot.beatId,optionId:'qingwen',blocking,
    camera(place,entry,w,h,phase){
      const aspect=w/Math.max(1,h);
      const {eye,aim,fov}=camera(phase,aspect);
      return {position:sitePoint(place,entry,eye),target:sitePoint(place,entry,aim),
        vertical:Math.min(83,Math.max(fov,2*Math.atan(span/aspect)*180/Math.PI))};
    }}};
}
function coatLens(beat:string,t:number):Frame{
  const look=beat==='stitch',end=beat==='finish';
  if(look||end){
    const close=look?ease(t,.01,.13):1-ease(t,.04,.71);
    return compose([.31-.32*close,1.38+.6*close,3.86-1.939*close],
      [-.07,1.032-.257*close,.195+.174*close],36-16*close);
  }
  const lean=beat==='inspect'?ease(t,.12,.778):1-ease(t,.53,.94);
  return compose([.24-.506*t,1.56+.069*lean,4.01-.437*lean],[0,1.018,.16],35);
}
type Line={text:string;actor:string;other?:string;ms?:number;walk?:boolean};
const named=(id:string,cue:RepertoryActor['cue'],slot:string,targetId?:string):RepertoryActor=>({id,cue,slot,targetId});
function parley(line:Line):RepertoryActor[]{
  const left='wangfuren',right=line.other??line.actor,speaks=line.actor===left;
  return [named(left,speaks?'talk':'listen','left',right),named(right,line.walk?'walk':speaks?'listen':'talk','right',left)];
}
function tribunal(line:Line):Performance['siteMark']{
  return (a,t)=>{
    if(a.id==='wangfuren')return forward(-.66,.057,1.058,0,.137,.072*ease(t,.49,.772));
    const step=line.walk?1-ease(t,.01,.542):0;
    return forward(.668+step*.651,.006+step*.019,-1.24-.326*step,step>0?between(t,0,.56,.092):0,-.032,.12*between(t,.318,.82,.177));
  };
}
// Keep the camera on the audience side of the desk. Establish the distance
// between the two speakers, then cut to the witness or to the mother's reply.
function hearingFrame(line:Line,t:number,ratio:number,wide:boolean,offering?:Bearer){
  const step=line.walk?1-ease(t,.01,.542):0;
  const narrow=1-ease(ratio,.58,1.27),push=ease(t,.1,.84);
  if(wide){
    const follow=step*(.27+.055*narrow);
    return compose([-.326+.073*push+follow,1.58,4.11-.372*push],
      [follow+.05,1.108+.078*push,.118],36-2.6*push);
  }
  const side=line.actor==='wangfuren'?-1:1;
  const lean=step*.651;
  const eyeX=-.625*side+lean*.65,aimX=(.493+.065*narrow)*side+lean;
  const height=mix(1.302,1.349,push),fov=30.6-2.86*push+2*narrow;
  if(offering){
    // Follow the fold before the player takes control. Remain on the
    // audience side of the desk while the witness sets the paper down.
    const focus=ease(t,.288,.548),lay=ease(t,.55,.844);
    const [x,y,z]=recordPoint(offering,t);
    const distance=mix(1.316-.089*lay,1.464-.206*lay,narrow);
    const insert=mix(19.2+4.38*lay,27-.71*lay,narrow);
    return compose([mix(eyeX-.14*step,.013,focus),mix(1.493,1.496,focus),mix(2.021,distance,focus)],
      [mix(aimX,x,focus),mix(height,y+.02+.017*narrow,focus),mix(.075,z,focus)],mix(fov,insert,focus));
  }
  return compose([eyeX,1.481+.031*push,2.074-.27*push],[aimX,height,.075],fov);
}
function gateMarks(exit:boolean,arrival:boolean):Performance['siteMark']{
  return (a,t)=>{
    if(arrival){
      // Let both leaves pass before the girl inside steps out. Qingwen
      // is this spring's visitor on the side where Daiyu once waited.
      const come=ease(t,.384,.893),turn=ease(t,.324,.917);
      if(a.id!=='qingwen')return forward(-.328-.44*ease(t,.657,.89),-.703+1.647*come,
        .017+1.372*ease(t,.626,.941),between(t,.382,.899,.112),.071,.077*(1-come));
      return forward(.446-.227*turn,1.28-.73*turn,-2.749+1.649*turn,between(t,.379,.885,.146),
        -.06,.064*between(t,.04,.42,.116));
    }
    if(a.id!=='qingwen')return forward(-.768,.944,1.389,0,.071,.05*Math.sin(t*4));
    const move=exit?ease(t,.296,.98):0;
    const turn=exit?ease(t,.157,.539):0;
    return forward(.219-.016*move,.55+move*1.651,-1.1+turn*1.46,exit?between(t,.292,.992,.181):0,-.06,.112*between(t,.09,.35,.105));
  };
}
export function laterProgram(book:Repertory,p:Sequel,limit:number|null):Scripted{
  const n=times[p.step],items:{shot:SiteShot;score:Performance}[]=[];
  if(!p.active||p.step==='end'||n>(limit??120)||script.version!==1||script.kind!=='fiction'||script.reviewStatus!=='staging_checked')
    throw Error('尚未到这一回');
  const available=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
  const get=(anchor:Anchor)=>{
    const ref=script.anchors[anchor],scene=book.scenes.find(q=>q.id===ref.id);
    if(!scene||ref.chapter!==n||scene.chapter!==n||scene.chapterSha256!==ref.chapterSha256||
      scene.placeId!==ref.placeId||scene.certainty!==ref.certainty)throw Error('回目与原文未能对应');
    return scene;
  };
  if(p.step==='witness'||p.step==='testimony'){
    if(!available.has('qingwen')||!available.has('xiren'))throw Error('当夜的人尚未到齐');
    return witnessProgram(get('box'),p);
  }
  const cite=(scene:RepertoryScene,beatId:string)=>{
    if(!scene.beats.find(b=>b.id===beatId)?.highlight)throw Error('这一段没有原文凭据');
    return {scene,beatId};
  };
  const take=(scene:RepertoryScene,id:string)=>{
    const first=siteShots.find(v=>v.sceneId===scene.id&&v.beatId===id);
    if(!first)throw Error('未找到原来的园中镜位');
    const run=courtProgram(book,first);
    return {shot:first,score:run.scores[run.start]};
  };
  const place='yihongyuan';
  const add=(scene:RepertoryScene,id:string,override?:string)=>{
    const ref=scene.beats.find(b=>b.id===id)!;
    const beat=override?{...ref,text:override,paragraphIds:[],highlight:undefined,observations:[]}:ref;
    const score=stagePlan(scene,beat,available,false);
    if(!score||score.away.length)throw Error('角色未齐');
    if(n===78){
      const source=scene.beats.find(b=>b.id==='offerings')?.highlight,stamp=script.inscription;
      if(!source||source.paragraphId!==stamp.paragraphId||source.start!==stamp.start||source.end!==stamp.end||
        stamp.text.length!==source.end-source.start)throw Error('未核对诔文');
      score.siteInscription=stamp.text;
    }
    const coat=n===52;
    const shot=local({sceneId:scene.id,beatId:id,placeId:place,chapter:n,label:scene.title},coat?sickroom:flowers,
      t=>coat?coatLens(id,t):requiemFrame(score,t,'director')!,id==='stitch'?.132:id==='finish'?.176:.353);
    items.push({shot,score});
  };
  const enact=(lines:Line[],gate=false)=>{
    const template=get(n===77?'ruling':'flowers');
    const parent=template.beats[0],base='thread.'+String(n).padStart(3,'0')+'.'+p.step;
    const beats=lines.map((line,i)=>{
      const actors=gate?[named('qingwen',i?'talk':'listen','right',line.other),named(line.other!,i?'observe':'talk','left','qingwen')]:parley(line);
      if(actors.some(a=>!available.has(a.id)))throw Error('缺少登场人物');
      return {...parent,id:'say-'+(i+1),durationMs:line.ms??Math.max(5200,Math.round(line.text.length*168)),
        text:line.text,paragraphIds:[],highlight:undefined,sides:undefined,observations:[],direction:'门前另演',actors,voices:[]};
    });
    const scene={...template,id:base,placeId:place,title:detail(p).title,beats};
    const slip=p.step==='ruling'&&p.acts[2]==='plead'&&witnesses(p).record
      ?witnesses(p).help?'xiaohong':'wangxifeng':undefined;
    const deposit=slip?lines.findIndex(v=>v.actor===slip):-1;
    beats.forEach((beat,i)=>{
      const line=lines[i],last=i===beats.length-1,exit=gate&&last&&p.step==='spring'&&settlement(p)!=='remain';
      const arrival=gate&&!i&&p.step==='spring';
      const camera:Camera=(t,ratio)=>{
        const close=ease(t,.097,.766);
        if(arrival){
          const welcome=ease(t,.196,.876);
          return compose([-1.454+2.155*welcome,1.621-.104*welcome,4.693-.625*welcome],
            [.093-.223*welcome,1.24-.04*welcome,.657+.236*welcome],34+1.25*welcome);
        }
        if(gate&&p.step==='vow'){
          const direction=i?1:-1;
          return compose([-.835*direction-.072,1.478,2.832-.325*close],
            [-.235+direction*(.289+.156*close),1.311+.043*close,.77],32-3*close);
        }
        if(gate){
          const approach=exit?ease(t,.24,.939):0;
          return compose([1.477-.98*approach,1.495,4.189+1.25*approach],
            [-.156+.42*approach,1.166+.115*close,1.012+1.1*approach],36-3.4*close);
        }
        return hearingFrame(line,t,ratio,p.step==='summons'&&!i,i===deposit?slip:undefined);
      };
      const span=gate?p.step==='vow'?.184:.284:p.step==='summons'&&!i?.344:i===deposit?.193:.166;
      const shot=local({sceneId:base,beatId:beat.id,chapter:n,placeId:place,label:scene.title},gate?door(p.step==='spring'):room,camera,span);
      const score:Performance={id:base+'/'+beat.id,scene,beat,set:gate?'gate':'chamber',night:false,second:false,
        siteRecord:deposit<0||i<deposit?undefined:i===deposit?slip:'filed',
        visible:beat.actors,away:[],siteMark:gate?gateMarks(exit,arrival):tribunal(line),
        siteGate:gate?(t=>arrival?.914*ease(t,.127,.48):.914):undefined};
      items.push({score,shot});
    });
  };
  let passage:Scripted['passage'],adapted=true;
  const [winter,search,plea]=p.acts;
  const a=script.appeal;
  switch(p.step){
    case 'winter':case 'needle':{
      const scene=get('coat'),start=p.step==='winter';
      if(start){add(scene,'inspect');add(scene,'thread')}
      else {add(scene,'stitch',winter==='admit'?script.winterLines.admit:undefined);add(scene,'finish')}
      passage=cite(scene,start?'thread':'stitch');adapted=!start&&winter==='admit';
      break;
    }
    case 'search':{
      const scene=get('box');
      for(const b of scene.beats)items.push(take(scene,b.id));
      passage=cite(scene,'empty');adapted=false;break;
    }
    case 'oath':{
      const scene=get('oath'),opening=take(scene,'spare');
      items.push({...opening,score:{...opening.score,beat:{...opening.score.beat,highlight:undefined,observations:[],
        paragraphIds:[],text:witnesses(p).help?script.raidWithSlip:script.raidLines[search as 'fold'|'record']}}});
      if(search==='record'){
        const option=variationFor(book,scene),trial=option?.options.find(o=>o.id==='search-pledge');
        const cue=option&&trial&&fictionCue(option,trial);
        if(!cue)throw Error('缺少作保的另演');
        const run=courtProgram(book,cue);
        run.shots.forEach((shot,i)=>items.push({shot,score:run.scores[i]}));
      }
      items.push(take(scene,'search'));
      passage=cite(scene,'search');break;
    }
    case 'summons':
      enact([{actor:'baoyu',text:a.start,walk:true},{actor:'wangfuren',other:'baoyu',text:a.ask}]);
      passage=cite(get('ruling'),'moment');break;
    case 'ruling':{
      const scene=get('ruling');
      passage=cite(scene,'moment');
      if(plea==='silence'){items.push(take(scene,'moment'));adapted=false;break}
      const say:Line[]=[];
      if(plea==='escort')say.push({text:a.escort,actor:'baoyu'});
      else{
        const {record,name,messenger,help,firsthand}=witnesses(p);
        if(record)say.push({text:a.record,actor:'wangxifeng',walk:true});
        if(firsthand)say.push({text:a.firsthand,actor:'xiren',walk:true});
        else if(!record)say.push({text:p.word==='guess'?a.noShoes:p.word==='hush'?a.keepQuiet:a.bare,actor:'xiren'});
        if(name)say.push({text:a.name,actor:'baoyu'});
        if(help)say.push({text:a.help,actor:'xiaohong',walk:true});
        if(messenger)say.push({text:p.origin[2]==='message'?a.message:a.trust,actor:'zijuan',walk:true});
        if(!name&&!record&&!messenger&&!firsthand)say.push({text:a.empty,actor:'baoyu'});
      }
      say.push({text:p.word==='saw'&&ruling(p)==='choose'?a.witnessed:a[ruling(p) as 'choose'|'shelter'|'refused'],actor:'wangfuren',other:'baoyu'});
      enact(say);break;
    }
    case 'visit':{
      // The garden only lends its ground to the relative's cottage. Do
      // not add this position or these new cuts to the literary map.
      const source=get('visit'),{paragraphId,start,end,quote}=script.teaPassage;
      if(!source.paragraphIds.includes(paragraphId)||quote.length!==end-start)throw Error('探病原文无法核对');
      const evidence={...source.beats[0],highlight:{paragraphId,start,end}};
      passage={scene:{...source,beats:[evidence]},beatId:evidence.id};
      const result=ruling(p);
      const ask=result==='choose'?script.held:result==='shelter'?script.assisted:script.teaLines.ask;
      const keys=['ask','pour','sip','trust'] as const;
      const beats=keys.map((key,i)=>{
        const actors=[named('qingwen',i===0||i===3?'talk':i===2?'gesture':'listen','left','baoyu'),
          named('baoyu',i===1||i===2?'gesture':'listen','right','qingwen')];
        if(actors.some(a=>!available.has(a.id)))throw Error('未找到探病的两人');
        return {id:key,actors,durationMs:[7000,8000,12000,8000][i],text:i===0?ask:script.teaLines[key],
          paragraphIds:[],voices:[],observations:[],direction:'探望晴雯 · 亲戚家的临时搭景'};
      });
      const scene={...source,id:'thread.077.visit',beats,paragraphIds:[]};
      for(const beat of beats){
        const shot=local({sceneId:scene.id,beatId:beat.id,placeId:'qujingtongyou',chapter:n,label:'探病 · 半碗茶'},
          cottage,(t,ratio)=>visitCamera(beat.id,t,ratio),0);
        const score:Performance={id:scene.id+'/'+beat.id,scene,beat,set:'cottage',night:false,second:false,visible:beat.actors,
          away:[],siteMark:(actor,t)=>visitMark(beat.id,actor,t)};
        items.push({shot,score});
      }
      adapted=plea!=='silence';break;
    }
    case 'agency':
      enact([{text:a.dawn,actor:'qingwen',other:'xiren'},{text:a.agency,actor:'qingwen',other:'xiren'}],true);
      passage=cite(get('ruling'),'moment');break;
    case 'vow':{
      const words=script.vow[p.acts[3] as 'remain'|'free'];
      enact(words.map(text=>({text,actor:'qingwen',other:'xiren'})),true);
      passage=cite(get('ruling'),'moment');break;
    }
    case 'spring':{
      const scene=get('flowers');passage=cite(scene,'recite');
      if(gone(p)){
        for(const beat of scene.beats)add(scene,beat.id);
        adapted=plea!=='silence';
      }else{
        const course=settlement(p) as 'free'|'remain'|'shelter';
        enact(script.tomorrow[course].map(text=>({text,actor:'qingwen',other:course==='shelter'?'sheyue':'xiren'})),true);
      }
      break;
    }
  }
  if(!items.length||new Set(items.map(v=>v.score.id)).size!==items.length||items.some(v=>v.shot.placeId!==items[0].shot.placeId))throw Error('未能编排本幕');
  const run={shots:items.map(i=>i.shot),scores:items.map(i=>i.score),start:0};
  return {run,passage,adapted};
}
