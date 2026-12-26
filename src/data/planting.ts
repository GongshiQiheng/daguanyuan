import type {SeasonalPlant} from '../scene/seasonPlanting';
import type {Manifest} from './types';

export type NearBeds=Required<Pick<Manifest,'groundCover'|'understory'|'sunwenPlanting'>>;
type PlantingIndex={
  atlas:[number,number][];
  seasons:Record<'spring'|'autumn'|'winter',SeasonalPlant[]>;
  counts:Record<keyof NearBeds,number>;
};
export type OpeningManifest=Manifest&{plantingIndex?:PlantingIndex};

// Group like coordinates so the compressor can reuse their precision and
// ranges. The first element of each numeric column is its exact divisor.
export type PlacementColumns=Record<'x'|'y'|'z'|'scale'|'rotation',number[]>;
export type PackedBeds={
  version:1;
  groundCover:PlacementColumns;
  understory:PlacementColumns&{species:number[];placeId:(string|null)[]};
  sunwenPlanting:PlacementColumns&{kind:string[];placeId:(string|null)[]};
};
export function unpackBeds(beds:PackedBeds):NearBeds{
  if(beds.version!==1)throw Error('花木布置版本不符');
  const read=(c:number[],i:number)=>c[i]/c[0];
  function rows({x,y,z,scale,rotation}:PlacementColumns):NearBeds['groundCover']{
    for(const values of [x,y,z,scale,rotation]){
      if(!Array.isArray(values)||values.length!==x.length||!Number.isSafeInteger(values[0])||
          values[0]<1||!values.every(Number.isFinite))throw Error('花木位置数据不完整');
    }
    return Array.from({length:x.length-1},(_,index)=>{
      const i=index+1;
      return {position:[read(x,i),read(y,i),read(z,i)],scale:read(scale,i),rotation:read(rotation,i)};
    });
  }
  const {groundCover,understory,sunwenPlanting}=beds;
  if(understory.species.length!==understory.x.length-1||understory.placeId.length!==understory.species.length||
     sunwenPlanting.kind.length!==sunwenPlanting.x.length-1||sunwenPlanting.placeId.length!==sunwenPlanting.kind.length)
    throw Error('花木种类数据不完整');
  const location=(placeId:string|null)=>placeId===null?{}:{placeId};
  return {
    groundCover:rows(groundCover),
    understory:rows(understory).map((p,i)=>({...p,species:understory.species[i],...location(understory.placeId[i])})),
    sunwenPlanting:rows(sunwenPlanting).map((p,i)=>({...p,kind:sunwenPlanting.kind[i],...location(sunwenPlanting.placeId[i])})),
  };
}

export function restoreBeds(opening:OpeningManifest,beds:Partial<NearBeds>):Manifest{
  const {plantingIndex,...manifest}=opening;
  if(!plantingIndex)return opening;
  for(const key of ['groundCover','understory','sunwenPlanting'] as const){
    const list=beds[key];
    if(!Array.isArray(list)||list.length!==plantingIndex.counts[key])throw Error('花木布置与当前园图不符');
  }
  return {...manifest,groundCover:beds.groundCover,understory:beds.understory,sunwenPlanting:beds.sunwenPlanting};
}
