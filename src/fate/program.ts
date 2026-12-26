import {story} from './script';
import {burial} from './burial';
import {hillside} from './slope';
import {inscriptionFrame,placementFor} from '../scene/sitePlacements';
export {story,info,answerAt,decisionAt,original,changed,outcome,type Answer} from './script';
import {changed} from './script';
import {siteShots,type SiteShot} from '../repertory/court';
import {courtProgram,type CourtProgram} from '../repertory/courtProgram';
import {variationFor} from '../repertory/alternatives';
import {fictionCue} from '../repertory/fictionCue';
import type {Repertory,RepertoryScene} from '../repertory/data';
import {chapters,choices,mayRead,pass,validateMainProgress,type Decision,type Progress} from './save';

type Anchor=keyof typeof story.anchors;
type Frame={shot:SiteShot;score:CourtProgram['scores'][number]};
export type Passage={scene:RepertoryScene;beatId:string};
export type Scripted={run:CourtProgram;passage:Passage;adapted:boolean};
const aliases:Record<Decision,Anchor>={gate:'gate',window:'window',linen:'letter',gathering:'poetry'};
const focus:Record<Decision,string>={gate:'reply-2',window:'pretend',linen:'deliver',gathering:'transcribe'};

/** Reuse the very same cast, motions, lens and stage loading path. No
 * alternate line gets a source offset, and nothing mutates the reader's book. */
export function threadProgram(book:Repertory,progress:Progress,limit:number|null):Scripted{
  const p=validateMainProgress(progress);
  if(!mayRead(limit,p.step)||p.step==='ending'||story.kind!=='fiction'||story.reviewStatus!=='staging_checked'||story.version!==1)
    throw Error('本幕尚未开放');
  const {door,wind,delivery,verse}=choices(p.picks);
  if(p.step==='burial')return burial(book,changed(p));
  if(p.step==='hillside')return hillside(book,door!,changed(p));
  const sceneAt=(anchor:Anchor)=>{
    const ref=story.anchors[anchor];
    const scene=book.scenes.find(s=>s.id===ref.sceneId);
    if(!scene||scene.chapter!==ref.chapter||scene.chapter!==chapters[p.step]||scene.placeId!==ref.placeId||
       scene.chapterSha256!==ref.chapterSha256||scene.certainty!=='explicit')throw Error('园景与原文未能对应');
    return scene;
  };
  const items:Frame[]=[];
  const add=(run:CourtProgram,index:number,line?:string)=>{
    const score=run.scores[index],shot=run.shots[index];
    if(!shot||!score||items.some(v=>v.score.id===score.id)||items[0]&&shot.placeId!==items[0].shot.placeId)
      throw Error('本幕镜头次序有误');
    if(!line){items.push({shot,score});return}
    const beat={...score.beat,text:line,paragraphIds:[],highlight:undefined,sides:undefined,observations:[]};
    items.push({shot,score:{...score,beat}});
  };
  const take=(anchor:Anchor,ids:string[],lines:Record<string,string|undefined>={})=>{
    const scene=sceneAt(anchor);
    const shot=siteShots.find(s=>s.sceneId===scene.id);
    if(!shot)throw Error('缺少园中镜头');
    const run=courtProgram(book,shot);
    for(const id of ids)add(run,run.shots.findIndex(s=>s.beatId===id),lines[id]);
  };
  const trial=(anchor:Anchor,pick:string,lines:Record<string,string|undefined>={})=>{
    const variation=variationFor(book,sceneAt(anchor));
    const option=variation?.options.find(x=>x.id===pick);
    const entry=variation&&option&&fictionCue(variation,option);
    if(!entry)throw Error('另演尚未校对');
    const run=courtProgram(book,entry);
    run.shots.forEach((v,i)=>add(run,i,lines[v.beatId]));
  };
  const e=story.effects;
  switch(p.step){
    case 'gate':take('gate',['call-1','call-2']);break;
    case 'threshold':
      if(door==='shut')take('gate',['reply-2','laughter']);
      else trial('gate',door!);
      break;
    case 'farewell':take('farewell',['part'],{part:door==='shut'?undefined:e.farewell[door!]});break;
    case 'window':take('window',['chase','hear'],{chase:door==='shut'?undefined:e.morning[door!]});break;
    case 'ripples':
      if(wind==='pretend'){
        take('window',['open','pretend','believe']);
        take('guests',['moment']);
      }else trial('window',wind!);
      break;
    case 'linen':
      take('railing',['moment'],{moment:door==='shut'?undefined:e.arrival[door!]});
      take('letter',['deliver'],{deliver:e.deliver[door!]});
      break;
    case 'answer':
      if(delivery==='message')trial('letter','return-message',{'if-message-ask':e.answer[door!].message});
      else trial('letter','whose-hand',{'if-linen-correct':e.answer[door!].ask});
      break;
    case 'ink':{
      take('letter',['inscribe'],{inscribe:delivery==='silent'?undefined:e.ink[delivery!]});
      const shot=items[0].shot;
      items[0].shot={...shot,fiction:{after:shot.beatId,optionId:'ink',blocking:placementFor(shot),camera:inscriptionFrame}};
      break;
    }
    case 'gathering':
      take('poetry',['gather','roles','rhyme','timer','transcribe'],{
        gather:wind==='pretend'?undefined:e.club[wind!],
        timer:delivery==='silent'?undefined:e.timer[delivery!],
      });
      break;
    case 'verse':
      if(verse==='draft')take('poetry',['first-drafts','finish','judge']);
      else if(verse==='borrow'){
        const [reply,line]=e.borrow[wind!];
        trial('poetry','borrow-rhyme',{'if-rhyme-end':reply,'if-rhyme-find':line});
      }else{
        const [reply,line]=e.fine[door!];
        trial('poetry','take-fine',{'if-quatrain-law':reply,'if-quatrain-pay':line});
      }
  }
  const chap=pass(p.step);
  const [ref,beatId]:[Anchor,string]=p.step==='farewell'?['farewell','part']:p.step==='ink'?['letter','inscribe']:[aliases[chap],focus[chap]];
  const scene=sceneAt(ref);
  if(!scene.beats.find(b=>b.id===beatId)?.highlight)throw Error('原文引句失效');
  const run={shots:items.map(i=>i.shot),scores:items.map(i=>i.score),start:0};
  return {run,passage:{scene,beatId},adapted:changed(p)};
}
