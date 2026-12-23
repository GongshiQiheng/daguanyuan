import {validStoryReview} from '../../server/continuation.mjs';
import {cardFor,checkRecordedAction,supportsEnsemble,validLedger} from '../../server/ensemble.mjs';
import type {CanonData} from '../data/types';
import type {Continuation,EnsembleAction} from './continuationTypes';
import type {WorldState} from './types';

export function atChapter80(world:Pick<WorldState,'storyNodeId'|'storyChapter'>){
 return !world.storyNodeId&&world.storyChapter===80;
}

export function focusPerson(c:Continuation,edition:string,id:string) {
 if(!supportsEnsemble(edition,c.source))throw Error('仅项目汇校本的第80回后自由推演可选择群像人物。');
 const people=c.ensemble?.people??[];
 if(id!=='none'&&(!cardFor(id)||people.some(r=>r.id===id&&r.state==='died')))throw Error('此人不能在当前段落行动。');
 if(id==='none'&&!people.length)delete c.ensemble;
 else c.ensemble={focus:id,people};
}

// Each snapshot owns its own bounded ledger, independent of the three recent
// episodes. A return to an earlier snapshot cannot bring a later choice back.
export function rememberEnsemble(world:WorldState,entry:EnsembleAction|undefined) {
 if(!entry)return;
 const c=world.continuation!,ledger=c.ensemble;
 if(!ledger||entry.id!==ledger.focus)throw Error('群像人物与选定人物不符，本段未保存。');
 const {id,state,quote,learned,intention,to}=entry;
 ledger.people=ledger.people.filter(r=>r.id!==id);
 ledger.people.push({id,number:c.sequence,state,quote,learned,intention});
 if(state==='died')ledger.focus='none';
 // The recipient's existing consequence is a personal experience. Do not
 // issue a second fact, a rumour, a new dialogue or a separate snapshot.
 if(to!=='none'){
  const recipient=world.agents[to];
  recipient.plan=null;
  if(recipient.story)recipient.story.steps=[];
 }
}

export function validSnapshotEnsemble(world:WorldState,edition:string,places:CanonData['places']){
 const c=world.continuation;
 if(!c)return true;
 const actions=c.episodes.flatMap(ep=>(ep.ensembleActions??[]).map(a=>({ep,a})));
 if(!c.ensemble)return !actions.length;
 if(!atChapter80(world)||!supportsEnsemble(edition,c.source)||!validLedger(c.ensemble,c.sequence))return false;
 for(const {ep,a} of actions){
  if(!ep.review?.approved||!validStoryReview(ep.review)||ep.sourceChapter||!ep.number||ep.number>c.sequence||checkRecordedAction(a,ep.narrative,places))return false;
  const track=c.ensemble.people.find(r=>r.id===a.id);
  if(!track||track.number<ep.number)return false;
  if(track.number===ep.number&&(track.state!==a.state||track.quote!==a.quote||track.learned!==a.learned||track.intention!==a.intention))return false;
  if(a.state==='died'&&track.number!==ep.number)return false;
 }
 return c.ensemble.people.every(r=>!c.episodes.some(e=>e.number===r.number)||actions.some(({ep,a})=>ep.number===r.number&&a.id===r.id));
}
