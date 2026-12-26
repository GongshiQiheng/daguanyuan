import {lazy,Suspense,useEffect, useMemo, useRef, useState,type RefObject} from 'react';
import {useShallow} from 'zustand/react/shallow';
import {Html, Line} from '@react-three/drei';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {agentIds, type AgentId} from '../simulation/types';
import {displayedWorld, useSimulation, useWorldHidden} from '../simulation/store';
import {agentColors, currentWorld} from '../simulation/world';
import {commandDuration,prepareRoute, routePoint, turnToward} from '../simulation/presentation';
import {useGarden} from '../state/store';
import {RenderGuard} from '../repertory/RenderGuard';
import {applyLens, characterFrame,subjectBounds} from './cameraFraming';
import {characterPortraitHeight} from './characterPresentation';
import {phrasing,worldGesture} from './characterExchange';

const GardenCharacter=lazy(()=>import('./GardenCharacter'));
const actionLabels: Record<string, string> = {read: '读书', write: '写字', rest: '歇息', observe: '观望', wait: '等候', move: '行走', talk: '交谈'};

function Figure({id, motion}: {id: AgentId; motion: boolean}) {
  const visual = useRef<THREE.Group>(null);
  const group = useRef<THREE.Group>(null), label = useRef<HTMLButtonElement>(null);
  const state=useSimulation(useShallow(s=>({
    world:s.preview??(s.journal?currentWorld(s.journal):null),playback:s.playback,sceneRevision:s.sceneRevision,
    phase:s.phase,actor:s.actor,focused:s.focused,paused:s.paused,playbackRate:s.playbackRate,
    open:s.open,inspect:s.inspect,cameraMode:s.cameraMode,
  })));
  const {world}=state;
  const actor = world?.agents[id];
  const active = state.playback?.command.action.agent === id ? state.playback : null;
  const route = useMemo(() => prepareRoute(active?.command.path ?? []), [active]);
  const completed = useRef(false);
  const attention = useRef(new THREE.Vector3());
  useEffect(() => {completed.current = false; attention.current.set(0,0,0);}, [active?.id]);
  useEffect(() => {if (actor && group.current) group.current.position.fromArray(actor.position);}, [actor?.position[0], actor?.position[1], actor?.position[2], state.sceneRevision]);
  const conversing = state.phase === 'conversing' && state.actor === id;
  const [answer,setAnswer]=useState<ReturnType<typeof phrasing>|null>(null);
  const remaining=useRef(0);
  // A waiting request has no spoken text. Respond only to a newly saved
  // answer to this player, never on open, cancel or journal restore.
  useEffect(()=>useSimulation.subscribe((next,prev)=>{
    if(!motion||!next.open||(next.phase!=='ready'&&next.phase!==prev.phase)||
      (prev.phase==='ready'&&next.sceneRevision!==prev.sceneRevision)){
      if(remaining.current){remaining.current=0;setAnswer(null)}
      return;
    }
    if(prev.phase!=='conversing'||prev.actor!==id||!next.journal||next.journal===prev.journal)return;
    const line=currentWorld(next.journal).conversations?.at(-1);
    if(line?.agent===id&&(!prev.journal||currentWorld(prev.journal).conversations?.at(-1)?.id!==line.id)){
      remaining.current=THREE.MathUtils.clamp(.16*line.reply.length,1.6,5);
      setAnswer(phrasing(line.reply,remaining.current));
    }
  }),[id,motion]);
  const turn=state.playback?.command.action;
  const replying=motion&&answer!==null&&!state.playback&&!conversing;
  const {pose,listening}=worldGesture(id,actor?.currentAction?.action,turn,conversing,replying);
  const partner=turn?.action==='talk'?(listening?turn.agent:turn.agent===id?agentIds.find(key=>key===turn.target):null):null;
  const speaker=partner&&world?.agents[partner];
  const engage=conversing||replying||!!speaker;
  const exchange=useMemo(()=>{
    const line=active?.command.action.action==='talk'?
      phrasing(active.command.action.content??'',commandDuration(active.command,route.length)):answer??undefined;
    return {target:new THREE.Vector3(),seconds:0,line};
  },[answer,conversing,active,route.length,state.playback?.id]);
  useFrame(({camera}, delta) => {
    if (!group.current || !actor) return;
    if (label.current) {
      const visibility=state.focused===id||camera.position.distanceToSquared(group.current.position)<18*18?'visible':'hidden';
      if(label.current.style.visibility!==visibility)label.current.style.visibility=visibility;
    }
    // The authored entrance road node sits below its cut-stone landing (GLB top y=.494).
    if(visual.current) {const p=group.current.position;visual.current.position.y=Math.abs(p.x)<1.5&&p.z>140&&p.z<142.9?Math.max(0,.50-p.y):0;}
    if (state.paused || document.hidden) return;
    const g = group.current;
    const face = (point: THREE.Vector3 | number[]) => {
      const target = Array.isArray(point) ? new THREE.Vector3(...point) : point;
      const angle = Math.atan2(target.x - g.position.x, target.z - g.position.z);
      g.rotation.y = motion ? turnToward(g.rotation.y, angle, delta) : angle;
    };
    if(engage){
      if(speaker&&partner){
        exchange.target.fromArray(speaker.position);
        exchange.target.y+=characterPortraitHeight(partner);
      }else exchange.target.copy(camera.position);
      exchange.seconds+=Math.min(delta,.1)*state.playbackRate;
      face(exchange.target);
    }
    if(replying){
      remaining.current-=Math.min(delta,.1)*state.playbackRate;
      if(remaining.current<=0){remaining.current=0;setAnswer(null)}
    }
    if (!active || completed.current) return;
    const progress = active.progress();
    if(exchange.line)exchange.seconds=progress*exchange.line.duration;
    if (route.length > .01) {
      const distance = route.length * (progress * progress * (3 - 2 * progress));
      const point = routePoint(route, distance), ahead = routePoint(route, Math.min(route.length, distance + .6));
      g.position.fromArray(point);
      if (distance < route.length - .01) face(ahead);
    } else if (active.command.face&&!engage) face(active.command.face);
    else if (['read','write','rest'].includes(active.command.action.action)) {
      // Pick a presentation-facing direction once, then keep it while the
      // visitor orbits. Dialogue still faces its actual conversation partner.
      if (attention.current.lengthSq() === 0) attention.current.copy(camera.position);
      face(attention.current);
    }
    if (progress >= 1) {completed.current = true; active.done();}
  }, -4);
  if (!actor || !actor.alive) return null;
  const gathering=world?.gathering;
  const tea=!!(gathering?.kind==='tea' && gathering.participants.includes(id) &&
    actor.location===gathering.place && actor.spot==='court' && (gathering.status==='pending' ||
      gathering.status==='completed'&&gathering.finishedTick===world?.tick));
  return <group ref={group} name={`simulation-${id}`} userData={{simulationAgent: id}}>
    <group ref={visual} onClick={e => {if (!state.open) return; e.stopPropagation(); state.inspect(id);}}>
      <RenderGuard fallback={<Html position={[0,1.1,0]} center><span className="sim-character-loading" role="alert">造型未能打开，请刷新。</span></Html>}>
        <Suspense fallback={null}>
          <GardenCharacter id={id} pose={pose} tea={tea} paused={state.paused} motion={motion} rate={state.playbackRate}
            exchange={engage?exchange:undefined} listening={listening}/>
        </Suspense>
      </RenderGuard>
    </group>
    {state.focused === id && state.cameraMode==='follow' && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0,.035,0]}><ringGeometry args={[.43,.455,48]}/><meshBasicMaterial color="#F2E9D8" transparent opacity={.31} side={THREE.DoubleSide} depthWrite={false}/></mesh>}
    {state.open && (state.focused!==id || state.cameraMode==='follow') && <Html position={[0,2.16,0]} center zIndexRange={[15,1]}><button ref={label} className="sim-person-label" data-agent={id} data-nearby={agentIds.some(other => other !== id && world?.agents[other].location === actor.location)} aria-pressed={state.focused === id} onClick={() => state.inspect(id)}><i style={{background:agentColors[id]}}/>{actor.name}<small>{active ? actionLabels[active.command.action.action] : ''}</small></button></Html>}
  </group>;
}

