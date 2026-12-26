import {applySeasonSurface} from './seasonMaterials';
import {shadeOrnaments} from './yardSurfaces';
import BambooWindows from './BambooWindows';
import {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {useSunwenLayer,type LayerProps} from '../loading/useSunwenLayer';
import {useGarden} from '../state/store';

/** Modeled windows, porticoes and supplementary scenery from the saved master. */
export default function SunwenArchitecture(props:LayerProps){
 const {distant,local,replacement}=useSunwenLayer('architecture',props);
 const bambooOrigin=useGarden(s=>s.data?.manifest.places.find(p=>p.id==='xiaoxiangguan')?.position);
 const selected=useGarden(s=>s.selectedPlaceId),night=useGarden(s=>s.timeOfDay==='night');
 const inside=useGarden(s=>s.cutaway&&!!s.hotspotId?.endsWith('-study'));
 useLayoutEffect(()=>{
  for(const scene of [distant,local])scene?.traverse(o=>{
   if(!(o instanceof THREE.BatchedMesh))return;
   const material=o.material as THREE.MeshStandardMaterial,role=material.userData.architecturalRole;
   const roof=['roof','tile','ridge'].includes(role);
   if(!material.userData.seasonFinished){
    shadeOrnaments(material);
    applySeasonSurface(material);material.userData.seasonFinished=true;material.needsUpdate=true;
   }
   for(const [i,id] of (o.userData.batchPlaceIds as (string|null)[]).entries()){
    const replaced=scene===distant&&id===replacement;
    o.setVisibleAt(i,!replaced&&!(inside&&roof&&id===selected));
   }
   if(role==='paper'){material.emissive.set('#ffd4a0');material.emissiveIntensity=night?.25:0}
  });
 },[distant,local,replacement,selected,inside,night]);
 return <><primitive object={distant}/>{local&&<primitive object={local}/>}
  {replacement==='xiaoxiangguan'&&bambooOrigin&&<BambooWindows origin={bambooOrigin}/>}
 </>;
}
