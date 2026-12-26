import {Suspense,useLayoutEffect,useMemo,useRef} from 'react';
import {useGLTF} from '@react-three/drei';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import type {ScenePlace} from '../data/types';
import {prepareSurface} from './warmSurface';
import NightWitness from './NightWitness';
import VisitRoom from './VisitRoom';
import AppealRecord from '../repertory/RecordOffering';
import VisitTea from '../repertory/VisitTeaProps';
import FlowerSlope from './FlowerSlope';
import {RequiemProps} from '../repertory/RequiemProps';
import {ArticulatedActor} from '../repertory/ArticulatedActor';
import BambooCourtProps from './BambooCourtProps';
import PavilionWindow from './PavilionWindow';
import {GardenBorder} from './GardenBorder';
import {dicuiPond} from './dicuiPond';
import {PictureProps} from '../repertory/PictureProps';
import {CreekRock} from './CreekRockProp';
import {FestivalProps} from '../repertory/FestivalProps';
import {TowerProps} from '../repertory/TowerProps';
import {WinterProps} from '../repertory/WinterProps';
import {Crane} from '../repertory/WhiteCrane';
import {Flutter} from '../repertory/JadeButterfly';
import {Pebble} from '../repertory/StageObjects';
import {waterLevel} from './waterGeometry';
import {RenderGuard} from '../repertory/RenderGuard';
import {courtAssets,courtyardDoorURL,usesFurniture} from './courtAssets';
import {reserveStage,retryStage,setURL,useStageResource} from '../repertory/resources';
import {useCourt,type SiteCast,type SiteShot} from '../repertory/court';
import {placementFor,toGarden} from './sitePlacements';
import {TableEffects} from '../repertory/StageEffects';
import OldKerchiefs from '../repertory/KerchiefPair';
import {railingShot} from '../repertory/oldKerchiefs';
import {prepareSetPose} from '../repertory/setPose';
import {useGarden} from '../state/store';
import {Glow} from './Lamplight';
import {lanterns} from './teaLight';
import {gateOrchard} from './gateOrchard';
import {orchardFinish} from './gateBlossom';
import {paintCloseSurface} from './materials';
import {doorJoinery} from './moonGate';
import {moonFinish,silkFinish} from './moonFinish';
import InteriorDress from './InteriorDress';
import {CourtTea} from './CourtTea';
import {viewResources} from '../repertory/viewResources';

const movable=['desk','brush_rest','paperwork','poetry','timer','supper','chest_lid','lockbox','folds',
  'daybed','pillow','cell_service','ladder'];
// Carry only the named furniture and its animation across from the set.
// Doors, walls, ground and the room itself come from the garden model.
function Furnish({cast}:{cast:SiteCast}){
  const {score,phase}=cast;
  const url=setURL(score.set);
  const source=useGLTF(url,import.meta.env.BASE_URL+'draco/').scene;
  useStageResource(url,source,'set');
  const {root,update,dispose}=useMemo(()=>{
    const root=new THREE.Group(),resources=viewResources();
    for(const name of movable){
      const part=source.getObjectByName(name);
      if(!part)continue;
      const copy=part.clone(true);
      if(name==='ladder'){
        // The slope drops away west of the gate. Plant the ladder on
        // the eastern bank, with its top resting on the outer coping.
        copy.rotation.y=Math.PI;
        copy.scale.y=.885;
        copy.position.set(-2.65,-.531,-24.73);
      }
      root.add(copy);
    }
    resources.prepare(root);
    root.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=false;o.receiveShadow=true}});
    return {root,update:prepareSetPose(root),dispose:resources.dispose};
  },[source]);
  useLayoutEffect(()=>dispose,[dispose]);
  useFrame(()=>update(score,phase.current));
  return <>
    <primitive object={root} dispose={null}/>
    <TableEffects score={score} phase={phase}/>
  </>;
}