function FollowCamera({company}:{company:RefObject<THREE.Group|null>}) {
 const {controls,camera,invalidate,size}=useThree();
 const state=useSimulation(useShallow(s=>({
   focused:s.focused,cameraMode:s.cameraMode,focusRevision:s.focusRevision,sceneRevision:s.sceneRevision,
 })));
 const initialized=useRef(false),previous=useRef<THREE.Vector3|null>(null),cancelled=useRef(false);
 const offset=useRef(new THREE.Vector3()),aim=useRef(new THREE.Vector3());
 const safe=useRef({top:0,bottom:0});
 useEffect(()=>{
  const main=document.getElementById('garden-main');if(!main)return;
  const parts=['.sim-stage-top','.sim-stage-roster','.sim-stage-bottom'].map(s=>main.querySelector(s)).filter((e):e is Element=>!!e);
  const update=()=>{const m=main.getBoundingClientRect();let top=0,bottom=0;
   for(const element of parts){const r=element.getBoundingClientRect();if(!r.height)continue;if(element.matches('.sim-stage-bottom'))bottom=m.bottom-r.top+12;else top=Math.max(top,r.bottom-m.top+12);}
   if(top!==safe.current.top||bottom!==safe.current.bottom){safe.current={top,bottom};initialized.current=false;invalidate();}
  };
  const observer=new ResizeObserver(update);observer.observe(main);parts.forEach(p=>observer.observe(p));update();return()=>observer.disconnect();
 },[controls,invalidate]);
 useEffect(()=>{initialized.current=false;cancelled.current=false;previous.current=null;invalidate();},[state.focused,state.cameraMode,state.focusRevision,state.sceneRevision,size.width,size.height,controls,invalidate]);
 useEffect(()=>{const c=controls as unknown as {addEventListener?:(name:string,fn:()=>void)=>void;removeEventListener?:(name:string,fn:()=>void)=>void};const release=()=>{cancelled.current=true;};c?.addEventListener?.('controlstart',release);return()=>c?.removeEventListener?.('controlstart',release);},[controls]);
 useFrame(()=>{
  if(!state.focused||!controls||cancelled.current||!(camera instanceof THREE.PerspectiveCamera))return;
  // Only these direct children are actors. A scene-wide lookup also
  // traverses the entire garden and every preceding rig on each frame.
  const object=company.current?.children.find(child=>child.userData.simulationAgent===state.focused);
  if(!object)return;
  const position=object.position,c=controls as unknown as {setLookAt:(x:number,y:number,z:number,tx:number,ty:number,tz:number,smooth:boolean)=>void};
  if(!initialized.current){
   // A loaded LOD replacement has the same anatomical frame. Only wait
   // for a face while computing a new shot, then follow the group itself.
   let subject=object.getObjectByName(`${state.focused}_face`);
   if(!subject)return;
   const portrait=state.cameraMode==='portrait';applyLens(camera,size.width,size.height,portrait?'portrait':'character');
   // A moving shadow lives under the same root, but the framing box belongs
   // to the actor alone. Its projected shadow can extend several metres.
   object.updateMatrixWorld(true);
   while(subject.parent&&subject!==object&&subject.userData.simulationSubject!==state.focused)subject=subject.parent;
   const box=subjectBounds(subject);
   if(box.isEmpty())box.set(position.clone().add(new THREE.Vector3(-.55,0,-.4)),position.clone().add(new THREE.Vector3(.55,1.9,.4)));
   const direction=new THREE.Vector3(portrait?.10:.35,portrait?.03:state.cameraMode==='follow'?.35:.14,1).applyAxisAngle(new THREE.Vector3(0,1,0),object.rotation.y);
   const frame=characterFrame(box,direction,size.width,size.height,camera.fov,state.cameraMode,characterPortraitHeight(state.focused),safe.current);
   offset.current.fromArray(frame.position).sub(position);aim.current.fromArray(frame.target).sub(position);
   c.setLookAt(...frame.position,...frame.target,false);
   previous.current=position.clone();initialized.current=true;
  }else if(previous.current&&previous.current.distanceTo(position)>.005){
   const destination=position.clone().add(offset.current),target=position.clone().add(aim.current);c.setLookAt(destination.x,destination.y,destination.z,target.x,target.y,target.z,false);previous.current.copy(position);
  }
 }, -2);
 return null;
}

