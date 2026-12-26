import {stageTextures} from './textureUpload';
import {openingTrees,CanopyLoader} from './arrivalMaps';
import {firstCanopy} from './groundResources';
import {bankTrees} from './GardenBanks';
import {memo,Suspense,useDeferredValue,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import type {Manifest} from '../data/types';
import {useGarden} from '../state/store';
import {useThree,useFrame,useLoader} from '@react-three/fiber';
import {finishMaterials} from './materials';
import {treeSurface} from './livingCrown';
import {groupTrees,nearTreeLimit,sameTrees,updateNearTrees,type Placement} from './treeBatches';
import {shelterUniforms} from './gardenShelter';
import {tintCanopy,type GardenSeason} from './seasonMaterials';
import aesthetics from '../../config/garden.sunwen.json';
const speciesNames=aesthetics.planting.species;
// Keep the planted city tree locations, timber trunks and solid inner crowns.
// Reuse the current atlas batches to soften the geometric outer silhouettes.
export function streetCrowns(rows:readonly number[][]):Placement[]{
 return rows.map(([x,y,z,rotation,sx,sy,sz],i)=>({
 position:[x,y,z],rotation,
 scale:[sx*1.48,sy*1.38,sz*1.48],
 species:[0,1,2,0,4][i%5],
 }));
}
/** Camera-facing tree impostors are an overview LOD of the actual authored mesh.
 * Architecture, terrain, foreground planting and nearby crowns remain 3D.
 */
type DistantProps={points:Placement[];map:THREE.Texture;species:number;season:GardenSeason;capacity:number};
const DistantGrove=memo(function DistantGrove({points,map,species,season,capacity}:DistantProps){
 const night=useGarden(s=>s.timeOfDay==='night'),last=useRef(Number.NaN);
 const {camera,invalidate}=useThree();
 const previousRotation=useRef(new THREE.Quaternion()),direction=useMemo(()=>new THREE.Vector3(),[]);
 const view=useMemo(()=>({value:new THREE.Vector2()}),[]);
 const basis=useMemo(()=>({value:new THREE.Matrix3()}),[]);
 const mesh=useMemo(()=>{
  const material=new THREE.MeshBasicMaterial({alphaTest:.27,alphaToCoverage:true,side:THREE.DoubleSide,fog:true,toneMapped:false});
  material.onBeforeCompile=shader=>{
   shader.uniforms.uCrownView=view;
   shader.uniforms.uCrownBasis=basis;
   shader.uniforms.uCrownRow={value:new THREE.Vector2(speciesNames.length-1-species,1/speciesNames.length)};
   shader.uniforms.gardenLightSlope=shelterUniforms.gardenLightSlope;
   // One batch per species. Pick the nearest azimuth of the same planted
   // tree instead of changing the image when a neighbour enters the LOD.
   shader.vertexShader=`
attribute float crownTurn;
uniform vec2 uCrownView;
uniform mat3 uCrownBasis;
uniform vec2 uCrownRow;
uniform vec4 gardenLightSlope;
varying vec2 vCrownLight;
`+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
float quadrant=mod(floor(uCrownView.x-crownTurn+.5),4.);
vMapUv=(uv+vec2(mix(quadrant,4.,uCrownView.y),uCrownRow.x))*vec2(.2,uCrownRow.y);
vec3 keyRay=mat3(viewMatrix)*normalize(vec3(-gardenLightSlope.x,1.,-gardenLightSlope.y));
vCrownLight=vec2(uv.y,dot(uv-.5,keyRay.xy*vec2(1.55,1.05))+.21*keyRay.z);`)
    .replace('#include <project_vertex>',`
// Preserve the atlas camera's root anchor. Use the same garden camera basis
// in the lake's mirrored pass so the reflection stays attached to the tree.
vec3 sizeTree=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
vec3 rootTree=instanceMatrix[3].xyz;
rootTree.y+=uCrownView.y*2.5*sizeTree.y;
vec2 card=transformed.xy*vec2(sizeTree.x,mix(sizeTree.y,sizeTree.z,uCrownView.y));
card.y+=(1.-uCrownView.y)*(2.5*24./26.)*sizeTree.y;
vec4 mvPosition=modelViewMatrix*vec4(rootTree+uCrownBasis*vec3(card,0.),1.);
gl_Position=projectionMatrix*mvPosition;`);
   shader.fragmentShader='#define GARDEN_CROWN\nvarying vec2 vCrownLight;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
float openSky=smoothstep(.21,.91,vCrownLight.x);
float key=smoothstep(-.46,.51,vCrownLight.y);
diffuseColor.rgb*=mix(vec3(.42,.51,.57),vec3(1.08,1.04,.89),openSky);
diffuseColor.rgb*=mix(vec3(.70,.80,.87),vec3(1.22,1.13,.99),key);`);
  };
  material.customProgramCacheKey=()=>'garden-crown-row';
  tintCanopy(material,season,species);
  const face=new THREE.PlaneGeometry(6.25,6.25);
  // Reserve one slot per authored tree of this species. Moving a tree to
  // the near layer changes the draw count without reallocating the mesh.
  face.setAttribute('crownTurn',new THREE.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(THREE.DynamicDrawUsage));
  const m=new THREE.InstancedMesh(face,material,capacity);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.name='Tree silhouette LOD — rendered from the 3D source';m.frustumCulled=false;
  return m;
 },[capacity,season,species,view,basis]);
 // Resolution changes keep geometry, shader programs and all tree matrices.
 useLayoutEffect(()=>{mesh.material.map=map;invalidate()},[mesh,map,invalidate]);
 useLayoutEffect(()=>{
  mesh.count=points.length;
  mesh.visible=points.length>0;
  if(!mesh.visible){invalidate();return}
  const color=new THREE.Color(),matrix=new THREE.Matrix4();
  const turns=mesh.geometry.getAttribute('crownTurn');
  for(const [i,p] of points.entries()){
   matrix.makeScale(...p.scale).setPosition(...p.position);
   mesh.setMatrixAt(i,matrix);
   turns.setX(i,p.rotation/(Math.PI/2));
   const tint=(Math.round(p.position[0]*7+p.position[2]*11)%5+5)%5;
   const leafy=species<5;
   mesh.setColorAt(i,color.setRGB(.88+tint*.045,.89+tint*.027,(leafy?.69:.9)+tint*.025));
  }
  turns.needsUpdate=true;
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  last.current=Number.NaN;invalidate();
 },[points,mesh,invalidate,species]);
 useEffect(()=>{mesh.material.color.set(night?'#8097a7':'#ffffff');invalidate()},[mesh,night,invalidate]);
 useEffect(()=>()=>{mesh.geometry.dispose();mesh.material.dispose();mesh.dispose()},[mesh]);
 useFrame(()=>{
  if(!mesh.visible)return;
  if(Number.isFinite(last.current)&&Math.abs(previousRotation.current.dot(camera.quaternion))>.999995)return;
  camera.getWorldDirection(direction);const overhead=Math.abs(direction.y)>.78;
  const azimuth=Math.atan2(-direction.x,-direction.z)/(Math.PI/2);
  view.value.set(azimuth,Number(overhead));
  // Orbiting updates one uniform instead of rewriting every tree matrix.
  basis.value.setFromMatrix4(camera.matrixWorld);
  last.current=1;previousRotation.current.copy(camera.quaternion);
 });
 return <primitive object={mesh}/>;
},(a,b)=>a.capacity===b.capacity&&a.map===b.map&&a.species===b.species&&a.season===b.season&&sameTrees(a.points,b.points));

