import type {Vec3} from '../data/types';
import {featherStitches} from '../repertory/actorNeedle';
import {silkCharacters} from '../repertory/actorInscription';
import {recordPoint,laidFlat} from '../repertory/appealRecord';
import {teaAt,teaCues} from '../repertory/visitTea';
import type {CourtProgram} from '../repertory/courtProgram';
import {story} from './script';
import type {Progress} from './save';

export type Prompt={
  at:number;until:number;label:string;line:string;skip:string;
  point:(fraction:number)=>Vec3;
  advance:()=>Progress;
};
const verses=['眼前还有泪，笔下先落一个「眼」字。','两个「淚」字挨在一处，笔停了一停。','换一行。隔窗的灯影又暗了。','笔锋落在最后一字。她问的是谁？'];
const pauses=['绷面往左牵一牵。捻稳了，莫扯断这根金线。','咳意又上来了。等手定下，再走这一针。','同原来的纹路一比，还差一点。','快天亮了。最后这针，轻轻收住。'];
// These marks are derived from the actual tool paths. A save remembers a
// small integer, never milliseconds or a presentation-dependent position.
export function guidedAction(page:Progress,run:CourtProgram):{prompt?:Prompt;resume?:number}{
  const p=page.later?.active?page.later:null;
  const duration=run.scores[0].beat.durationMs;
  if(page.step==='hillside'){
    const at=duration+120;
    return {prompt:{
      at,until:at,label:story.hillside.turn,line:story.scenes.hillside.tip,point:()=>[.06,.026,.53],
      skip:'',advance:()=>page,
    }};
  }
  if(p?.step==='ruling'){
    const index=run.scores.findIndex(s=>s.siteRecord&&s.siteRecord!=='filed');
    const bearer=run.scores[index]?.siteRecord;
    if(!bearer||bearer==='filed')return {};
    const offset=run.scores.slice(0,index).reduce((sum,s)=>sum+s.beat.durationMs,0);
    const length=run.scores[index].beat.durationMs,at=offset+length*.55,until=offset+length*laidFlat;
    if(p.deposited)return {resume:until};
    return {prompt:{
      at,until,label:'递上验箱单',line:(bearer==='xiaohong'?'小红':'凤姐')+'手里那张纸，是你让她们在抄检当晚留下的。',
      point:t=>recordPoint(bearer,t),skip:'接着看',
      advance:()=>({...page,later:{...p,deposited:true}}),
    }};
  }
  if(p?.step==='visit'){
    const current=p.tea??0;
    const key=current?'sip':'pour';
    const cue=teaCues[key];
    const index=run.scores.findIndex(s=>s.beat.id===key);
    const offset=run.scores.slice(0,index).reduce((sum,s)=>sum+s.beat.durationMs,0);
    const length=run.scores[index].beat.durationMs;
    const at=offset+length*cue.start,until=offset+length*cue.end;
    if(current===2)return {resume:until};
    const pour=current===0;
    return {resume:current?at:undefined,prompt:{
      at,until,label:pour?'斟半碗茶':'把碗递给晴雯',
      line:pour?'壶嘴靠近碗沿。按住光圈慢慢斟，也可以轻点。':'她已伸了手。把碗送到她手心里。',
      point:t=>pour?teaAt(key,t).spout:teaAt(key,t).bowl,skip:'接着看',
      advance:()=>({...page,later:{...p,tea:pour?1:2}}),
    }};
  }
  if(page.step==='ink'){
    const i=page.ink??0,glyph=silkCharacters[[0,4,7,13][i]];
    if(i===4)return {resume:duration*silkCharacters[13].lift};
    const at=duration*glyph.pick;
    return {resume:i?at:undefined,prompt:{
      at,until:at,label:'写「'+glyph.char+'」',line:verses[i],point:()=>glyph.point,
      skip:'让黛玉接着写',advance:()=>({...page,ink:i+1}),
    }};
  }
  if(p?.step==='needle'){
    const i=p.stitches,needle=featherStitches[i*2];
    if(i===4)return {resume:duration*featherStitches[6].lift};
    const at=duration*needle.pick;
    return {resume:i?at:undefined,prompt:{
      at,until:at,label:'落下第'+['一','三','五','七'][i]+'针',line:pauses[i],point:()=>needle.point,
      skip:'让晴雯接着绣',advance:()=>({...page,later:{...p,stitches:i+1}}),
    }};
  }
  return {};
}

// In text mode reveal the next beat only after its action. This uses the
// same save cursor as playback, so changing the renderer cannot skip a turn.
export function paperTurn(page:Progress,run:CourtProgram){
  const late=page.later?.active?page.later:undefined;
  const done=late?.seen??page.seen;
  // Keep the two viewpoints apart. Opening the page doesn't ring the bell.
  // Switching back before the knock must still start at the first 3D shot.
  if(!done&&page.step==='gate'){
    const cue={label:story.scenes.gate.gesture,skip:'',advance:()=>page};
    return {scores:[],cue,line:'门外 · 此刻你是'+story.letters.gate[0]};
  }
  const cue=done?undefined:guidedAction(page,run).prompt;
  if(!cue)return {scores:run.scores};
  let elapsed=0;
  const scores=run.scores.filter(s=>{
    elapsed+=s.beat.durationMs;
    return elapsed<=cue.at;
  });
  const line=late?.step==='visit'&&!late.tea?'宝玉刷净粗碗，手里提着那把黑砂吊子。':cue.line;
  return {scores,cue,line};
}
