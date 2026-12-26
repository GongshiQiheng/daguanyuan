import type {Repertory,RepertoryScene} from './data';
import {stagePlan} from './stagePlan';
import {costume} from './staging';

// Only the display names are authored here. The filtered scenes determine
// which outfits actually exist for this reader and the precise entrances.
const names:Record<string,string>={
  'baoyu-formal':'金冠绣服','baoyu-home':'居家换装','baoyu-snow':'雪中披毡',
  'daiyu-early':'初进荣府','xiangling-early':'双鬟小像','zhenshiyin-dao':'草庐道者',
  'jialian-ceremony':'五更素服','youerjie-ceremony':'簪花新衣',
  'baoqin-winter':'金翠凫靥裘','daiyu-winter':'红羽纱鹤氅','xiangyun-winter':'秋香短袄','baochai-winter':'莲青斗纹鹤氅',
};
export type Appearance={key:string;label:string;scene:RepertoryScene;index:number};
export function wardrobe(data:Pick<Repertory,'scenes'|'characters'>,id:string,compact=true):Appearance[]{
  const models=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
  if(!models.has(id))return [];
  const seen=new Map<string,Appearance>();
  for(const s of data.scenes){
    s.beats.forEach((beat,index)=>{
      if(!beat.actors.some(a=>a.id===id))return;
      if(!stagePlan(s,beat,models,compact)?.visible.some(a=>a.id===id))return;
      const key=costume(s,beat.id,id);
      if(!seen.has(key))seen.set(key,{key,label:names[key]??'常服',scene:s,index});
    });
  }
  return [...seen.values()].sort((a,b)=>Number(b.key===id)-Number(a.key===id));
}
