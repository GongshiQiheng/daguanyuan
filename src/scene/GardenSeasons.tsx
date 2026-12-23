import {useSceneryMotion} from './useSceneryMotion';
import {courtSeconds,liveShot,useCourt} from '../repertory/court';
import {placementFor} from './sitePlacements';
import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import type {Manifest,Vec3} from '../data/types';
import {useGarden} from '../state/store';
import {gardenSeason,seasonIndex,type GardenSeason} from './seasonMaterials';
import {botanicalForm,seasonalPlants,type SeasonalPlant} from './seasonPlanting';

export type {GardenSeason};
type Props={manifest:Manifest;season:GardenSeason};
const labels={peach:'桃花',crabapple:'海棠',osmanthus:'丹桂',plum:'红梅',seedpod:'残荷'};

/** Keep stems, leaves and petal cups in one draw per prototype and distance. */
function Grove({plants,near}:{plants:SeasonalPlant[];near:boolean}){
 const material=useMemo(()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,side:THREE.DoubleSide}),[]);
 const geometry=useMemo(()=>botanicalForm(plants[0].kind,near),[plants,near]);
 const mesh=useMemo(()=>{
  const inst=new THREE.InstancedMesh(geometry,material,plants.length);
  inst.name=labels[plants[0].kind]+(near?' · 近景':' · 园景');
  const dummy=new THREE.Object3D();
  for(const [i,plant] of plants.entries()){
   dummy.position.fromArray(plant.position);dummy.scale.setScalar(plant.scale);dummy.rotation.y=plant.rotation;
   dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
  }
  inst.computeBoundingSphere();inst.castShadow=near;inst.receiveShadow=true;
  return inst;
 },[plants,geometry,material,near]);
 useEffect(()=>()=>{mesh.dispose();geometry.dispose();},[mesh,geometry]);
 useEffect(()=>()=>material.dispose(),[material]);
 return <primitive object={mesh}/>;
}

function Fall({trees,snow,origin,autumn,low}:{trees:SeasonalPlant[];snow:boolean;origin:Vec3;autumn:boolean;low:boolean}){
 const motion=useSceneryMotion(80),night=useGarden(s=>s.timeOfDay==='night');
 const elapsed=useRef(0);
 const count=snow?(low?340:850):trees.length*(low?12:25);
 const dummy=useMemo(()=>new THREE.Object3D(),[]);
 const mesh=useMemo(()=>{
  const geometry=snow?new THREE.OctahedronGeometry(.043):new THREE.CircleGeometry(autumn?.075:.062,5);
  const material=new THREE.MeshBasicMaterial({color:snow?'#f7fbff':autumn?'#df913b':'#ffc3d2',side:THREE.DoubleSide});
  if(night)material.color.multiplyScalar(.44);
  const inst=new THREE.InstancedMesh(geometry,material,count);
  inst.name=snow?'庭雪':autumn?'落叶':'落英';
  inst.frustumCulled=false;inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return inst;
 },[count,snow,autumn,night]);
 useEffect(()=>()=>{mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();},[mesh]);
 useFrame((_,delta)=>{
  if(motion&&!document.hidden)elapsed.current+=Math.min(delta,.15);
  const cast=useCourt.getState().cast;
  const t=cast?courtSeconds(cast):elapsed.current;
  for(let i=0;i<count;i++){
   // Seeded phases avoid popping on camera turns or palette changes.
   const f=(i*.618034+t*(snow?.073:.18)*(.9+.18*Math.sin(i*45)))%1;
   const a=i*2.39996,side=Math.sin(2*t+a);
   if(snow){
    const radius=30*Math.sqrt((i+.5)/count);
    dummy.position.set(origin[0]+Math.cos(a)*radius+f*2.7+side*.38,
     origin[1]+(1-f)*19,origin[2]+Math.sin(a)*radius+Math.cos(a+t)*.3);
   }else{
    const tree=trees[i%trees.length];
    dummy.position.fromArray(tree.position);
    dummy.position.x+=Math.cos(a)*1.08+f*.87+side*.25;
    dummy.position.z+=Math.sin(a)*1.07+Math.cos(a+t)*.28;
    dummy.position.y+=(1-f)*(2.1+.55*Math.cos(a*7))*tree.scale;
   }
   dummy.rotation.set(t+a,2.1*t,side+a);
   const scale=Math.min(1,f*16,(1-f)*14);
   dummy.scale.set(scale,scale*(snow?1:.65),scale);
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;
 });
 return <primitive object={mesh}/>;
}

export default function GardenSeasons({manifest,season}:Props){
 const selected=useGarden(s=>s.selectedPlaceId),low=useGarden(s=>s.qualityLevel==='low');
 const shot=useCourt(liveShot);
 const underRoof=shot&&placementFor(shot).indoor;
 const inside=useGarden(s=>s.hotspotId?.endsWith('-study')&&!s.cutaway);
 const {gl,invalidate}=useThree();
 const planting=useMemo(()=>seasonalPlants(manifest,season),[manifest,season]);
 const groups=useMemo(()=>{
  const rows=new Map<string,{plants:SeasonalPlant[];near:boolean}>();
  for(const p of planting){
   const near=selected===p.placeId&&(!low||p.kind!=='seedpod');
   const key=p.kind+'-'+near;
   const group=rows.get(key)??{plants:[],near};
   group.plants.push(p);rows.set(key,group);
  }
  return [...rows];
 },[planting,selected,low]);
 useLayoutEffect(()=>{
  gardenSeason.value=seasonIndex[season];gl.shadowMap.needsUpdate=true;invalidate();
  return()=>{gardenSeason.value=0;gl.shadowMap.needsUpdate=true;invalidate();};
 },[season,selected,low,gl,invalidate]);
 if(season==='summer')return null;
 const focus=manifest.places.find(p=>p.id===(selected??'daguanlou'));
 const trees=planting.filter(p=>p.placeId===focus?.id&&p.kind!=='seedpod');
 return <group name="四时花木 · 艺术设景">
  {groups.map(([key,props])=><Grove key={key} {...props}/>)}
  {!inside&&!underRoof&&focus&&(season==='winter'||trees.length>0)&&
   <Fall trees={trees} snow={season==='winter'} autumn={season==='autumn'} origin={focus.position} low={low}/>}
 </group>;
}
