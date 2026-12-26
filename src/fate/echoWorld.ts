import type {CanonData} from '../data/types';
import {forkStory} from '../simulation/story';
import {addMemory,clockLabel,currentWorld,placePosition} from '../simulation/world';
import type {AgentId,Journal} from '../simulation/types';
import {validateMainProgress,type Progress,type Way} from './save';
import {answerAt,outcome,story} from './script';

/** A visitor deliberately leaves the canon timeline. The neutral "poetry"
 * scene supplies a reviewed time and location, not a chapter-80 history. */
export function carryThread(source:Journal,data:CanonData,raw:Progress){
  const progress=validateMainProgress(raw);
  if(progress.step!=='ending')throw Error('合卷后才能把这段经历带入推演。');
  const way=progress.picks as Way;
  const [door,wind,delivery,verse]=way;
  const [title,after]=outcome(way);
  const journal=forkStory(source,data,'poetry-37');
  const branch=journal.if!,world=currentWorld(journal);
  if(world.storyChapter!==37)throw Error('未能找到海棠社的入局时点。');
  world.minutes=16*60;
  const people=['daiyu','baochai','baoyu'] as const;
  for(const id of people){
    const actor=world.agents[id];
    actor.location='qiushuangzhai';
    actor.position=placePosition(data.manifest,actor.location,id);
    for(const other of people)actor.knownLocations[other]='qiushuangzhai';
  }
  // Private recollections cannot be broadcast as a shareable knowledge item.
  function recall(id:AgentId,text:string){
    addMemory(world.agents[id],{tick:0,type:'reflection',origin:'intervention',participants:[id],
      content:'【一声叩门 · 玩家经历】'+text,importance:94});
  }
  recall('daiyu',answerAt('gate',door).memory);
  recall('daiyu',answerAt('linen',delivery).memory);
  recall('baochai',answerAt('window',wind).memory);
  recall('baoyu',story.hillside.baoyu[door]);
  recall('baoyu',story.parting[delivery]);
  recall('baoyu',answerAt('gathering',verse).memory);
  if(verse==='fine'){
    recall('daiyu',after);
    recall('baoyu',after);
  }else if(verse==='borrow'){
    recall('baochai',after);
    recall('baoyu',story.effects.borrow[wind][1]);
  }else if(door!=='shut'){
    recall('baoyu',after);
    recall('daiyu',after);
  }
  const {daiyu,baoyu,baochai}=world.agents;
  daiyu.mood.calm+=door==='shut'?-2:door==='ask'?8:12;
  daiyu.relationships.baoyu.trust+=door==='shut'?0:6;
  if(delivery==='ask')daiyu.relationships.baoyu.trust+=5;
  if(delivery==='message'){baoyu.mood.calm+=6;baoyu.relationships.daiyu.trust+=6}
  if(verse==='fine'){baoyu.relationships.daiyu.trust+=4;daiyu.mood.calm+=6}
  baochai.mood.calm+=wind==='pretend'?-8:wind==='hail'?7:-2;
  if(verse==='borrow'&&wind==='pretend')baochai.goals=['找小红当面澄清滴翠亭的误会',...baochai.goals];
  const summary='《一声叩门》· '+title+'。另演从第三十七回海棠社散后接起。各人只记得自己经历的事。';
  branch.prompt='一声叩门 · '+title;
  const snapshot=branch.snapshots[0];
  snapshot.label='带着前情入局';
  snapshot.summary=summary;
  const first=world.events[0];
  first.text=summary;
  first.time=clockLabel(world.minutes);
  return journal;
}
