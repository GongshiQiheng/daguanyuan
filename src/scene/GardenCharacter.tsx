import {Component, Suspense, startTransition, useDeferredValue, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {reportCharacterFailure} from './characterRecovery';
import {Html, useGLTF} from '@react-three/drei';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {viewResources} from '../repertory/viewResources';
import {cloneActorRig,disposeActorRig} from '../repertory/actorRig';
import type {AgentId} from '../simulation/types';
import {useGarden} from '../state/store';
import {useSimulation} from '../simulation/store';
import {characterAsset, characterDetail, facePerformance, type CharacterDetail} from './characterPresentation';
import {prepareCharacterVisibility} from './characterVisibility';

import {performActivity, writingPoint} from './characterActivity';
import {morph,rigOf} from '../repertory/rig';
import {reserveCharacter,retryStage,useStageResource} from '../repertory/resources';
import {BoundVolume,BrushModel,PorcelainCup} from '../repertory/Props';

type Props = {id: AgentId; pose: string; paused: boolean; motion: boolean; rate: number; tea: boolean};

function CarriedPaper({time}:{time:{current:number}}) {
  const marks=useRef<THREE.InstancedMesh>(null);
  const count=84;
  useLayoutEffect(()=>{
    if(!marks.current)return;
    const stroke=new THREE.Object3D();
    for(let i=0;i<count;i++){
      stroke.position.copy(writingPoint((i+.33)/count));stroke.position.y=.0106;
      stroke.scale.set(.005+.002*Math.sin(i),.001,.0025);
      stroke.rotation.y=Math.sin(21*i);
      stroke.updateMatrix();
      marks.current.setMatrixAt(i,stroke.matrix);
    }
    marks.current.instanceMatrix.needsUpdate=true;
    // The first frame may show no ink. Bound the full page once so the
    // growing inscription can be culled with the rest of a distant actor.
    marks.current.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.01,0),.21);
  },[]);
  useFrame(()=>{if(marks.current)marks.current.count=Math.floor((time.current/9%1)*count)});
  return <>
    <mesh castShadow><boxGeometry args={[.315,.012,.243]}/><meshStandardMaterial color="#7a4635"/></mesh>
    <mesh position-y={.008}><boxGeometry args={[.288,.004,.217]}/><meshStandardMaterial color="#f9e9c9"/></mesh>
    <instancedMesh ref={marks} args={[undefined,undefined,count]}>
      <boxGeometry/><meshStandardMaterial color="#362f2d"/>
    </instancedMesh>
  </>;
}

function PaintedFigure({id, pose, paused, motion, rate, detail,onLoaded,tea}: Props & {detail: CharacterDetail;onLoaded:()=>void}) {
  const url=characterAsset(id,detail,import.meta.env.BASE_URL);
  const {scene} = useGLTF(url, import.meta.env.BASE_URL+'draco/');
  useStageResource(url,scene,'actor');
  const surfaces=useMemo(viewResources,[scene]);
  useLayoutEffect(()=>surfaces.dispose,[surfaces]);
  const {model,rig}=useMemo(()=>{
    const model=cloneActorRig(scene);
    surfaces.prepare(model);
    const rig=rigOf(model,id);
    // The authored placeholders remain hidden in the clone. Only mounted,
    // interactive props take their public names for picking and inspection.
    for(const part of ['book','brush']){
      const placeholder=model.getObjectByName(id+'_'+part);
      if(placeholder)placeholder.name=id+'_unused_'+part;
    }
    prepareCharacterVisibility(model);
    return {model,rig};
  },[id,scene,surfaces]);
  const book=useRef<THREE.Group>(null),brush=useRef<THREE.Group>(null);
  const board=useRef<THREE.Group>(null),cup=useRef<THREE.Group>(null);
  const time=useRef(0),turn=useRef(0);
  const variation=['baoyu','daiyu','baochai','wangxifeng'].indexOf(id);
  useEffect(()=>{
    onLoaded();
    return ()=>disposeActorRig(model);
  },[model,onLoaded]);
  const updatePose=useCallback((delta:number)=>{
    if(!motion)time.current=0;
    else time.current+=Math.min(delta,.1)*rate;
    const t=time.current;
    turn.current=t/6%1;
    const acting=facePerformance(t,variation,pose,motion);
    for(const item of [rig.face,rig.lashes,rig.brows]){
      morph(item,'blink',acting.blink);
      morph(item,'speak',acting.speak);
      morph(item,'smile',tea?.23:pose==='talk'?.106:0);
    }
    performActivity(rig,{book:book.current,board:board.current,brush:brush.current,cup:cup.current},pose,t,motion,variation);
  },[motion,pose,rate,rig,tea,variation]);
  useLayoutEffect(()=>{updatePose(0)},[updatePose]);
  useFrame((_state,delta)=>{
    if(!paused&&!document.hidden)updatePose(delta);
  },-3);
  return <>
    <primitive object={model} dispose={null}/>
    <group name={id+'_book'} ref={pose==='read'?book:undefined} visible={pose==='read'}>
      {pose==='read'&&<BoundVolume phase={turn} still={!motion}/>}
    </group>
    <group ref={pose==='write'?board:undefined} visible={pose==='write'} name={id+'_board'}>
      {pose==='write'&&<CarriedPaper time={time}/>}
      <group name={id+'_brush'} visible={pose==='write'} ref={pose==='write'?brush:undefined}>{pose==='write'&&<BrushModel/>}</group>
    </group>
    {tea&&pose==='rest'&&<group name={id+'_teaCup'} ref={cup}><PorcelainCup/></group>}
  </>;
}

