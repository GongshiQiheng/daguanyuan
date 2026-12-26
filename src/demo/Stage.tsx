import {SlowStart,useReveal,useSurface} from './Surface';
import type {Reader} from './Camera';
import {Handkerchief} from './props/Handkerchief';
import {PavilionGarden} from './pool/PavilionGarden';
import {markScene,flutterTime} from './pins';
import {drive,gestures,progress,type Control} from './gesture';
import {cue} from './sound';
import {Spilled} from './Spilled';
import {GateGarden} from './court/GateGarden';
import {FlowerHill} from './hill/FlowerHill';
import {GardenPoetry} from '../repertory/GardenPoetry';
import {Component,Suspense,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode,type RefObject} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import {ArticulatedActor} from '../repertory/ArticulatedActor';
import {finishSet} from '../repertory/finishSet';
import {prepareSetPose} from '../repertory/setPose';
import {Distance,Flutter,Particles} from '../repertory/OutdoorEffects';
import {stillPhase} from '../repertory/stagePhase';
import type {Performance} from '../repertory/director';
import {frameFor,scoreFor,type Angle} from './score';
import type {Settings} from './profile';
import {steps,type Beat} from './journey';
import {actorURL,setURL} from './resources';

type Props={overlay?:ReactNode;reveal?:()=>void;node:Beat;reader:Reader;frame:number|null;control:Control;placed:boolean;fallen:boolean;gathered:readonly string[];paused:boolean;settings:Settings;focus?:string;angle:Angle;take:number;onReady:()=>void;onDone:()=>void};
type Live=Props&{score:Performance;phase:RefObject<number>;pan:RefObject<[number,number]>};

export function prepare(node:Beat){
  const score=scoreFor(node);
  if(score.set!=='peach')useGLTF.preload(setURL(score.set),'./draco/');
  for(const actor of score.visible)useGLTF.preload(actorURL(actor.id),'./draco/');
}
export function Architecture({score,phase,settings,frame:propsFrame}:Pick<Live,'score'|'phase'|'settings'|'frame'>){
  const source=useGLTF(setURL(score.set),'./draco/').scene;
  const {model,dispose}=useMemo(()=>finishSet(source,score.night),[source,score.night]);
  const pose=useMemo(()=>prepareSetPose(model),[model]);
  useLayoutEffect(()=>dispose,[dispose]);
  useLayoutEffect(()=>{pose(score,phase.current);});
  useFrame(()=>pose(score,phase.current),-3);
  return <><primitive object={model} dispose={null}/>
    {score.set==='pavilion'&&<PavilionGarden model={model} phase={phase} frame={propsFrame} still={settings.still} full={settings.quality==='full'}/>}
    {score.set==='gate'&&<GateGarden model={model} phase={phase} frame={propsFrame} night={score.night} still={settings.still} full={settings.quality==='full'}/>}</>;
}
export function Lighting({score,settings}:Pick<Live,'score'|'settings'>){
  const {night,second,set}=score;
  const dir=second?-1:1;
  const sky=night?'#1e3547':set==='pavilion'?'#c1deda':'#f4debf';
  return <>
    <color attach="background" args={[sky]}/>
    <fog attach="fog" args={[sky,night?3.9:4.4,night?12:16]}/>
    <hemisphereLight args={[night?'#bddbff':'#e2f2ff',night?'#94767d':'#e6c997',night?.93:1.31]}/>
    <directionalLight position={[3.21,5.8,dir*3.11]} color={night?'#a8caff':'#ffdfac'} intensity={night?1:2.38}
      castShadow={settings.quality==='full'} shadow-mapSize={[1536,1536]} shadow-camera-left={-4.5} shadow-camera-right={4.5}
      shadow-camera-top={4.5} shadow-camera-bottom={-4.5} shadow-camera-near={.25} shadow-camera-far={18}
      shadow-normalBias={.006} shadow-bias={-.00027} shadow-radius={3}/>
    <directionalLight position={[-3,3,-dir*2.15]} color={night?'#91c9ff':'#ffefdd'} intensity={night?1.08:1.15}/>
    <directionalLight position={[-1.9,1.8,dir*4]} color={night?'#ffc499':'#fff1df'} intensity={night?.62:.64}/>
    {set==='gate'&&[-1,1].map(i=><pointLight key={i} position={[i*1.32,2.02,dir*.64]} color="#ffb05f" intensity={night?5.35:.24} distance={5.4} decay={2}/>)}
  </>;
}

