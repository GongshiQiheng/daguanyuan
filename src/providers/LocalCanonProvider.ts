import { eventSchema, type CanonData, type CanonEvent, type Place, type Source } from '../data/types';
import {editionCatalogSchema} from '../data/editions';
import {fetchJson} from './fetchJson';
export class LocalCanonProvider {
 async load(signal?:AbortSignal):Promise<CanonData>{
  const files=['places','characters','events','sources','routes','relations','editionCatalog'];
  const values=await Promise.all([...files.map(n=>`data/${n}.json`),'scene-manifest.json'].map(p=>fetchJson(import.meta.env.BASE_URL+p,signal)));
  const data=Object.fromEntries([...files,'manifest'].map((n,i)=>[n,values[i]])) as unknown as CanonData;
  data.events=data.events.map(e=>eventSchema.parse(e));data.editionCatalog=editionCatalogSchema.parse(data.editionCatalog);return data;
 }
 // Use the latest cited passage for the whole paragraph, even for new
 // places. Earlier individual references may still be read independently.
 static placeDescription(place:Place,sources:Source[],limit:number|null){
  if(limit===null)return place.description;
  // The society opens in chapter 37. The later architectural references
  // for this room govern the feature cards, not the invitation to write.
  const reached=place.id==='qiushuangzhai'?limit>=37:
   place.sourceRefs.length>0&&place.sourceRefs.every(id=>sources.some(s=>s.id===id&&s.chapter<=limit));
  return reached?place.description:'此处为原著文学空间的设计再现。居住与情节资料将随阅读进度开放。';
 }
 static visibleEvents(events:CanonEvent[],limit:number|null){return events.filter(e=>e.reviewStatus==='source_checked'&&(limit===null||e.chapter<=limit))}
}
/** A future provider must return separately labelled generated records, never overwrite canon. */
export interface SimulationProvider { readonly contentType:'generated'; connect():Promise<void>; disconnect():void }