type BoundaryProps={id:AgentId;detail:CharacterDetail;children:ReactNode;fallback?:ReactNode};
function RetryNotice({id,detail,retry}:{id:AgentId;detail:CharacterDetail;retry:()=>void}){
  useLayoutEffect(()=>reportCharacterFailure(id,detail,retry),[id,detail,retry]);
  return null;
}
class CharacterBoundary extends Component<BoundaryProps,{failed:boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {return {failed: true};}
  componentDidUpdate(previous:BoundaryProps) {
    if(this.state.failed&&previous.detail==='high'&&this.props.detail==='low')this.setState({failed:false});
  }
  retry=()=>{
    retryStage([characterAsset(this.props.id,this.props.detail,import.meta.env.BASE_URL)]);
    // Keep the working low rig visible while the replacement suspends again.
    startTransition(()=>this.setState({failed:false}));
  };
  render() {
    const {children,detail,fallback}=this.props;
    if(!this.state.failed)return children;
    if(fallback&&detail==='low')return fallback;
    return <>
      {fallback}
      <RetryNotice id={this.props.id} detail={detail} retry={this.retry}/>
    </>;
  }
}
export default function GardenCharacter(props: Props) {
  const quality = useGarden(s => s.qualityLevel), focused = useSimulation(s => s.focused === props.id), camera = useSimulation(s => s.cameraMode);
  const open=useSimulation(s=>s.open),[baseReady,setBaseReady]=useState(false);
  const ready=useMemo(()=>()=>setBaseReady(true),[]);
  const intent=baseReady&&open?characterDetail(focused,quality,camera):'low';
  const [settled,setSettled]=useState(false);
  // Wait before *both* the reservation and the Suspense read. A quick
  // pass through the roster should not start any portrait downloads.
  useLayoutEffect(()=>{
    if(intent==='low'){setSettled(false);return}
    const timer=setTimeout(()=>setSettled(true),160);
    return ()=>clearTimeout(timer);
  },[intent]);
  const requested=intent==='high'&&settled?'high':'low';
  const deferred=useDeferredValue(requested);
  const detail=requested==='low'?'low':deferred;
  useLayoutEffect(()=>reserveCharacter(props.id,requested,detail),[props.id,requested,detail]);
  const low=<PaintedFigure {...props} detail="low" onLoaded={ready}/>;
  // The inner boundary recovers a missing enhancement with the reserved
  // base rig. Only a failure of that base rig reaches the outer boundary.
  return <CharacterBoundary key={props.id} id={props.id} detail="low">
    <Suspense fallback={<Html position={[0,1.1,0]} center><span className="sim-character-loading" role="status">人物入场中…</span></Html>}>
      <CharacterBoundary id={props.id} detail={detail} fallback={low}>
        {detail==='high'?<PaintedFigure {...props} detail="high" onLoaded={ready}/>:low}
      </CharacterBoundary>
    </Suspense>
  </CharacterBoundary>;
}