// Both sides of the same gate share the knocker and the pivot from the
// full performance. Its leaves open for the visitors in the next chapter.
function MoonGate({cast}:{cast:SiteCast}){
  const {score,phase}=cast;
  const locked=!cast.shot.fiction&&score.beat.id!=='part';
  const url=courtyardDoorURL,source=useGLTF(url,import.meta.env.BASE_URL+'draco/').scene;
  useStageResource(url,source,'set');
  const {door,pose,dispose}=useMemo(()=>{
    const door=new THREE.Group(),resources=viewResources();
    for(const name of ['gate_left','gate_right','bolt']){
      const leaf=source.getObjectByName(name);
      if(!leaf)throw Error('Missing gate leaf');
      const copy=leaf.clone(true);
      copy.traverse(o=>{if(o instanceof THREE.Mesh){
        o.castShadow=false;o.receiveShadow=true;
      }});
      door.add(copy);
    }
    resources.prepare(door);
    door.traverse(o=>{
      if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshStandardMaterial&&o.material.name==='cedar')paintCloseSurface(o.material);
    });
    return {door,pose:prepareSetPose(door),dispose:resources.dispose};
  },[source]);
  useLayoutEffect(()=>dispose,[dispose]);
  const compact=useGarden(s=>s.qualityLevel==='low');
  const gate=useMemo(()=>doorJoinery(locked,compact),[locked,compact]);
  const foliage=useMemo(()=>gateOrchard(compact),[compact]);
  const light=useMemo(()=>lanterns.map(p=>[...p,.45]),[]);
  useLayoutEffect(()=>()=>foliage.dispose(),[foliage]);
  useFrame(()=>pose(score,phase.current));
  useLayoutEffect(()=>gate.dispose,[gate]);
  return <>
    <primitive object={door} position-z={cast.shot.fiction?0:-.02} dispose={null}/>
    <mesh name="garden-moon-gate" geometry={gate.wood} receiveShadow>
      <meshStandardMaterial vertexColors roughness={.78} onBeforeCompile={moonFinish}/>
    </mesh>
    <mesh name="gate-flower-shade" geometry={foliage} receiveShadow>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={.93} onBeforeCompile={orchardFinish}/>
    </mesh>
    <Glow places={light} local ground={0}/>
    <mesh name="gate-lanterns" geometry={gate.silk}>
      <meshBasicMaterial toneMapped={false} onBeforeCompile={silkFinish} side={THREE.DoubleSide}/>
    </mesh>
  </>;
}

function OnStage({cast,anchor,windows}:{cast:SiteCast;anchor:THREE.Matrix4;windows:THREE.Matrix4}){
  const {score,phase,still,report,playing,paint}=cast;
  const invalidate=useThree(s=>s.invalidate);
  const group=useRef<THREE.Group>(null);
  const gl=useThree(s=>s.gl),camera=useThree(s=>s.camera),world=useThree(s=>s.scene);
  // The same actor can change pose inside an existing subtree. Submit this
  // cast as one batch, including replacements the root observer cannot see.
  // Do not advance the scene clock while its first frame is still linking.
  useLayoutEffect(()=>{
    const part=group.current!;
    part.visible=false;
    const cancel=prepareSurface(gl,part,camera,world,()=>{
      part.visible=true;
      report(true);
      invalidate();
    });
    return ()=>{cancel();report(false)};
  },[score,report,gl,camera,world,invalidate]);
  useLayoutEffect(()=>invalidate(),[paint,playing,still,invalidate]);
  useLayoutEffect(()=>{
    if(!playing)return;
    const resume=()=>{if(!document.hidden)invalidate()};
    document.addEventListener('visibilitychange',resume);
    return ()=>document.removeEventListener('visibilitychange',resume);
  },[playing,invalidate]);
  useFrame(()=>{if(playing&&!document.hidden)invalidate()});
  return <group ref={group} name="court-cast">
    <group matrixAutoUpdate={false} matrix={anchor} name="court-props">
      {score.scene.id==='original80.076.miaoyu-arrives'&&<CreekRock garden/>}
      <FestivalProps score={score} phase={phase} garden/>
      <PictureProps score={score} phase={phase}/>
      {score.scene.id==='thread.074.witness'&&<NightWitness/>}
      {score.siteRecord&&<AppealRecord score={score} phase={phase}/>}
      {score.scene.id==='thread.077.visit'&&<><VisitRoom/><VisitTea score={score} phase={phase}/></>}
      {(score.scene.id==='thread.028.hillside'||score.scene.id==='thread.027.burial')&&<FlowerSlope phase={phase} beat={score.beat.id}
        carrying={score.scene.id==='thread.027.burial'?score:undefined}/>}
      {score.scene.id==='original80.078.requiem'&&<RequiemProps score={score} phase={phase} inscription={score.siteInscription}/>}
      {score.scene.id==='original80.040.tower'&&<TowerProps score={score} phase={phase} garden/>}
      {score.set==='gate'&&<MoonGate cast={cast}/>}
      {score.set==='snow'&&<WinterProps score={score} phase={phase}/>}
      {usesFurniture(cast)&&<Furnish cast={cast}/>}
      {score.id===railingShot&&<OldKerchiefs score={score} phase={phase}/>}
      {['original80.037.plan-chrysanthemum','original80.038.crab-feast','original80.038.chrysanthemum','original80.041.revisit'].includes(score.scene.id)&&
        <CourtTea placeId={cast.shot.placeId}/>}
      {score.beat.id==='chase'&&[0,1].map(i=><Flutter key={i} phase={phase} index={i}/>)}
      {score.beat.id==='water'&&<Pebble phase={phase} waterY={waterLevel-anchor.elements[13]}/>}
      {score.beat.id==='crane'&&<Crane phase={phase} waterY={waterLevel-anchor.elements[13]}/>}
    </group>
    {(score.set==='bamboo'||score.set==='pavilion')&&<group matrixAutoUpdate={false} matrix={windows} name="court-windows">
      {score.set==='bamboo'?<BambooCourtProps score={score} phase={phase}/>:<PavilionWindow score={score} phase={phase}/>}
    </group>}
    {score.visible.map(actor=><ArticulatedActor key={actor.id} anchor={anchor} actor={actor}
      score={score} phase={phase} still={still}/>)}
  </group>;
}

