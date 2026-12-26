import {viewResources} from './viewResources';
import {Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Canvas, useThree} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {cloneActorRig,disposeActorRig} from './actorRig';
import {finishActor} from './actorFinish';
import {manner} from './actorDelivery';
import {freeHands} from './actorHands';
import {resetStudyHands} from './visitBambooHands';
import * as THREE from 'three';
import {ChevronLeft, ChevronRight, RotateCcw} from 'lucide-react';
import {applyHandPose} from '../scene/characterHands';
import {agentIds} from '../simulation/types';
import {actorURL, reserveStage, retryStage, useStageResource} from './resources';
import {rigOf, morph} from './rig';
import {RenderGuard, supportsStage} from './RenderGuard';
import type {Appearance} from './wardrobe';
import type {RepertoryCharacter} from './data';

const views={face:'面容',cloth:'衣饰',whole:'全身'};
const moods={calm:'静观',smile:'浅笑',sorrow:'含愁',surprise:'惊讶'};
type View = keyof typeof views;
type Mood = keyof typeof moods;
type StudyProps={url:string;id:string;outfit:string;angle:number;mood:Mood;view:View;ready:(url:string)=>void};

function Model({url,id,outfit,angle,mood,view,ready}:StudyProps) {
  const source=useGLTF(url,import.meta.env.BASE_URL+'draco/').scene;
  useStageResource(url,source,'actor');
  const {camera,size,invalidate}=useThree();
  const {model,rig,top,chin,brow,finish,handles}=useMemo(()=>{
    const model=cloneActorRig(source);
    const handles=viewResources();
    handles.prepare(model);
    const finish=finishActor(model,id,outfit);
    const rig=rigOf(model,id);
    model.updateMatrixWorld(true);
    const head=new THREE.Box3().setFromObject(rig.head,true);
    const face=new THREE.Box3().setFromObject(rig.face,true);
    return {model,rig,top:head.max.y,chin:face.min.y,brow:face.max.y,finish,handles};
  },[source,id,outfit]);
  useLayoutEffect(()=>()=>{finish.dispose();handles.dispose();disposeActorRig(model)},[model,finish,handles]);
  useLayoutEffect(()=>{
    const note=manner(id);
    const calm=mood==='calm';
    const soft=id==='baochai'||id==='baoyu'||id==='xiangyun';
    resetStudyHands(rig);
    for(const part of ['leftArm','rightArm','leftForearm','rightForearm','leftHand','rightHand'])rig[part].rotation.set(0,0,0);
    applyHandPose(rig,'wait',0,false,0,true);
    // Open sleeves for the garment study. In the full portrait let the
    // hands share the expression without hiding a period-specific prop.
    if(view==='whole'&&outfit===id)freeHands(rig,id,mood==='surprise'?.83:mood==='smile'?.47:0,0);
    for(const limb of ['leftArm','rightArm','leftForearm','rightForearm']){
      rig['cloth_'+limb]?.quaternion.copy(rig[limb].quaternion);
    }
    const angleY=angle*Math.PI/180;
    // Meet the viewer on a slight turn. The eyes release before a profile
    // so a rear view never twists either pupil back towards the camera.
    const eyeLine=-Math.sin(angleY)*(1-THREE.MathUtils.smoothstep(Math.abs(angleY),.36,1.42));
    const turn=THREE.MathUtils.clamp(eyeLine*.57,-.158,.158);
    for(const part of [rig.face,rig.lashes,rig.brows]){
      morph(part,'smile',mood==='smile'?.36+.29*note.accent:calm&&soft?.087:0);
      morph(part,'sorrow',mood==='sorrow'?.43:calm&&id==='daiyu'?.054:0);
      morph(part,'surprise',mood==='surprise'?.65:0);
      morph(part,'speak',mood==='surprise'?.35*note.opening:0);
      morph(part,'blink',mood==='smile'?.087*note.accent:mood==='sorrow'?.121:calm?soft?.051:.072:0);
    }
    morph(rig.brows,'question',mood==='surprise'?.285:mood==='smile'?.085*note.accent:
      calm&&id==='wangxifeng'?.139:0);
    morph(rig.face,'round',mood==='surprise'?.39:0);
    rig.head.rotation.set(mood==='sorrow'?.102:mood==='surprise'?-.046:mood==='smile'?note.chin:.67*note.chin,
      .21*turn,mood==='smile'?1.35*note.tilt:mood==='sorrow'?note.tilt:.47*note.tilt);
    for(const eye of [rig.leftEye,rig.rightEye])if(eye)eye.rotation.set(
      mood==='sorrow'?.092:mood==='surprise'?-.067:.011-.34*note.chin,
      (mood==='sorrow'?.39:1)*turn-.69*eye.position.x,0);
    finish.update(0,true);
    const aspect=size.width/Math.max(1,size.height);
    const height=view==='whole'?top*1.132:view==='cloth'?Math.max(1.29,.92/aspect):Math.max(top-chin+.209,.52,.407/aspect);
    const y=view==='whole'?top*.493:view==='cloth'?Math.max(brow*.595,top-height*.466):top-height*.426;
    if(camera instanceof THREE.PerspectiveCamera){
      camera.position.set(0,y+height*(view==='whole'?.052:.008),height*.5/Math.tan(camera.fov*Math.PI/360));
      camera.lookAt(0,y,0);camera.updateProjectionMatrix();
    }
    invalidate();ready(url);
  },[view,mood,angle,rig,top,chin,brow,camera,size,ready,url,invalidate,finish,id,outfit]);
  return <group rotation-y={angle*Math.PI/180}>
    <primitive object={model} dispose={null}/>
  </group>;
}

