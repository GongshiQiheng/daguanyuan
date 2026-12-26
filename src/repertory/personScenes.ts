import {cardFor} from '../../server/ensemble.mjs';
import type {Repertory,RepertoryScene} from './data';
import {stagePlan} from './stagePlan';

export const personLabels={
  visible:'入画',
  voice:'画外声',
  mentioned:'仅提及',
  script:'分镜人物',
};
export type PersonRole=keyof typeof personLabels;
export type PersonScene={scene:RepertoryScene;role:PersonRole;index:number;fullCast:boolean};

// Use the same chapter-filtered identities as the player. In particular,
// recognition in a later chapter must not reveal an unnamed actor's model.
export function personScenes(book:Pick<Repertory,'characters'|'scenes'>,id:string,compact=false):PersonScene[]{
  if(!book.characters.some(c=>c.id===id))return [];
  const available=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
  const entries:PersonScene[]=[];
  for(const scene of book.scenes){
    if(!scene.characterIds.includes(id)){
      if(scene.mentionedIds.includes(id))entries.push({scene,role:'mentioned',index:0,fullCast:false});
      continue;
    }
    const firstVisible=(small:boolean)=>scene.beats.findIndex(beat=>
      beat.actors.some(a=>a.id===id)&&stagePlan(scene,beat,available,small)?.visible.some(a=>a.id===id));
    // Prefer a shot the small cast can actually show. Request the full
    // ensemble on a phone only when this actor never makes the small cut.
    const first=firstVisible(compact);
    const fullCast=compact&&first<0;
    const index=fullCast?firstVisible(false):first;
    if(index>=0){
      entries.push({scene,role:'visible',index,fullCast});
      continue;
    }
    const voice=scene.beats.findIndex(b=>b.voices.includes(id));
    if(voice>=0)entries.push({scene,role:'voice',index:voice,fullCast:false});
    else {
      const scripted=scene.beats.findIndex(b=>b.actors.some(a=>a.id===id));
      if(scripted>=0)entries.push({scene,role:'script',index:scripted,fullCast:false});
    }
  }
  return entries;
}

// This describes only the reviewed starting point of an original80
// continuation. A model, a historical appearance or a family relationship
// cannot authorize a character to participate in a new episode.
export function continuationEntry(scenes:readonly RepertoryScene[],id:string){
  if(!scenes.some(s=>s.editionId==='original80'&&s.chapter===80))return;
  return cardFor(id)?.entryCondition;
}
