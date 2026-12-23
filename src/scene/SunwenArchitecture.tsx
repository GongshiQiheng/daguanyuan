import {applySeasonSurface} from './seasonMaterials';
import BambooWindows from './BambooWindows';
import {useLayoutEffect,useMemo,useRef} from 'react';
import {Html} from '@react-three/drei';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {useSunwenLayer,type LayerProps} from '../loading/useSunwenLayer';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/store';
import type {ArchitecturalScene} from '../data/types';

function SceneryLabel({place,chosen}:{place:ArchitecturalScene;chosen:boolean}){
 const button=useRef<HTMLButtonElement>(null),{camera,size}=useThree();
 const position=useMemo(()=>new THREE.Vector3(place.position[0],place.position[1]+place.height+1.6,place.position[2]),[place]);
 useFrame(()=>{if(!button.current)return;const p=position.clone().project(camera);button.current.style.visibility=p.z<1&&Math.abs(p.x)<(size.width<601?.74:.91)&&p.y<.70&&p.y>-.64?'visible':'hidden'});
 return <Html position={position.toArray()} center zIndexRange={[12,0]}><button ref={button} className={'place-label '+(chosen?'selected':'')} title={place.character} aria-label={'观赏'+place.name} onClick={()=>useGarden.getState().focusArchitecture(place.id)}><span>景</span>{place.name}</button></Html>;
}

/** Modeled windows, porticoes and supplementary scenery from the saved master. */
export default function SunwenArchitecture(props:LayerProps){
 const {distant,local,replacement}=useSunwenLayer('architecture',props);
 const bambooOrigin=useGarden(s=>s.data?.manifest.places.find(p=>p.id==='xiaoxiangguan')?.position);
 const selected=useGarden(s=>s.selectedPlaceId),focus=useGarden(s=>s.architecturalFocusId),labels=useGarden(s=>s.labels),night=useGarden(s=>s.timeOfDay==='night');
 const inside=useGarden(s=>s.cutaway&&!!s.hotspotId?.endsWith('-study'));
 const scenes=useGarden(s=>s.data?.manifest.architecturalScenes),simulation=useSimulation(s=>s.open);
 useLayoutEffect(()=>{
  for(const scene of [distant,local])scene?.traverse(o=>{
   if(!(o instanceof THREE.BatchedMesh))return;
   const material=o.material as THREE.MeshStandardMaterial,role=material.userData.architecturalRole;
   const roof=['roof','tile','ridge'].includes(role);
   if(roof&&!material.userData.seasonFinished){applySeasonSurface(material);material.userData.seasonFinished=true;material.needsUpdate=true;}
   for(const [i,id] of (o.userData.batchPlaceIds as (string|null)[]).entries()){
    const replaced=scene===distant&&id===replacement;
    o.setVisibleAt(i,!replaced&&!(inside&&roof&&id===selected));
   }
   if(role==='paper'){material.emissive.set('#ffd4a0');material.emissiveIntensity=night?.25:0}
  });
 },[distant,local,replacement,selected,inside,night]);
 return <><primitive object={distant}/>{local&&<primitive object={local}/>}
  {replacement==='xiaoxiangguan'&&bambooOrigin&&<BambooWindows origin={bambooOrigin}/>}
  {labels&&!selected&&!simulation&&scenes?.filter(p=>!focus||focus===p.id).map(place=><SceneryLabel key={place.id} place={place} chosen={focus===place.id}/>)}
 </>;
}