export default function SimulationActors(){
  const hidden=useWorldHidden();
  const company=useRef<THREE.Group>(null);
  const state=useSimulation(useShallow(s=>({
    open:s.open,journal:!!s.journal,preview:s.preview,playback:s.playback,paused:s.paused,
    focusRevision:s.focusRevision,sceneRevision:s.sceneRevision,
  })));
  const loaded=useGarden(s=>s.loaded),gardenMotion=useGarden(s=>s.motion),invalidate=useThree(s=>s.invalidate);
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const motion=gardenMotion&&!reduced;
  useEffect(()=>{const mq=window.matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setReduced(mq.matches);mq.addEventListener('change',change);return()=>mq.removeEventListener('change',change);},[]);
  useEffect(()=>{useSimulation.setState({sceneReady:loaded});return()=>{useSimulation.setState({sceneReady:false});};},[loaded]);
  useEffect(()=>{invalidate();},[state.preview,state.playback,state.focusRevision,state.sceneRevision,state.paused,invalidate]);
  useEffect(()=>{
    if(hidden||!state.open||state.paused)return;
    let timer:ReturnType<typeof setInterval>|undefined;
    const wake=()=>{
      clearInterval(timer);
      if(document.hidden)return;
      invalidate();
      if(motion&&!state.playback)timer=setInterval(()=>invalidate(),50);
    };
    document.addEventListener('visibilitychange',wake);
    wake();
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',wake)};
  },[state.open,state.paused,state.playback,motion,invalidate,hidden]);
  useFrame(root=>{
    const {scene}=root;
    if(state.open&&!hidden&&state.playback&&!state.paused&&!document.hidden)invalidate();
    if(import.meta.env.MODE==='test')(window as any).__simulationTest={
      state:()=>useSimulation.getState(),world:displayedWorld,
      positions:()=>Object.fromEntries(agentIds.map(id=>[id,scene.getObjectByName(`simulation-${id}`)?.position.toArray()])),
      poses:()=>Object.fromEntries(agentIds.map(id=>[id,['head','leftArm','rightArm','leftLeg','rightLeg'].map(part=>scene.getObjectByName(`${id}_${part}`)?.rotation.toArray())])),
      renderState:()=>({frameloop:root.frameloop,active:root.internal.active,priority:root.internal.priority,frames:root.internal.frames,subscribers:root.internal.subscribers.length,lost:root.gl.getContext().isContextLost()}),
    };
  });
  const path=state.playback?.command.path;
  if(!state.open||hidden||!state.journal)return null;
  return <><group ref={company}>{agentIds.map(id=><Figure key={id} id={id} motion={motion}/>)}{path&&path.length>1&&<Line points={path.map(p=>[p[0],p[1]+.04,p[2]])} lineWidth={1.3} color="#E3D5B6" transparent opacity={.42}/>}</group><FollowCamera company={company}/></>;
}