function Track(props:Live){
  const {node,score,phase,paused,settings,take,focus,angle,pan,onDone,onReady}=props;
  const state=useRef({elapsed:0,complete:false,first:true});
  const ambient=useRef(0);
  const held=useRef<{phase:number;ambient:number;wind:number} | null>(null);
  const wind=useRef(0);
  const butterflyA=useRef(flutterTime(0,0)),butterflyB=useRef(flutterTime(0,1));
  const marker=useMemo(()=>new THREE.Vector3(),[]);
  const {camera,size,gl,invalidate}=useThree();
  const lens=useRef({x:0,y:0,focus,view:undefined as ReturnType<typeof frameFor>|undefined});
  const at=()=>{
    if(!(camera instanceof THREE.PerspectiveCamera))return;
    const view=frameFor(node,score,phase.current,size.width/size.height,focus,angle);
    const track=lens.current;
    const mix=settings.still||props.frame!==null?1:.18;
    track.x+=(pan.current[0]-track.x)*mix;
    track.y+=(pan.current[1]-track.y)*mix;
    const last=track.view;
    if(!settings.still&&props.frame===null&&last&&track.focus!==focus){
      const a=.137;
      for(let i=0;i<3;i++){
        view.eye[i]=last.eye[i]+a*(view.eye[i]-last.eye[i]);
        view.aim[i]=last.aim[i]+a*(view.aim[i]-last.aim[i]);
      }
      view.fov=last.fov+a*(view.fov-last.fov);
      if(Math.abs(view.fov-last.fov)<.003&&Math.abs(view.eye[2]-last.eye[2])<.002)track.focus=focus;
    }else track.focus=focus;
    track.view=view;
    camera.position.fromArray(view.eye);
    camera.lookAt(...view.aim);
    camera.rotateY(track.x*.16);camera.rotateX(track.y*.11);
    if(Math.abs(camera.fov-view.fov)>.001){camera.fov=view.fov;camera.updateProjectionMatrix();}
    const host=gl.domElement.closest<HTMLElement>('.play');
    if(host){
      if(!focus)markScene(node,camera,phase.current,wind.current,host,marker);
      if(node.act)host.style.setProperty('--reach',String(progress(node.act,phase.current)));
      host.style.setProperty('--elapsed',String(node.act?phase.current:state.current.complete?1:Math.min(1,state.current.elapsed*1000/(node.duration??score.beat.durationMs))));
    }
  };
  useLayoutEffect(()=>{
    state.current={elapsed:0,complete:false,first:true};
    phase.current=node.act&&props.control.settled?1:settings.still?(node.act?gestures[node.act].start:node.id==='fall'?.87:stillPhase(score)):0;
    wind.current=0;held.current=null;
    lens.current={x:0,y:0,focus:undefined,view:undefined};
    invalidate();
  },[score,phase,take,settings.still,invalidate]);
  useLayoutEffect(()=>{at();invalidate();});
  useEffect(()=>{
    const redraw=()=>invalidate();
    document.addEventListener('visibilitychange',redraw);
    return ()=>document.removeEventListener('visibilitychange',redraw);
  },[invalidate]);
  useFrame((_,dt)=>{
    const st=state.current;
    if(paused||document.hidden)return;
    if(st.first){st.first=false;onReady();dt=0;}
    const duration=(node.duration??score.beat.durationMs)*.001;
    const frames=Math.round(duration*30);
    props.reader.frames=frames;
    if(props.frame!==null){
      if(!held.current)held.current={phase:phase.current,ambient:ambient.current,wind:wind.current};
      const t=props.frame/frames;
      phase.current=node.shot==='kerchief'?.46+.09*t:t;
      wind.current=t*duration;
      ambient.current=wind.current*.128;
      butterflyA.current=flutterTime(wind.current,0);
      butterflyB.current=flutterTime(wind.current,1);
      at();
      return;
    }else if(held.current){
      phase.current=held.current.phase;wind.current=held.current.wind;ambient.current=held.current.ambient;
      held.current=null;
    }
    if(!settings.still){
      wind.current+=Math.min(.085,dt);
      ambient.current+=Math.min(.085,dt)*.128;
      if(node.shot==='flight'){
        butterflyA.current=flutterTime(wind.current,0);
        butterflyB.current=flutterTime(wind.current,1);
      }
    }
    st.elapsed+=Math.min(dt,.082);
    const t=Math.min(1,st.elapsed/duration);
    if(node.act){
      phase.current=drive(node.act,props.control,phase.current,dt,settings.still);
      if(!props.control.played&&phase.current>=gestures[node.act].sound){
        props.control.played=true;
        void cue(node.cue).catch(()=>{});
      }
    }else phase.current=node.shot==='kerchief'?(settings.still?.55:.46+.09*t):settings.still?(node.id==='fall'?.87:stillPhase(score)):t;
    props.reader.cursor=Math.round((node.act?phase.current:node.shot==='kerchief'?settings.still?1:t:phase.current)*frames);
    if(!st.complete&&(node.act?phase.current>=1:settings.still||t>=1)){st.complete=true;if(node.act)props.control.settled=true;onDone();}
    if(!settings.still||node.act&&!st.complete)invalidate();
    if(gl.shadowMap.enabled)gl.shadowMap.needsUpdate=true;
    at();
  },-5);
  return <SceneCast {...props} ambient={ambient} wings={[butterflyA,butterflyB]}/>;
}