type GroveProps={points:Placement[];detail:boolean;species:number};
function Grove({points,detail,species}:GroveProps){
 const {gl,invalidate}=useThree();
 const gltf=useGLTF(import.meta.env.BASE_URL+'models/vegetation/'+speciesNames[species]+'.glb');
 // Camera sampling changes the placement list frequently. Retain the same
 // mesh buffers and material programs while a species stays in view.
 const meshes=useMemo(()=>{
  gltf.scene.updateMatrixWorld(true);
  const result:THREE.InstancedMesh[]=[];
  gltf.scene.traverse(o=>{
   if(!(o instanceof THREE.Mesh))return;
   const geometry=o.geometry.clone();
   geometry.applyMatrix4(o.matrixWorld);
   const material=(Array.isArray(o.material)?o.material:[o.material]).map(source=>{
    const m=source.clone();
    if(m instanceof THREE.MeshStandardMaterial)treeSurface(geometry,m,species);
    return m;
   });
   const mesh=new THREE.InstancedMesh(geometry,material.length===1?material[0]:material,nearTreeLimit);
   mesh.name='Living tree canopy';
   mesh.userData.lod='near';
   mesh.receiveShadow=true;
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   finishMaterials(mesh);result.push(mesh);
  });
  return result;
 },[gltf,species]);
 useLayoutEffect(()=>{
  if(updateNearTrees(meshes,points,detail))gl.shadowMap.needsUpdate=true;
  invalidate();
 },[points,meshes,gl,invalidate,detail]);
 useEffect(()=>()=>{for(const m of meshes){
  m.geometry.dispose();
  for(const material of Array.isArray(m.material)?m.material:[m.material])material.dispose();
  m.dispose();
 }},[meshes]);
 return <group>{meshes.map(m=><primitive object={m} key={m.uuid}/>)}</group>;
}

