import {useMemo} from 'react';
import {create} from 'zustand';
import {useGarden} from '../state/store';
import {matches,settlement,type Result} from './sequel';
import {chapters,choices,emptyProgress,mainProgressKey,stepsFor,validateMainProgress,type Progress,type Delivery,type Door,type Wind} from './save';

type Disk=Pick<Storage,'getItem'|'setItem'>;
type Reading={page:Progress;warning:string;raw?:string|null};

export function readThread(disk?:Disk):Reading{
  let raw:string|null;
  try{raw=(disk??localStorage).getItem(mainProgressKey)}
  catch{return {page:emptyProgress(),warning:'浏览器无法读取进度。本次经历仅在此页保留。'}}
  if(raw===null)return {page:emptyProgress(),raw,warning:''};
  try{
    if(raw.length>16384)throw Error();
    return {page:validateMainProgress(JSON.parse(raw)),raw,warning:''};
  }catch{return {page:emptyProgress(),warning:'未能读懂原来的进度。已保留原档，本次仅在此页游玩。'}}
}
export function storeThread(prev:Reading,value:Progress,disk?:Disk):Reading{
  const page=validateMainProgress(value);
  if(prev.raw===undefined)return {...prev,page};
  try{
    const db=disk??localStorage;
    if(db.getItem(mainProgressKey)!==prev.raw)return {page,warning:'另一页面已修改进度。已保护那份存档，本次仅在此页游玩。'};
    const raw=JSON.stringify(page);
    db.setItem(mainProgressKey,raw);
    return {page,raw,warning:''};
  }catch{return {page,raw:prev.raw,warning:'自动保存未成功，刷新会丢失最新一步。请检查本机空间。'}}
}
export const useHistoryPage=create<Reading>(()=>readThread());
export function noteProgress(was:Progress,page:Progress){
  const current=useHistoryPage.getState();
  if(current.page!==was||page===was)return;
  useHistoryPage.setState(storeThread(current,page),true);
}
export type LifeHistory={result?:Result;door?:Door;wind?:Wind;delivery?:Delivery;inscribed?:boolean};
// Only the current completed story can lend its other endings to this visit.
// The selected view is transient. Progress, the book and other places stay put.
export function knownReturns(p:Progress,limit:number|null):Result[]{
  const q=p.later;
  if(p.step!=='ending'||q?.step!=='end'||!matches(q.origin,p.picks)||(limit??120)<78)return [];
  const current=settlement(q);
  return [current,...q.collection.map(settlement).filter(k=>k!==current)];
}
export function historyOf(p:Progress,limit:number|null,preview?:Result):LifeHistory{
  const {door,wind,delivery}=choices(p.picks),n=limit??120;
  const path=stepsFor(p.picks);
  const ink=!!delivery&&(chapters[p.step]>34||p.step==='ink'&&p.seen||path.indexOf(p.step)>path.indexOf('ink'));
  const withheld=p.seen?null:p.step;
  const choicesHere=knownReturns(p,limit);
  const result=preview&&choicesHere.includes(preview)?preview:choicesHere[0];
  return {...result?{result}:{},door:n>=26&&withheld!=='threshold'?door:undefined,wind:n>=27&&withheld!=='ripples'?wind:undefined,
    delivery:n>=34&&withheld!=='answer'?delivery:undefined,inscribed:n>=34&&ink};
}
export function useLifeHistory(preview?:Result):LifeHistory{
  const page=useHistoryPage(s=>s.page),limit=useGarden(s=>s.spoilerLimit);
  return useMemo(()=>historyOf(page,limit,preview),[page,limit,preview]);
}
