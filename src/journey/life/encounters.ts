import {useMemo} from 'react';
import late from '../../../data/canon/garden-thread-later.json';
import life from '../../../data/canon/garden-life.json';
import {useLifeHistory,type LifeHistory} from '../../fate/history';
import {dailyStop,type Station} from '../../scene/dailySchedule';
import {useGarden} from '../../state/store';
import {lifeAvailable,useLife,type LifePlace} from './visit';

type Time='day'|'night';
type Anchor=keyof typeof life.anchors;
type Table='idle'|'shut'|'ask'|'open'|'silent'|'message'|'askDelivery'|'written';
export type Encounter={
  place:LifePlace;time:Time;title:string;line:string;inspection:string;detail:string;listen:string;
  mode:string;source:typeof life.anchors[Anchor];station?:Station;table?:Table;gift?:LifeHistory['delivery'];
  result?:LifeHistory['result'];door?:keyof typeof life.gate;wind?:keyof typeof life.pavilion;
};
const dayName={yihongyuan:'晴雯',xiaoxiangguan:'黛玉',dicuiting:'小红'};

export function lifeEncounter(id:string|null,time:Time,history:LifeHistory,limit:number|null):Encounter|null{
  if(!lifeAvailable(id,limit))return null;
  const n=limit??120,night=time==='night';
  const door=n>=26?history.door:undefined,wind=n>=27?history.wind:undefined,delivery=n>=34?history.delivery:undefined;
  const actor=dayName[id];
  const encounter=(anchor:Anchor,chosen:boolean,lines:string[],detail:string,people:string[],objects:Station['objects']):Encounter=>{
    const [title,line,inspection]=lines,ref=life.anchors[anchor];
    // The group uses the tested daytime walking lane even under lamplight.
    // In particular, no one stays in or travels to the pavilion overnight.
    const mark=dailyStop(id,'day')!;
    const station=people.length?{...mark,people,objects,activity:title,staging:life.note,source:ref.sceneId,
      companion:people.length===2?mark.companion:undefined}:undefined;
    return {place:id,time,title,line,inspection,detail,listen:station?'问'+actor:'听水声',source:ref,
      mode:chosen?'前情余韵 · 创作':'园中日常 · 创作',station};
  };
  if(id==='yihongyuan'){
    if(n>=78&&history.result){
      const result=history.result,lost=result==='elegy'||result==='refused';
      const [title,,line,trace]=late.results[result];
      const [heard,mark]=lost===night?[line,trace]:late.otherHour[result];
      // Even if she stayed, she need no longer come to the door at night.
      const resting=lost||night;
      const value=encounter('outcome',true,[title,heard,mark],'看门闩',resting?[]:['qingwen'],
        [resting?'none':result==='shelter'?'cup':'hoop']);
      return {...value,result,mode:'晴雯篇 · 另演',listen:resting?'听门外声响':'问晴雯',door:resting?'shut':'open'};
    }
    const key=door??'idle';
    const people=key==='open'?['qingwen']:['qingwen','xiren'];
    const objects:Station['objects']=night?(key==='shut'?['hoop','lantern']:['lantern','hoop']):
      key==='shut'||!door?['hoop','cup']:['fan','none'];
    if(people.length===1)objects.pop();
    return {...encounter('gate',!!door,life.gate[key][time],'看门闩',people,objects),door:key};
  }
  if(id==='dicuiting'){
    const key=wind??'idle';
    const people=night?[]:key==='back'?['xiaohong']:['xiaohong','zhuier'];
    const objects:Station['objects']=key==='back'?['none']:key==='hail'?['none','fan']:['fan','none'];
    return {...encounter('window',!!wind,life.pavilion[key][time],'看纸窗',people,objects),wind:key};
  }
  if(delivery&&history.inscribed){
    const [title,line,trace]=life.written[delivery];
    return {...encounter('ink',true,[title,line,trace+life.written[time]],'读帕上字',['daiyu'],['inked']),
      table:'written',gift:delivery};
  }
  const table=delivery==='ask'?'askDelivery':delivery??door??'idle';
  const pair=!night&&!delivery;
  return {...encounter(delivery?'linen':door?'gate':'bamboo',!!delivery||!!door,life.study[table][time],
    delivery?'看旧帕':'看书案',pair?['daiyu','xueyan']:['daiyu'],delivery?['fold']:pair?['volume','fan']:['volume']),table};
}

export function useEncounter(){
  const id=useGarden(s=>s.selectedPlaceId),time=useGarden(s=>s.timeOfDay),limit=useGarden(s=>s.spoilerLimit);
  const preview=useLife(s=>s.preview);
  const history=useLifeHistory(preview);
  return useMemo(()=>lifeEncounter(id,time,history,limit),[id,time,history,limit]);
}
