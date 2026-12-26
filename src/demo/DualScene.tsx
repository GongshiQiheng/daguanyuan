import {Suspense,useLayoutEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {Canvas,createPortal,useFrame,useThree} from '@react-three/fiber';
import {ACESFilmicToneMapping,PCFSoftShadowMap,PerspectiveCamera,Scene,Vector4} from 'three';
import {useGLTF} from '@react-three/drei';
import {SceneCast,StageError} from './Stage';
import {frameFor,scoreFor} from './score';
import {SlowStart,useSurface} from './Surface';
import {actorURL,setURL} from './resources';
import type {Settings} from './profile';
import type {Pair} from './counterpoint';

type PairProps={pair:Pair;settings:Settings};

/** Two independent worlds share a WebGL context. A physical aperture exposes
 * only the requested portion of each world, without stretching either lens. */
export function DualScene({pair,settings}:PairProps){
  const {frame,divide}=useSyncExternalStore(pair.subscribe,pair.snapshot);
  const invalidate=useThree(s=>s.invalidate);
  const [vp,sc]=useMemo(()=>[new Vector4(),new Vector4()],[]);
  const worlds=useMemo(()=>pair.parts.map(node=>({
    node,score:scoreFor(node),camera:new PerspectiveCamera(35,1,.038,85),scene:new Scene(),
    phase:{current:0},ambient:{current:0},
  })),[pair]);
  useLayoutEffect(()=>{invalidate();},[invalidate,frame,divide,settings]);
  useFrame(({size})=>{
    const t=frame/pair.duet.duration;
    for(const [i,w] of worlds.entries()){
      w.phase.current=t;w.ambient.current=frame/30*.128;
      const fraction=(i===0?divide:100-divide)/100;
      const aspect=size.width*fraction/size.height;
      const {node,score,camera}=w;
      const v=frameFor(node,score,t,1.77,undefined,'normal');
      if(node.id==='who-else'){
        v.eye=[1.24-.63*t,1.57,2.56-.51*t];v.aim=[.46,1.192+.058*t,.053];v.fov=31;
      }else if(node.id==='found'){
        v.aim=[-.31,1.285,.696];v.fov=31;
      }
      if(node.id==='reply-shut')v.aim[2]=-.98+.27*t;
      camera.position.fromArray(v.eye);
      camera.lookAt(...v.aim);
      camera.aspect=aspect;
      // Give the departing Baochai and both girls room in a narrow aperture.
      const breadth=node.id==='feint'?1.22:node.id==='show'?1.16:w.score.visible.length===2?1.23:.78;
      const fov=2*Math.atan(Math.tan(v.fov*Math.PI/360)*Math.max(1,breadth/aspect))*180/Math.PI;
      camera.fov=Math.min(68,fov);
      camera.updateProjectionMatrix();
    }
  },-6);
  useFrame(({gl,size})=>{
    const cut=Math.round(size.width*divide/100);
    gl.getViewport(vp);gl.getScissor(sc);
    const was=gl.getScissorTest();
    gl.setScissorTest(true);
    try{
      for(const [i,w] of worlds.entries()){
        const x=i===0?0:cut,width=i===0?cut:size.width-cut;
        gl.setViewport(x,0,width,size.height);gl.setScissor(x,0,width,size.height);
        gl.render(w.scene,w.camera);
      }
    }finally{
      gl.setViewport(vp);gl.setScissor(sc);gl.setScissorTest(was);
    }
    if(!pair.snapshot().ready&&worlds.every(w=>w.scene.children.length))queueMicrotask(pair.ready);
  },1);
  return <>{worlds.map(w=>createPortal(
    <SceneCast node={w.node} score={w.score} phase={w.phase} ambient={w.ambient}
      frame={frame} settings={settings} fallen={w.node.id==='return-wait'} placed={w.node.id==='scatter'||w.node.id==='return-flowers'} gathered={[]}/>,
    w.scene,{camera:w.camera},
  ))}</>;
}

/** At the end of the story there is no live theatre to share. */
export function CompletedScene(props:PairProps){
  const [version,restart]=useState(0),[lost,setLost]=useState(false);
  const root=useSurface(setLost);
  const {ready}=useSyncExternalStore(props.pair.subscribe,props.pair.snapshot);
  const full=props.settings.quality==='full';
  const retry=()=>{
    for(const n of props.pair.parts){
      const score=scoreFor(n);
      if(score.set!=='peach')useGLTF.clear(setURL(score.set));
      for(const a of score.visible)useGLTF.clear(actorURL(a.id));
    }
    setLost(false);restart(v=>v+1);
  };
  return <div ref={root} className="stage double" data-pair-ready={ready}>
    {!ready&&!lost&&<SlowStart retry={retry}/>}
    <StageError key={version} retry={retry}>
      {lost?<div className="lost-stage" role="alert">绘图设备中断。<button onClick={retry}>恢复画面</button></div>:
      <Canvas frameloop="demand" dpr={full?[1,1.34]:.84} shadows={full?{type:PCFSoftShadowMap}:false}
        gl={{antialias:true,alpha:false,toneMapping:ACESFilmicToneMapping,toneMappingExposure:1.03}}>
        {/* R3F portals retain their initial scene. Replace both portal targets
            together on a cut, keeping the renderer and decoded assets. */}
        <Suspense fallback={null}><DualScene key={props.pair.id} {...props}/></Suspense>
      </Canvas>}
    </StageError>
  </div>;
}