// Load a species on its first close-up only. A brief exit from the near
// range hides its instances, preserving the shaped bark and leaf buffers
// until LivingTrees unmounts. There is at most one grove per species.
const NearGrove=memo(function NearGrove(props:GroveProps){
 const [prepared,retain]=useState(false);
 const active=props.points.length>0;
 useEffect(()=>{if(active)retain(true)},[active]);
 return active||prepared?<Grove {...props}/>:null;
},(a,b)=>a.detail===b.detail&&a.species===b.species&&sameTrees(a.points,b.points));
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
export default function LivingTrees({manifest,streetTrees,onReady,coarse=false,refine=true,suspendNear=false,season='summer'}:{manifest:Manifest;streetTrees:number[][];season?:GardenSeason;onReady?:(ready:boolean)=>void;coarse?:boolean;refine?:boolean;suspendNear?:boolean}){
 const cityCrowns=useMemo(()=>streetCrowns(streetTrees),[streetTrees]);
 const selected=useGarden(s=>s.selectedPlaceId),quality=useGarden(s=>s.qualityLevel),interior=useGarden(s=>!!s.hotspotId?.endsWith('-study')&&!s.cutaway),closeView=useGarden(s=>s.closeView),{camera,size}=useThree();
 // Keep the current atlas visible until its replacement arrives. A new
 // near-tree boundary must also use that ready atlas for its fallback; a
 // second suspended fallback would briefly hide the whole forest.
 const opened=useGarden(s=>s.loaded);
 const url=useDeferredValue(coarse?opened&&refine?firstCanopy:openingTrees:import.meta.env.BASE_URL+`textures/vegetation/canopy-atlas${quality==='low'?'-low':''}.webp`);
 // Only the sRGB view should enter WebGL. useTexture also preuploads its
 // source, creating a second full atlas with a different colour space.
 const atlas=useLoader(CanopyLoader,url);
 const candidate=useMemo(()=>{
  const t=atlas.clone();t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
  return t;
 },[atlas]);
 const gl=useThree(s=>s.gl);
 const [map,show]=useState(candidate);
 useEffect(()=>{
  if(candidate===map)return;
  return stageTextures(gl,[candidate],()=>show(candidate));
 },[candidate,gl,map]);
 useEffect(()=>{onReady?.(true)},[onReady,map]);
 useEffect(()=>()=>map.dispose(),[map]);
 const [eye,setEye]=useState(()=>camera.position.clone()),sample=useMemo(treeEyeSampler,[]);
 useFrame(()=>{const next=sample(eye,camera.position,!!selected);if(next)setEye(next)});
 const planted=useMemo(()=>(manifest.vegetation??[]).concat(bankTrees),[manifest]);
 const groups=useMemo(()=>{
  const p=manifest.places.find(p=>p.id===selected);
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
  const offset=new THREE.Vector3(),projected=new THREE.Vector3();
  const limit=coarse||suspendNear?0:quality==='high'?(p?nearTreeLimit:6):(p?3:0);
  return groupTrees(planted,cityCrowns,speciesNames.length,eye,p?.position,limit,tree=>{
   if(!aim)return true;
   if(interior&&p&&Math.hypot(tree.position[0]-p.position[0],tree.position[2]-p.position[2])<12)return false;
   offset.fromArray(tree.position);
   offset.y+=2.7*tree.scale[1];
   const ahead=offset.sub(eye).dot(aim);
   if(courtyardScreen&&ahead>0&&ahead<length+2){
    const v=projected.copy(offset).add(eye).project(camera),radius=3.2*Math.max(...tree.scale)*camera.projectionMatrix.elements[5]/Math.max(1,offset.length());
    if(v.x+radius>courtyardScreen.min.x&&v.x-radius<courtyardScreen.max.x&&v.y+radius>courtyardScreen.min.y&&v.y-radius<courtyardScreen.max.y)return false;
   }
   return ahead<0||ahead>length+2||offset.addScaledVector(aim,-ahead).length()>3.1*tree.scale[0]+2;
  });
 },[manifest,planted,selected,quality,eye,interior,closeView,camera,size.width,coarse,suspendNear,cityCrowns]);
 return <>
  {groups.far.map((points,s)=><DistantGrove season={season} key={s} species={s} points={points} capacity={groups.capacity[s]} map={map}/>)}
  {groups.near.map((points,s)=><Suspense key={s}
    fallback={points.length?<DistantGrove points={points} capacity={nearTreeLimit} season={season} species={s} map={map}/>:null}>
   <NearGrove species={s} points={points} detail={quality==='high'}/>
  </Suspense>)}
 </>;
}