type CastProps=Pick<Live,'score'|'node'|'settings'|'phase'|'frame'|'focus'|'fallen'|'placed'|'gathered'>&{
  ambient:RefObject<number>;wings?:[RefObject<number>,RefObject<number>];
};
export function SceneCast(props:CastProps){
  const {score,node,settings,phase,ambient,focus}=props;
  return <>
    {score.set!=='pavilion'&&<Distance season={score.night?'moon':'warm'}/>}
    {score.set==='peach'?<FlowerHill frame={props.frame} side={node.road?'return':node.shot==='bend'?'bend':node.section==='dawn'||node.section==='visit'||['place','bundle'].includes(node.shot)?'back':'front'} phase={phase} {...{beat:node.id,placed:props.placed,gathered:props.gathered,focus:node.inspect?.find(p=>p.focus===focus)?.key}} still={settings.still} full={settings.quality==='full'}/>:<Architecture {...props}/>}
    <Lighting {...props}/>
    {score.visible.map(a=><ArticulatedActor key={a.id} score={score} actor={a} phase={phase} still={settings.still} demo ambient={ambient}/>)}
    {(node.id==='fall'||props.fallen&&!node.road&&score.set==='peach'&&['dawn','visit'].includes(node.section))&&<Spilled phase={phase} arrived={node.id!=='fall'}/>}
    {props.node.shot.startsWith('bank.')&&<GardenPoetry landscape score={score} phase={phase}/>}
    {score.set==='gate'&&<Particles score={score} phase={ambient}/>}
    {score.set==='pavilion'&&(node.shot==='kerchief'||score.side==='inner'&&score.beat.id==='hear')&&<Handkerchief phase={phase} still={settings.still}/>}
    {score.set==='pavilion'&&score.side!=='inner'&&(score.beat.id==='chase'||node.shot==='flight')&&[0,1].map(i=><Flutter key={i} phase={node.shot==='flight'&&props.wings?props.wings[i]:phase} index={i}/>)}
  </>;
}

export class StageError extends Component<{children:ReactNode;retry:()=>void},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    if(this.state.failed)return <div className="lost-stage" role="alert">三维画面没有准备好，进度已保留。<button onClick={this.props.retry}>重新载入画面</button></div>;
    return this.props.children;
  }
}
export default function Stage(props:Props){
  const phase=useRef(0),pan=useRef<[number,number]>([0,0]),drag=useRef<[number,number]|null>(null);
  const redraw=useRef<(()=>void)|null>(null);
  const [version,reset]=useState(0),[lost,setLost]=useState(false);
  const surface=useSurface(setLost);
  const tap=useReveal(props.reveal);
  const score=useMemo(()=>scoreFor(props.node),[props.node]);
  const full=props.settings.quality==='full';
  const [ticket,ready]=useState('');
  const id=props.node.id+'/'+props.take+'/'+version;
  useLayoutEffect(()=>{pan.current=[0,0];drag.current=null;},[id,props.focus,props.angle]);
  useEffect(()=>{
    prepare(props.node);
    if(ticket!==id||!window.requestIdleCallback)return;
    const next=({door:'outside',hush:'send',answer:'farewell',farewell:'exchange'} as Record<string,string>)[props.node.id];
    if(next){
      const token=window.requestIdleCallback(()=>prepare(steps.find(v=>v.id===next)!));
      return ()=>window.cancelIdleCallback(token);
    }
  },[props.node,ticket,id]);
  const retry=()=>{
    for(const url of [setURL(score.set),...score.visible.map(a=>actorURL(a.id))])useGLTF.clear(url);
    setLost(false);reset(n=>n+1);
  };
  return <div className="stage" ref={surface} {...tap} data-demo-stage={lost?'lost':ticket===id?'ready':'loading'} data-scene={score.set}
    onPointerDown={e=>{if((e.target as Element).closest('button')||props.paused||e.button!==0)return;drag.current=[e.clientX,e.clientY];e.currentTarget.setPointerCapture(e.pointerId);}}
    onPointerMove={e=>{if(!drag.current)return;const limit=(n:number)=>Math.max(-1,Math.min(n,1));
      pan.current=[limit(pan.current[0]+(e.clientX-drag.current[0])/290),limit(pan.current[1]+(e.clientY-drag.current[1])/220)];drag.current=[e.clientX,e.clientY];if(props.frame!==null||props.settings.still)redraw.current?.();}}
    onLostPointerCapture={()=>drag.current=null} onDoubleClick={()=>{pan.current=[0,0];redraw.current?.();}}>
    {!lost&&ticket!==id&&!props.paused&&<SlowStart key={id} retry={retry}/>}
    <StageError key={version} retry={retry}>
      {lost?<div className="lost-stage" role="alert">绘图设备中断。<button onClick={retry}>恢复画面</button></div>:
      <Canvas frameloop="demand" dpr={full?[1,1.5]:.84} shadows={full?{type:THREE.PCFSoftShadowMap}:false}
       camera={{near:.038,far:85,fov:34,position:[0,1.4,-3]}} gl={{antialias:true,alpha:false,powerPreference:'high-performance',toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.03}}
       onCreated={({invalidate})=>{redraw.current=invalidate;}}>
        <Suspense fallback={null}>{props.overlay}</Suspense>
        <Suspense fallback={null}><Track {...props} score={score} phase={phase} pan={pan} onReady={()=>{ready(id);props.onReady();}}/></Suspense>
      </Canvas>}
    </StageError>
  </div>;
}
