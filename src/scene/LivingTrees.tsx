import {bankTrees} from './GardenBanks';
import {Suspense,useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {useGLTF,useTexture} from '@react-three/drei';
import * as THREE from 'three';
import type {Manifest} from '../data/types';
import {useGarden} from '../state/store';
import {useThree,useFrame} from '@react-three/fiber';
import {finishMaterials} from './materials';
import {tintCanopy,type GardenSeason} from './seasonMaterials';
import aesthetics from '../../config/garden.sunwen.json';
import {placements} from '../../config/urban-instances-fast.json';
const speciesNames=aesthetics.planting.species;
type Placement={position:[number,number,number];scale:[number,number,number];rotation:number;species?:number;placeId?:string|null};
// Keep the planted city tree locations, timber trunks and solid inner crowns.
// Reuse the current atlas batches to soften the geometric outer silhouettes.
const cityCrowns:Placement[]=placements.tree.map(([x,y,z,rotation,sx,sy,sz],i)=>({
 position:[x,y,z],rotation,
 scale:[sx*1.48,sy*1.38,sz*1.48],
 species:[0,1,2,0,4][i%5],
}));
/** Camera-facing tree impostors are an overview LOD of the actual authored mesh.
 * Architecture, terrain, foreground planting and nearby crowns remain 3D.
 */
function DistantGrove({points,onReady,variant=0,species=0,coarse=false,season}:{points:Placement[];onReady?:(ready:boolean)=>void;variant?:number;species?:number;coarse?:boolean;season:GardenSeason}){
 const quality=useGarden(s=>s.qualityLevel);
 const url=useDeferredValue(import.meta.env.BASE_URL+`textures/vegetation/canopy-atlas${coarse?'-fast':quality==='low'?'-low':''}.webp`);
 const atlas=useTexture(url);
 const map=useMemo(()=>{const t=atlas.clone();t.colorSpace=THREE.SRGBColorSpace;t.repeat.set(1/5,1/speciesNames.length);t.offset.set(variant/5,(speciesNames.length-1-species)/speciesNames.length);t.needsUpdate=true;return t},[atlas,variant,species]);
 const night=useGarden(s=>s.timeOfDay==='night'),last=useRef(Number.NaN);
 const {camera,invalidate}=useThree();
 const dummy=useMemo(()=>new THREE.Object3D(),[]),previousRotation=useRef(new THREE.Quaternion()),direction=useMemo(()=>new THREE.Vector3(),[]),cameraUp=useMemo(()=>new THREE.Vector3(),[]);
 const mesh=useMemo(()=>{
  const material=new THREE.MeshBasicMaterial({map,alphaTest:.34,side:THREE.DoubleSide,fog:true,toneMapped:false});
  material.onBeforeCompile=shader=>{
   shader.vertexShader='varying float vCrownHeight;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvCrownHeight=uv.y;');
   shader.fragmentShader='varying float vCrownHeight;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
float openSky=smoothstep(.20,.94,vCrownHeight);
diffuseColor.rgb*=mix(vec3(.52,.59,.66),vec3(1.08,1.03,.84),openSky);`);
  };
  material.customProgramCacheKey=()=>'garden-crown-height';
  tintCanopy(material,season,species);
  const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(6.25,6.25),material,points.length);
  m.name='Tree silhouette LOD — rendered from the 3D source';m.frustumCulled=false;
  return m;
 },[map,points.length,season,species]);
 useEffect(()=>{
  const color=new THREE.Color();
  for(const [i,p] of points.entries()){
   const tint=(Math.round(p.position[0]*7+p.position[2]*11)%5+5)%5;
   const leafy=species<5;
   mesh.setColorAt(i,color.setRGB(.88+tint*.045,.89+tint*.027,(leafy?.69:.9)+tint*.025));
  }
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  last.current=Number.NaN;invalidate();
 },[points,mesh,invalidate,species]);
 useEffect(()=>{onReady?.(true)},[onReady,map]);
 useEffect(()=>{mesh.material.color.set(night?'#8097a7':'#ffffff');invalidate()},[mesh,night,invalidate]);
 useEffect(()=>()=>{mesh.geometry.dispose();mesh.material.dispose();mesh.dispose()},[mesh]);
 useEffect(()=>()=>map.dispose(),[map]);
 useFrame(()=>{
  if(Number.isFinite(last.current)&&Math.abs(previousRotation.current.dot(camera.quaternion))>.999995)return;
  camera.getWorldDirection(direction);const overhead=Math.abs(direction.y)>.78;
  const azimuth=((Math.round(Math.atan2(direction.x,direction.z)/(Math.PI/2))+variant)%4+4)%4;
  map.offset.x=(overhead?4:azimuth)/5;
  cameraUp.set(0,1,0).applyQuaternion(camera.quaternion);
  for(const [i,p]of points.entries()){
   dummy.position.fromArray(p.position);
   // The source camera targets z=2.5 from [0,-24,10] (or the top view).
   // Anchor its projected root to the planted point at every camera pitch.
   dummy.position.addScaledVector(cameraUp,(overhead?2.5*.01/26:2.5*24/26)*p.scale[1]);
   dummy.scale.set(p.scale[0],overhead?p.scale[2]:p.scale[1],1);dummy.quaternion.copy(camera.quaternion);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;last.current=1;previousRotation.current.copy(camera.quaternion);
 });
 return <primitive object={mesh}/>;
}
function Grove({points,detail,species,season,lod='near'}:{points:Placement[];detail:boolean;species:number;season:GardenSeason;lod?:'near'|'middle'}){
 const {gl,invalidate}=useThree();
 const gltf=useGLTF(import.meta.env.BASE_URL+'models/vegetation/'+(lod==='middle'?'broadleaf-low':speciesNames[species])+'.glb');
 const meshes=useMemo(()=>{gltf.scene.updateMatrixWorld(true);const result:THREE.InstancedMesh[]=[];const dummy=new THREE.Object3D();gltf.scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const geometry=o.geometry.clone();geometry.applyMatrix4(o.matrixWorld);const material=(Array.isArray(o.material)?o.material:[o.material]).map(source=>{const m=source.clone();if(m instanceof THREE.MeshStandardMaterial&&/leaves|twig/.test(m.name)){m.alphaTest=.35;m.transparent=false;m.side=THREE.DoubleSide;tintCanopy(m,season,species)}return m});const m=new THREE.InstancedMesh(geometry,material.length===1?material[0]:material,points.length);m.name=lod==='middle'?'Living tree middle LOD':'Living tree canopy';m.userData.lod=lod;m.userData.ownsMaterial=true;m.castShadow=detail;m.receiveShadow=true;for(const [i,p] of points.entries()){dummy.position.fromArray(p.position);dummy.scale.fromArray(p.scale);dummy.rotation.set(0,p.rotation,0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)}m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();result.push(m)});return result},[gltf,points,detail,lod,season,species]);
 useEffect(()=>()=>{for(const m of meshes){m.geometry.dispose();if(m.userData.ownsMaterial){for(const material of Array.isArray(m.material)?m.material:[m.material])material.dispose()}m.dispose()}},[meshes]);
 useEffect(()=>{for(const m of meshes)finishMaterials(m);gl.shadowMap.needsUpdate=true;invalidate()},[meshes,gl,invalidate]);
 return <group>{meshes.map(m=><primitive object={m} key={m.uuid}/>)}</group>;
}
// R3F restarts its clock whenever the replay pauses/resumes the garden.
// Use monotonic time for sampling across those changes, even on a demand frame.
export function treeEyeSampler(){
 let sampled=-Infinity;
 return (eye:THREE.Vector3,position:THREE.Vector3,near:boolean)=>{
  const now=performance.now();
  if(now-sampled<300||position.distanceToSquared(eye)<=(near?4:144))return;
  sampled=now;
  return position.clone();
 };
}
export default function LivingTrees({manifest,onReady,coarse=false,suspendNear=false,season='summer'}:{manifest:Manifest;season?:GardenSeason;onReady?:(ready:boolean)=>void;coarse?:boolean;suspendNear?:boolean}){
 const selected=useGarden(s=>s.selectedPlaceId),quality=useGarden(s=>s.qualityLevel),interior=useGarden(s=>!!s.hotspotId?.endsWith('-study')&&!s.cutaway),closeView=useGarden(s=>s.closeView),{camera,size}=useThree();
 const [eye,setEye]=useState(()=>camera.position.clone()),sample=useMemo(treeEyeSampler,[]);
 useFrame(()=>{const next=sample(eye,camera.position,!!selected);if(next)setEye(next)});
 const groups=useMemo(()=>{
  const planted=((manifest.vegetation??[]) as Placement[]).concat(bankTrees),p=manifest.places.find(p=>p.id===selected);
  const aim=p?new THREE.Vector3(...p.cameraTarget).sub(eye):null,length=aim?.length()??0;aim?.normalize();
  let courtyardScreen:THREE.Box2|null=null;
  if(p&&size.width<601&&!closeView&&!interior){
   courtyardScreen=new THREE.Box2();
   for(const x of [p.boundingBox.min[0],p.boundingBox.max[0]])for(const y of [p.boundingBox.min[1],p.boundingBox.max[1]])for(const z of [p.boundingBox.min[2],p.boundingBox.max[2]]){
    const v=new THREE.Vector3(x,y,z).project(camera);courtyardScreen.expandByPoint(new THREE.Vector2(v.x,v.y));
   }
   courtyardScreen.expandByScalar(.025);
  }
  // During an architectural inspection, lift only crowns that cross the view
  // corridor. The planted master and all landscape coordinates stay intact.
  const points=planted.filter(tree=>{
   if(!aim)return true;
   if(interior&&p&&Math.hypot(tree.position[0]-p.position[0],tree.position[2]-p.position[2])<12)return false;
   const offset=new THREE.Vector3(...tree.position).add(new THREE.Vector3(0,2.7*tree.scale[1],0)).sub(eye),ahead=offset.dot(aim);
   if(courtyardScreen&&ahead>0&&ahead<length+2){
    const v=offset.clone().add(eye).project(camera),radius=3.2*Math.max(...tree.scale)*camera.projectionMatrix.elements[5]/Math.max(1,offset.length());
    if(v.x+radius>courtyardScreen.min.x&&v.x-radius<courtyardScreen.max.x&&v.y+radius>courtyardScreen.min.y&&v.y-radius<courtyardScreen.max.y)return false;
   }
   return ahead<0||ahead>length+2||offset.addScaledVector(aim,-ahead).length()>3.1*tree.scale[0]+2;
  });
  const distance=(x:Placement)=>Math.hypot(x.position[0]-eye.x,x.position[1]-eye.y,x.position[2]-eye.z)/x.scale[1];
  const close=(x:Placement)=>(quality==='high'||!!p)&&(distance(x)<38||(p&&Math.hypot(x.position[0]-p.position[0],x.position[2]-p.position[2])<21));
  const near=points.filter(close).sort((a,b)=>distance(a)-distance(b)).slice(0,coarse||suspendNear?0:quality==='high'?(p?16:6):(p?3:0)),chosen=new Set(near);
  const middle:Placement[]=[];
  for(const point of middle)chosen.add(point);
  const far=points.filter(x=>!chosen.has(x)).concat(cityCrowns);
  return {middle,near:Array.from({length:speciesNames.length},(_,s)=>near.filter(x=>(x.species??0)===s)),far:Array.from({length:speciesNames.length*2},(_,v)=>far.filter((x,i)=>(x.species??0)===Math.floor(v/2)&&i%2===v%2))};
 },[manifest,selected,quality,eye,interior,closeView,camera,size.width,coarse,suspendNear]);
 return <>{groups.middle.length>0&&<Suspense fallback={null}><Grove season={season} points={groups.middle} species={0} detail={false} lod="middle"/></Suspense>}{groups.far.map((points,v)=><DistantGrove season={season} key={v} variant={v%2} species={Math.floor(v/2)} points={points} onReady={onReady} coarse={coarse}/>)}{groups.near.map((points,s)=>points.length>0&&<Suspense key={s} fallback={<DistantGrove points={points} season={season} species={s} coarse={coarse}/>}><Grove season={season} species={s} points={points} detail={quality==='high'}/></Suspense>)}</>;
}
