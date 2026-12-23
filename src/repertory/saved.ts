import {cardFor,recordedCue} from '../../server/ensemble.mjs';
import {validSnapshotEnsemble} from '../simulation/ensemble';
import type {Continuation} from '../simulation/continuationTypes';
import {approvedForReplay,recordedEpisode} from './history';
import {literal,recordedListener,shotHighlights} from './savedPair';
import type {Journal} from '../simulation/types';
import {editionFor, type EditionId} from '../data/editions';
import type {CanonData} from '../data/types';
import type {RepertoryBeat, RepertoryCharacter, RepertoryScene} from './data';

type Episode = Continuation['episodes'][number];
export interface SavedStage extends Omit<RepertoryScene,'editionId'|'chapterSha256'> {
  origin: 'saved';
  editionId: EditionId;
  shots: Record<string,{location:string;placeId:string}>;
  bookSource?: Episode['sourceChapter'];
}
export type StageScene = RepertoryScene | SavedStage;
export function isSaved(scene:StageScene|{origin:'garden'}):scene is SavedStage {return 'origin' in scene&&scene.origin==='saved'}
export type SavedReading = {
  scene: SavedStage;
  paragraphs:Record<string,string>;
  title:string;
  cast:RepertoryCharacter[];
};
export function placeForBeat(scene:StageScene, beat:RepertoryBeat) {
  return isSaved(scene) ? {...scene, ...scene.shots[beat.id]} : scene;
}

export {approvedForReplay};

/** Read only the selected branch up to its cursor. Never look ahead to find
 * an actor or title. A saved snapshot preserves the then-living cast even if
 * the current story has since advanced. This adapter cannot commit a command. */
export function replayEpisode(journal:Journal, number:number, data:CanonData):SavedReading|null {
  const record=recordedEpisode(journal,number);
  if(!record||!approvedForReplay(record.episode))return null;
  const {episode:ep,world,editionId,inherited,uid}=record;
  const cues=ep.shots??[];
  if(!ep.title.trim()||!ep.causality.trim()||ep.narrative.trim().length<200||
      cues.some(shot=>!shot.caption.trim())||!validSnapshotEnsemble(world,editionId,data.places))return null;
  const shots:SavedStage['shots']={}, names=new Map<string,string>();
  const notes:RepertoryBeat[]=[];
  const prefix='saved.'+editionId+'.'+journal.active+'.'+(uid??journal.active)+'.'+number;
  const action=ep.ensembleActions?.[0];
  const quote=action&&literal(ep.narrative,prefix,action.quote);
  const highlights=shotHighlights(ep,prefix,data.places,quote);
  for(const [i,shot] of cues.entries()) {
    const place=data.places.find(p=>p.id===shot.place);
    if(!place||!world.agents[shot.agent]?.alive)continue;
    names.set(shot.agent,world.agents[shot.agent].name);
    const id='cue-'+(i+1);
    shots[id]={location:place.name,placeId:place.id};
    const highlight=highlights[i];
    notes.push({id, durationMs:Math.min(15200,Math.max(5600,shot.caption.length*210)),
      text:shot.caption, direction:highlight?'按存档中的行动和地点重演。正文标出本段中与镜头文字完全一致的片段。':
        '依据本段已保存的行动和地点单独重演。正文保留原段落，未强行逐句配镜。',
      ...(highlight?{highlight}:{}),
      actors:[{id:shot.agent,slot:'center',cue:shot.action==='rest'?'wait':shot.action}],
      paragraphIds:[prefix],voices:[],observations:[]});
  }
  // A supporting action can give an episode its only playable camera. The
  // quotation came from this reviewed draft, never a later public chapter.
  if(action&&action.cue!=='none'&&recordedCue(action,ep.narrative,data.places)){
    const place=data.places.find(p=>p.id===action.place);
    const card=cardFor(action.id);
    if(place&&card){
      const id='ensemble-'+card.id;
      names.set(card.id,card.name);
      shots[id]={location:place.name,placeId:place.id};
      const listener=recordedListener(ep,world,data,quote,highlights);
      if(listener)names.set(listener,world.agents[listener].name);
      notes.push({id,durationMs:Math.min(22000,Math.max(6600,action.quote.length*245)),
        text:action.quote,direction:listener?'按本段记下的当面告知与收听同框重演。站位和神态为舞台编排。':
          '依这段续演中的人物和地点调度。只回看当时的行动。',
        actors:listener?[
          {id:card.id,slot:'left',cue:'talk',targetId:listener},
          {id:listener,slot:'right',cue:'listen',targetId:card.id},
        ]:[{id:card.id,slot:'center',cue:action.cue}],voices:[],paragraphIds:[prefix],
        ...(quote?{highlight:quote}:{}),
        observations:[]});
    }
  }
  if(!notes.length)return null;
  const label=journal.active==='if'?'IF 分支':ep.sourceChapter?'续回演绎':'自由推演';
  const title=editionFor(editionId,data.editionCatalog).shortTitle+' · '+label+' · '+
    (ep.sourceChapter?'第 '+ep.sourceChapter.chapter+' 回':'第 '+(number-inherited)+' 段');
  const scene:SavedStage={origin:'saved', id:prefix, editionId,
    chapter:ep.sourceChapter?.chapter??world.storyChapter??80,bookSource:ep.sourceChapter,
    title:ep.title,summary:ep.causality, ...shots[notes[0].id], certainty:'display_only',eventId:null,
    characterIds:[...names.keys()],mentionedIds:[],paragraphIds:[prefix],beats:notes,shots};
  return {title,scene,paragraphs:{[prefix]:ep.narrative},
    cast:[...names].map(([id,name])=>({id,modelId:id,name,
      aliases:[],bio:'',chapter:scene.chapter,paragraphIds:[]}))};
}
