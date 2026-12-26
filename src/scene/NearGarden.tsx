import {useEffect,useMemo} from 'react';
import type {ScenePlace} from '../data/types';
import {courtGarden} from './courtGarden';
import {gardenFloor} from './gardenFloor';
import {GardenBorder} from './GardenBorder';

function Ground({id}:{id:string}){
  const m=useMemo(()=>gardenFloor(id),[id]);
  useEffect(()=>()=>m.dispose(),[m]);
  const reeds=id==='aojingxiguan';
  return <mesh material={m} position={reeds?[0,.0254,5.72]:[0,.0799,5.13]} renderOrder={-2}
      receiveShadow rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={reeds?[18,3.73]:[14,10]}/>
  </mesh>;
}

/** Additional geometry only for the selected courtyard. All plants and
 * stones in its near border share one draw call, including on a phone. */
export default function NearGarden({place,compact}:{place:ScenePlace;compact:boolean}){
  const g=useMemo(()=>courtGarden(place.id,compact),[place.id,compact]);
  return <GardenBorder place={place} geometry={g}>
    {(place.id==='aojingxiguan'||place.id==='xiaoxiangguan')&&<Ground id={place.id}/>}
  </GardenBorder>;
}