function Company({place,shot,cast,ready}:{place:ScenePlace;shot:SiteShot;cast:SiteCast;ready:boolean}){
  const {score,revision}=cast;
  const {anchor,windows}=useMemo(()=>{
    const fixed=(s:SiteShot)=>{
      const {base,yaw}=placementFor(s);
      return new THREE.Matrix4().makeRotationY(yaw).setPosition(...toGarden(place,base));
    };
    // Rooms stay fixed to the original sill. Alternate movements may step
    // back from the thicker papered screen or shorten a stride on a stair.
    const anchor=fixed(shot);
    const windows=shot.fiction&&(shot.sceneId==='original80.027.butterflies'||shot.sceneId==='original80.048.rhyme')?
      fixed({...shot,beatId:shot.fiction.after,fiction:undefined}):anchor;
    return {anchor,windows};
  },[place,shot]);
  const urls=useMemo(()=>courtAssets(score,shot),[score,shot]);
  useLayoutEffect(()=>reserveStage(urls),[urls,revision]);
  // Reserve the cast while the courtyard is streaming. The clock still
  // starts only after both the room and the actors are on stage.
  if(!ready)return null;
  return <RenderGuard key={revision} fallback={null} onFailure={()=>{retryStage(urls);cast.fail()}}>
    <Suspense fallback={null}><OnStage cast={cast} anchor={anchor} windows={windows}/></Suspense>
  </RenderGuard>;
}

// Keep the bridge independent of the lazy visit layer and the actor loads.
// The opening frame and every subsequent cut share one garden batch.
function DicuiApproach({place}:{place:ScenePlace}){
  const compact=useGarden(s=>s.qualityLevel==='low'&&!!place.mobileModel);
  const geometry=useMemo(()=>dicuiPond(compact),[compact]);
  return <GardenBorder place={place} geometry={geometry}/>;
}

export default function CourtCast({place,shot,ready}:{place:ScenePlace;shot:SiteShot;ready:boolean}){
  const cast=useCourt(s=>s.cast);
  return cast?<>
    {ready&&place.id==='dicuiting'&&<DicuiApproach place={place}/>}
    {ready&&placementFor(shot).indoor&&<group position={place.position}><InteriorDress placeId={place.id}/></group>}
    <Company place={place} shot={shot} cast={cast} ready={ready}/>
  </>:null;
}
