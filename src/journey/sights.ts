import {create} from 'zustand';
import book from '../../data/canon/garden-sights.json';
import {leaveCourt,siteShots,useCourt} from '../repertory/court';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/entry';
import {closeBook} from './visit';
import {seekGarden} from './ramble';
import type {ReadingLimit} from './volumes';

export const sights=book.sights.map(item=>{
  const shot=siteShots.find(s=>s.sceneId===item.sceneId&&s.beatId===item.beatId&&s.placeId===item.placeId);
  if(!shot)throw Error('未找到题景所据的园中演出。');
  return {...item,shot};
});
export type LiteraryView=typeof sights[number];

export function readableSights(limit:ReadingLimit){
  return sights.filter(s=>limit===null||s.shot.chapter<=limit);
}
// The map and a finished scene can both lead here. Let the walk remember
// the starting view before changing places, including any previous detour.
export function findOnFoot(view:LiteraryView){
  const g=useGarden.getState();
  if(!readableSights(g.spoilerLimit).includes(view)||!g.data?.manifest.places.some(p=>p.id===view.placeId)||
    g.tourState.status!=='idle'||useSimulation.getState().open||useCourt.getState().canvas.status==='unavailable')return;
  leaveCourt();
  closeBook();
  seekGarden(view.placeId);
}
export function nextSight(place:string,found:string[],limit:ReadingLimit){
  const allowed=readableSights(limit);
  const at=allowed.findIndex(s=>s.placeId===place);
  return [...allowed.slice(at+1),...allowed.slice(0,Math.max(0,at))].find(s=>!found.includes(s.placeId));
}

const names=new Set(sights.map(s=>s.placeId));
export function decodeSights(raw:string|null):string[]{
  if(!raw||raw.length>4096)return [];
  try{
    const seen=JSON.parse(raw);
    return Array.isArray(seen)?[...new Set<string>(seen.filter(id=>names.has(id)))]:[];
  }catch{return [];}
}
export const sightsKey='garden.sights.1';
function prior(){
  try{return decodeSights(localStorage.getItem(sightsKey));}
  catch{return [];}
}
// Keep the little index only. The WebGL photo stays in memory until the
// visitor saves or dismisses it. Do not put photos or IF histories in URLs.
export const useSights=create<{found:string[];temporary:boolean}>(()=>({found:prior(),temporary:false}));
export function markSight(view:LiteraryView,limit:ReadingLimit){
  if(limit!==null&&view.shot.chapter>limit||!sights.includes(view))return;
  const found=[...new Set([...useSights.getState().found,...prior(),view.placeId])];
  let temporary=false;
  try{localStorage.setItem(sightsKey,JSON.stringify(found));}catch{temporary=true;}
  useSights.setState({found,temporary});
}
