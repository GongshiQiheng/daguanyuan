import {useEffect,useLayoutEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import {DoubleSide,MeshStandardMaterial} from 'three';
import type {ScenePlace} from '../data/types';
import {courtGarden} from './courtGarden';
import {weatherStones,gardenFloor} from './gardenFloor';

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
  const m=useMemo(()=>{
    const m=new MeshStandardMaterial({name:'gardenstone',side:DoubleSide,vertexColors:true,roughness:.875});
    weatherStones(m);return m;
  },[]);
  useEffect(()=>()=>g.dispose(),[g]);
  useEffect(()=>()=>m.dispose(),[m]);
  const gl=useThree(s=>s.gl),invalidate=useThree(s=>s.invalidate);
  useLayoutEffect(()=>{
    gl.shadowMap.needsUpdate=true;invalidate();
    return ()=>{gl.shadowMap.needsUpdate=true};
  },[gl,g,invalidate]);
  return <group name={'garden-border-'+place.id} position={place.position}>
    <mesh castShadow receiveShadow geometry={g} material={m}/>
    {(place.id==='aojingxiguan'||place.id==='xiaoxiangguan')&&<Ground id={place.id}/>}
  </group>;
}
