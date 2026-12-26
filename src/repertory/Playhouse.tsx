import {finishSet} from './finishSet';
export {finishSet};
import {prepareSetPose} from './setPose';
import {Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject} from 'react';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import {useGarden} from '../state/store';
import StageEffects from './StageEffects';
import {ArticulatedActor} from './ArticulatedActor';
import {RenderGuard,supportsStage} from './RenderGuard';
import {actorURL, setURL, useStageResource, reserveStage, retryStage, stageCacheSnapshot, useNextStage} from './resources';
import {costume} from './staging';
import {viewAt, type Lens, type Performance} from './director';
import {portraitJoint} from './portraitFraming';
import {stagePhase} from './stagePhase';

type ShowProps = {
  score: Performance; inscription?:string; phase: RefObject<number>; playing: boolean; still: boolean; lens: Lens;
  onReady: (id:string)=>void;
};

function Architecture({score,phase}: ShowProps) {
  const url = setURL(score.set);
  const src=useGLTF(url,import.meta.env.BASE_URL+'draco/').scene;
  useStageResource(url,src,'set');
  const dawn=score.scene.id==='garden.morning'?(score.set==='study'?'study':'gate'):undefined;
  const {model,light,dispose}=useMemo(()=>finishSet(src,score.night,dawn),[src,score.night,dawn]);
  useLayoutEffect(()=>dispose,[dispose]);
  const pose=useMemo(()=>prepareSetPose(model),[model]);
  const update=()=>{
    if(light)light.time.value=(score.beat.id==='listen'?6.6:0)+phase.current*score.beat.durationMs/1000;
    pose(score,phase.current);
  };
  useLayoutEffect(update);
  useFrame(update,-3);
  return <primitive object={model} dispose={null}/>;
}

function Lamp({x,y,z,night}: {x:number;y:number;z:number;night:boolean}) {
  return <>
    <pointLight position={[x,y-.12,z]} color="#ffad61" distance={4.8} intensity={night ? 5.3 : .38} decay={2}/>
    {night&&<sprite position={[x,y,z]} scale={[1.90,1.90,1]} renderOrder={4}>
      <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending}
        vertexShader={'varying vec2 v;void main(){v=uv;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);mv.xy+=position.xy*1.93;gl_Position=projectionMatrix*mv;}'}
        fragmentShader={'varying vec2 v; void main(){float f=length((v-.5)*2.); gl_FragColor=vec4(1.,.49,.15,.40*pow(max(0.,1.-f),3.2));}'}/>
    </sprite>}
  </>;
}

function LightRig({score, high}: {score: Performance; high:boolean}) {
  const {set,night,second} = score;
  if(score.scene.id==='garden.morning'){
    const room=score.set==='study';
    return <>
      <color attach="background" args={['#fff0cc']}/>
      <fog attach="fog" args={[room?'#fff2d6':'#e2e7d8',room?3.6:4.35,room?16.5:19.3]}/>
      <hemisphereLight args={['#dceaff','#bacfb2',room?.964:1.173]}/>
      <directionalLight position={[4.4,3.7,2.63]} color="#ffe4b8" intensity={room?1.62:2.52}
        castShadow={high} shadow-mapSize={[1536,1536]} shadow-camera-left={-4.4} shadow-camera-right={4.4}
        shadow-camera-top={4.4} shadow-camera-bottom={-4.4} shadow-camera-near={.29} shadow-camera-far={17}
        shadow-normalBias={.008} shadow-bias={-.00027} shadow-radius={3}/>
      <directionalLight position={[-2.9,2.2,-3.2]} color="#ffdfa0" intensity={room?2.75:2.39}/>
      <directionalLight position={[-2,1.16,4.4]} color="#ffede5" intensity={room?1.26:.896}/>
    </>;
  }
  const bg = night ? '#294051' : set==='boat'||set==='shore'?'#dde4e5':set==='vision'?'#e6dfd2':'#dde8dd';
  const s = second ? -1 : 1;
  return <>
    <color attach="background" args={[bg]}/>
    <fog attach="fog" args={[bg,night?3.6:4.8,night?15:20]}/>
    <hemisphereLight args={[night?'#aecdf4':'#fdf0da',night?'#87767d':'#d4b490',night?.87:1.42]}/>
    <directionalLight position={[2.7,5.0,s*3.1]} color={night?'#b2d2ff':'#ffe7ba'} intensity={night?.98:2.12}
      castShadow={high} shadow-mapSize={[1536,1536]} shadow-camera-left={-4.4} shadow-camera-right={4.4}
      shadow-camera-top={4.4} shadow-camera-bottom={-4.4} shadow-camera-near={.35} shadow-camera-far={17}
      shadow-normalBias={.009} shadow-bias={-.00027} shadow-radius={3}/>
    <directionalLight position={[-3,3,-s*2.1]} color={night?'#94c6ff':'#fff1d8'} intensity={night?1.09:1.06}/>
    <directionalLight position={[-2,1.9,s*4.2]} color={night?'#ffc7a0':'#fff1db'} intensity={night?.61:.71}/>
    {set === 'gate' ? [-1,1].map(i=><Lamp key={i} x={i*1.32} y={2.14} z={s*.64} night={night}/>) :
      night && set!=='stream' && <pointLight position={[-1.1,1.85,1.26]} color="#ffac68" intensity={5.3} distance={4.8}/>}
  </>;
}