function Context({fail}:{fail:()=>void}){
  const {gl,scene,camera}=useThree();
  // A demand-rendered WebGL canvas clears between frames. The QA build
  // can inspect a frame without keeping a second colour buffer alive.
  useLayoutEffect(()=>{
    if(import.meta.env.MODE!=='test')return;
    const lab=window as Window & {__portraitTest?:()=>string};
    lab.__portraitTest=()=>{
      gl.render(scene,camera);
      return gl.domElement.toDataURL();
    };
    return ()=>{delete lab.__portraitTest};
  },[gl,scene,camera]);
  useEffect(()=>{
    gl.domElement.addEventListener('webglcontextlost',fail,{once:true});
    return ()=>gl.domElement.removeEventListener('webglcontextlost',fail);
  },[gl,fail]);
  return null;
}

const normalise=(angle:number)=>((Math.round(angle)+180)%360+360)%360-180;

export default function PortraitStudy({person,looks,watch,initial}:{person:RepertoryCharacter;initial?:string;looks:Appearance[];watch:(look:Appearance)=>void}) {
  const id=person.modelId!;
  const [available]=useState(supportsStage);
  const [view,focus]=useState<View>('face');
  const [mood,express]=useState<Mood>('calm');
  const [angle,turn]=useState(-12);
  const [detail,setDetail]=useState(false);
  const [failed,fail]=useState(false);
  const [revision,reload]=useState(0);
  const [loaded,ready]=useState('');
  const pointer=useRef<{id:number;x:number;yaw:number}|null>(null);
  const [outfit,wear]=useState(looks.find(a=>a.key===initial)?.key??looks[0]?.key??id);
  const look=looks.find(a=>a.key===outfit);
  const high=outfit===id&&agentIds.some(a=>a===id);
  const url=actorURL(outfit,detail&&high);
  const fallback=useCallback(()=>fail(true),[]);
  useLayoutEffect(()=>{
    if(!failed&&available)return reserveStage([url]);
  },[url,available,failed,revision]);
  const rotate=(by:number)=>turn(value=>normalise(value+by));
  return <section className="portrait-study" aria-label={person.name+'的三维造型'} data-character={id} data-outfit={outfit}>
    <div className="study-views">
      {(Object.keys(views) as View[]).map(k=><button key={k} onClick={()=>focus(k)} aria-pressed={k===view}>{views[k]}</button>)}
      {high&&<button aria-pressed={detail} onClick={()=>{fail(false);ready('');setDetail(!detail)}} title="按需载入精细模型">精细</button>}
    </div>
    <div className="study-picture" data-ready={loaded===url&&!failed} data-angle={angle}
      onPointerDown={e=>{
        if(failed||!available)return;
        pointer.current={id:e.pointerId,x:e.clientX,yaw:angle};
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const start=pointer.current;
        if(start?.id===e.pointerId)turn(normalise(start.yaw+(e.clientX-start.x)*295/Math.max(240,e.currentTarget.clientWidth)));
      }}
      onLostPointerCapture={()=>{pointer.current=null}}>
      {available&&!failed?<RenderGuard key={revision} fallback={null} onFailure={fallback}>
        <Canvas frameloop="demand" dpr={[1,1.8]} camera={{near:.025,far:18,fov:27,position:[0,1.46,1.48]}}
          gl={{antialias:true,alpha:true,toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.05}}>
          <Context fail={fallback}/>
          <hemisphereLight args={['#fff5eb','#c08c80',1.14]}/>
          <directionalLight position={[-4.1,3.3,3.7]} color="#fff0e2" intensity={2.16}/>
          <directionalLight position={[3.1,1.6,3.8]} color="#d7ebff" intensity={.72}/>
          <directionalLight position={[2.1,2.2,-2.2]} color="#ffe6c8" intensity={2.23}/>
          <Suspense fallback={null}><Model {...{url,id,outfit,mood,view,angle,ready}}/></Suspense>
        </Canvas>
        {loaded!==url&&<p role="status" className="study-status">正在展开衣冠…</p>}
      </RenderGuard>:<div className="study-status" role="alert">暂时无法显示立体造型
        {available&&<button onClick={()=>{retryStage([url]);fail(false);ready('');reload(n=>n+1)}}>重试</button>}
      </div>}
      <span aria-hidden="true">{person.name}</span>
    </div>
    <div className="study-turn">
      <button onClick={()=>rotate(-45)} aria-label="向左转动"><ChevronLeft size={17}/></button>
      <input type="range" aria-label="人物转角" min="-180" max="180" value={angle} aria-valuetext={angle+' 度'} onChange={e=>turn(Number(e.target.value))}/>
      <button onClick={()=>rotate(45)} aria-label="向右转动"><ChevronRight size={17}/></button>
      <button onClick={()=>turn(0)} aria-label="转回正面"><RotateCcw size={16}/></button>
    </div>
    <div className="study-moods">
      {(Object.keys(moods) as Mood[]).map(k=><button key={k} onClick={()=>express(k)} aria-pressed={mood===k}>{moods[k]}</button>)}
    </div>
    {look&&<div className="study-costumes">
      {looks.length>1&&<select aria-label="按回目换装" value={look.key} onChange={e=>{
        wear(e.target.value);setDetail(false);fail(false);ready('');
      }}>
        {looks.map(a=><option key={a.key} value={a.key}>{a.label}</option>)}
      </select>}
      <button className="study-entrance" onClick={()=>watch(look)}>
        <span>看第 {look.scene.chapter} 回 · {look.scene.title}</span><ChevronRight size={15}/>
      </button>
    </div>}
    <small>左右拖动可转身。衣冠、神情均为艺术设计。</small>
  </section>;
}