function Camera({score, phase, lens, still, playing, onReady}: ShowProps) {
  const {camera, size, invalidate, gl, scene}=useThree();
  const anchor=useMemo(()=>new THREE.Vector3(),[]);
  const update=()=>{
    if(!(camera instanceof THREE.PerspectiveCamera))return;
    const joint=lens==='portrait'&&score.visible.length?portraitJoint(scene,score.visible[0].id):undefined;
    const frame=viewAt(score,phase.current,size.width/size.height,lens,
      joint?.localToWorld(anchor.set(0,.057,.01)));
    camera.position.fromArray(frame.eye);
    camera.lookAt(...frame.aim);
    if (Math.abs(frame.fov-camera.fov)>.001) {camera.fov=frame.fov;camera.updateProjectionMatrix();}
  };
  useLayoutEffect(()=>{update();invalidate();});
  useLayoutEffect(()=>{onReady(score.id);},[onReady,score.id]);
  useEffect(()=>{
    if(!playing||still)return;
    const resume=()=>{if(!document.hidden)invalidate()};
    document.addEventListener('visibilitychange',resume);
    return ()=>document.removeEventListener('visibilitychange',resume);
  },[playing,still,invalidate]);
  useLayoutEffect(()=>()=>{
    if(import.meta.env.MODE==='test'&&(window as any).__playhouse?.scene===scene)delete (window as any).__playhouse;
  },[scene]);
  useFrame(()=>{
    update();
    if(playing && !still && !document.hidden)invalidate();
    if(import.meta.env.MODE==='test')(window as any).__playhouse={gl,scene,camera,score,phase:phase.current,cache:stageCacheSnapshot};
  },-1);
  return null;
}

function LostContext({fail}:{fail:()=>void}) {
  const gl=useThree(s=>s.gl);
  useEffect(()=>{
    const canvas=gl.domElement;
    canvas.addEventListener('webglcontextlost',fail,{once:true});
    return ()=>canvas.removeEventListener('webglcontextlost',fail);
  },[gl,fail]);
  return null;
}

const stageURLs=(score:Performance)=>[setURL(score.set),...score.visible.map(a=>actorURL(costume(score.scene,score.beat.id,a.id),score.detail))];

function Stage({score,upcoming,inscription,phase:clock,playing,still,lens,onReady,onInterruption,opening}: ShowProps & {upcoming?:Performance|null;onInterruption:()=>void;opening?:ReactNode}) {
  const quality=useGarden(s=>s.qualityLevel);
  const [revision,bump]=useState(0);
  // A fast A → B → A seek may be coalesced by the canvas renderer. Tie
  // readiness to this presentation of A, even if Camera never committed B.
  const castKey=score.visible.map(a=>a.id).join(' ')+(score.detail?' full':'');
  const ticket=useMemo(()=>({id:score.id,castKey,revision}),[score.id,castKey,revision]);
  const [failure,setFailed]=useState<typeof ticket>();
  const failed=failure===ticket;
  const [ready,markReady]=useState<typeof ticket>();
  const [waiting,showWait]=useState<typeof ticket>();
  const [available]=useState(supportsStage);
  // First entry needs a readable cue immediately. A cut between two
  // resident frames should pass straight through without flashing a card.
  useEffect(()=>{
    if(!available||failed||!ready||ready===ticket)return;
    const timer=window.setTimeout(()=>showWait(ticket),240);
    return ()=>window.clearTimeout(timer);
  },[available,failed,ready,ticket]);
  const live=useRef(ticket);
  live.current=ticket;
  const report=useCallback((id:string)=>{
    if(live.current!==ticket||id!==ticket.id)return;
    markReady(ticket);onReady(id);
  },[onReady,ticket]);
  const fail=useCallback(()=>{
    if(live.current!==ticket)return;
    onInterruption();setFailed(ticket);report(ticket.id);
  },[ticket,report,onInterruption]);
  const urls=useMemo(()=>stageURLs(score),[score]);
  const next=useMemo(()=>upcoming?stageURLs(upcoming):undefined,[upcoming]);
  useLayoutEffect(()=>{
    if(!available || failed){report(score.id);return}
    return reserveStage(urls);
  },[available,failed,report,score.id,urls,revision]);
  useNextStage(urls,next,playing&&available&&!failed&&ready===ticket);
  const phase=useMemo(()=>stagePhase(score,clock,still),[score,clock,still]);
  const props={score,phase,playing,still,lens,onReady:report};
  const high=quality==='high';
  return <div className="playhouse" data-name={score.set} data-beat={score.beat.id} data-ready={ready===ticket} data-fallback={failed||!available}>
    {available&&!failed ? <RenderGuard key={revision} onFailure={fail} fallback={null}>
      <Canvas frameloop="demand" shadows={high ? 'soft' : false} dpr={high?[1,1.65]:1}
        camera={{position:[0,1.4,4.2],fov:36,near:.04,far:125}}
        gl={{alpha:false,antialias:true,powerPreference:'high-performance',toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.06}}>
        <LostContext fail={fail}/>
        <Suspense fallback={null}>
          <LightRig high={high} score={score}/>
          <Architecture {...props}/>
          <StageEffects score={score} phase={phase} inscription={inscription}/>
          {score.visible.map(actor=><ArticulatedActor key={actor.id} actor={actor} {...props}/>)}
          <Camera {...props}/>
        </Suspense>
      </Canvas>
      {ready!==ticket&&(!ready||waiting===ticket)&&(opening??<p className="stage-notice" role="status">正在布置{score.scene.location}…</p>)}
    </RenderGuard> : <div className="stage-notice"><p>{available?'画面未能载入，已停在这一镜。':'当前设备无法显示三维演出。'}</p>
      <small>{score.scene.id==='garden.morning'?'可切换分镜或返回园中。':'可继续读原文或分镜。'}{available&&'多次重试无效时请刷新页面。'}</small>
      {available&&<button onClick={()=>{retryStage(urls);onReady('');bump(i=>i+1)}}>重试画面</button>}</div>}
  </div>;
}
export default Stage;
