import {Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject} from 'react';
import {Html, useGLTF} from '@react-three/drei';
import {useFrame, useThree, type RootState, type ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import {viewResources} from '../repertory/viewResources';
import {cloneActorRig,disposeActorRig} from '../repertory/actorRig';
import {finishActor} from '../repertory/actorFinish';
import {fitPairCostume,swingHem} from '../repertory/pairedCostume';
import type {Manifest, Vec3} from '../data/types';
import {actorURL, reserveStage, retryStage, useStageResource} from '../repertory/resources';
import {revisit, useReplay} from '../repertory/navigation';
import {useGarden} from '../state/store';
import {applyHandPose} from './characterHands';
import {deliveryAt,manner} from '../repertory/actorDelivery';
import {freeHands} from '../repertory/actorHands';
import {resetStudyHands} from '../repertory/visitBambooHands';
import {CharacterShadow} from './characterShadow';
import {dailyAttention} from './characterExchange';
import {morph} from '../repertory/rig';
import type {GardenSeason} from './seasonMaterials';
import {dailyGuestName, dailyPose, dailyStep, dailyStop} from './dailySchedule';
import {HeldObject, PoemSheet} from './DailyObjects';
import {poseDailyHands} from './dailyGestures';

type Stop = NonNullable<ReturnType<typeof dailyStop>>;
type Pose = ReturnType<typeof dailyPose>;
type Props = {manifest: Manifest; season: GardenSeason;station?:Stop;answering?:boolean};

function prepareFigure(source: THREE.Object3D, id: string,empty:boolean) {
  const model = cloneActorRig(source), rig: Record<string,THREE.Object3D> = {};
  const surfaces=viewResources();
  surfaces.prepare(model);
  const finish=finishActor(model,id);
  if(empty)fitPairCostume(model,id);
  model.traverse(object=>{
    if (object.name.startsWith(id+'_')) rig[object.name.slice(id.length+1)] = object;
    if (object instanceof THREE.Mesh) {
      object.receiveShadow = true;
      // A moving figure must not leave a silhouette in the garden's cached shadow map.
      object.castShadow = false;
    }
  });
  for (const key of ['book','brush']) if (rig[key]) rig[key].visible = false;
  const shoes = ['left','right'].map((side,i)=>{
    const leg = rig[side+'Leg'];
    return {leg,base:leg.position.clone(),left:i===0};
  });
  const phase = [...id].reduce((sum,c)=>sum+c.charCodeAt(0),0)%11;
  const note=manner(id);
  const scale = rig.body.getWorldScale(new THREE.Vector3()).y;
  const headY = rig.head.getWorldPosition(new THREE.Vector3()).y + scale*.07;

  function animate(pose: Pose,seconds: number,motion: boolean,root:THREE.Group,object:THREE.Group,stop:Stop,index:number,other?:Pose) {
    const t = motion ? seconds : 0;
    const {stride,voice,reach,lift,leftSwing} = pose;
    const breath = motion ? Math.sin(t*1.78+phase) : 0;
    const glance = motion ? Math.sin(t*.59+phase) : 0;
    const face = deliveryAt(id,t,voice,!motion);
    const {listen,incline}=dailyAttention(stop,index,pose,other);
    const attention=listen+.58*voice;
    rig.body.rotation.z = .006*breath+.011*stride;
    rig.skirt.rotation.x = Math.abs(stride)*.02;
    swingHem(rig.skirt,rig.leftArm.position.y);
    rig.head.rotation.set(.016+.019*breath-.041*face.stress+.095*pose.nod+incline+note.chin*attention,
      glance*.057*(1-attention)+pose.look,.021*glance+note.tilt*(attention+.73*pose.nod));
    for(const eye of [rig.leftEye,rig.rightEye])if(eye)eye.rotation.set(
      .2*incline-.049*pose.nod-note.chin*attention,
      THREE.MathUtils.clamp((.23+.061*listen)*pose.look+.018*glance,-.19,.19),0);
    for (const {leg,base,left} of shoes) {
      leg.position.copy(base);
      leg.position.z += left ? reach : -reach;
      leg.position.y += left===leftSwing ? lift : 0;
    }
    for (const part of [rig.face,rig.lashes,rig.brows]) {
      morph(part,'blink',face.blink);
      morph(part,'speak',face.speak);
      morph(part,'smile',(.122*voice+.223*pose.nod+.057*listen)*note.accent);
    }
    morph(rig.face,'round',face.round);
    morph(rig.brows,'question',face.brow+.223*listen*(1-face.blink));
    resetStudyHands(rig);
    for (const key of ['leftArm','rightArm','leftForearm','rightForearm','leftHand','rightHand']) {
      rig[key].rotation.set(0,0,0);
    }
    applyHandPose(rig,'wait',t,motion,0,true,-stride*.11);
    rig.rightArm.rotation.x -= voice*(.11+.1*note.accent);
    rig.rightForearm.rotation.x -= .81*voice+.26*face.stress;
    rig.rightForearm.rotation.z = -.33*voice*note.accent;
    poseDailyHands(rig,root,object,stop,index,pose,t,motion);
    if(stop.objects[index]==='none')freeHands(rig,id,.59*voice+.255*face.stress,breath,1-pose.speed);
    if(stop.objects[index]==='volume'){
      const book=1-Math.max(voice,listen,pose.nod);
      rig.head.rotation.x=THREE.MathUtils.lerp(rig.head.rotation.x,.304+.023*breath,book*(1-.61*pose.speed));
      rig.head.rotation.y*=1-.95*book;
      for(const eye of [rig.leftEye,rig.rightEye]){
        eye.rotation.x=THREE.MathUtils.lerp(eye.rotation.x,.195,book);
        eye.rotation.y=THREE.MathUtils.lerp(eye.rotation.y,.058*glance,book);
      }
    }
    finish.update(t,!motion);
    for (const key of ['leftArm','rightArm','leftForearm','rightForearm']) {
      rig['cloth_'+key]?.quaternion.copy(rig[key].quaternion);
    }
  }
  return {model,rig,animate,headY,scale,dispose(){finish.dispose();surfaces.dispose();disposeActorRig(model)}};
}

/** The two labels share a traversal only for this render. The list is
 * local to the visiting group and cannot retain a previous courtyard. */
export function labelWalls(){
  const walls:THREE.Mesh[]=[];
  let lastFrame:number|undefined;
  return ({scene,gl}:RootState)=>{
    const frame=gl?.info.render.frame;
    if(frame!==undefined&&frame===lastFrame)return walls;
    lastFrame=frame;
    walls.length = 0;
    scene.traverseVisible(o=>{
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
      const m = o.material;
      if (o instanceof THREE.BatchedMesh && (!m.userData?.architecturalRole || m.userData.deliveryPigment)) return;
      if ((m.userData?.referenceFinished || m.userData?.architecturalRole) && /wood|plaster|tile|roof|wall|screen|stone|paper|thatch|brick|jade/i.test(m.name)) walls.push(o);
    });
    return walls;
  };
}

/** Hide the DOM button behind walls and screens when the visitor orbits.
 * Skip instanced vegetation, the batched overview and all character rigs. */
export function labelSightline(headY:number,walls=labelWalls()) {
  const origin = new THREE.Vector3(),head = new THREE.Vector3(),screen = new THREE.Vector3();
  const ray = new THREE.Raycaster(), hits:THREE.Intersection[]=[];
  let checked = -Infinity, visible = false;
  return (state: RootState, figure: THREE.Group, label: HTMLButtonElement, neighbor?: Vec3) => {
    const {camera,size} = state;
    figure.getWorldPosition(head);
    head.y += headY;
    camera.getWorldPosition(origin);
    // R3F's elapsed time restarts on return from a performance. A figure can
    // walk behind a wall even if the camera stays at the identical viewpoint.
    const now=performance.now();
    if (now-checked>=250 || origin.distanceToSquared(ray.ray.origin)>.01) {
      checked = now;
      ray.far = origin.distanceTo(head)-.06;
      ray.set(origin,screen.copy(head).sub(origin).normalize());
      visible = !walls(state).some(wall=>ray.intersectObject(wall,false,hits).length>0);
      hits.length=0;
    }
    screen.copy(head).project(camera);
    const x = screen.x;
    let offset = 0;
    if (neighbor) {
      const otherX = screen.fromArray(neighbor).add(head).project(camera).x;
      const separation = (x-otherX)*size.width*.5;
      offset = Math.sign(separation || 1)*Math.max(0,39-Math.abs(separation)/2);
    }
    screen.copy(head).project(camera);
    const inView = screen.z<1 && screen.z>-1 && Math.abs(x+offset*2/size.width)<.94 && Math.abs(screen.y)<.93;
    label.style.visibility = visible && inView ? 'visible' : 'hidden';
    label.style.transform = 'translate('+offset.toFixed(1)+'px,-54%)';
  };
}

type FigureProps = {stop: Stop; index: number; motion: boolean; elapsed: RefObject<number>;walk:RefObject<number>;reply:RefObject<number>;walls:ReturnType<typeof labelWalls>};
function Figure({stop,index,motion,elapsed,walk,reply,walls}: FigureProps) {
  const id = stop.people[index],url = actorURL(id);
  const source = useGLTF(url,import.meta.env.BASE_URL+'draco/').scene;
  useStageResource(url,source,'actor');
  const empty=stop.objects[index]==='none';
  const figure = useMemo(()=>prepareFigure(source,id,empty),[source,id,empty]);
  const group = useRef<THREE.Group>(null), label = useRef<HTMLButtonElement>(null);
  const holder = useRef<THREE.Group>(null);
  const name = useGarden(s=>s.data?.characters.find(p=>p.id===id)?.name) ?? dailyGuestName(id);
  const labels = useGarden(s=>s.labels);
  const updateLabel = useMemo(()=>labelSightline(figure.headY,walls),[figure.headY,walls]);
  const inspect = ()=>revisit({personId:id,library:true});
  const update = () => {
    const pose = dailyPose(stop,walk.current,index,motion,reply.current);
    const other=stop.companion&&dailyPose(stop,walk.current,1-index,motion,reply.current);
    if (group.current) {
      group.current.position.fromArray(pose.position);
      group.current.rotation.y = pose.yaw;
      if (holder.current) figure.animate(pose,elapsed.current,motion,group.current,holder.current,stop,index,other);
    }
    return {pose,other};
  };
  useLayoutEffect(()=>{update();});
  useEffect(()=>figure.dispose,[figure]);
  useFrame(state=>{
    const {pose,other} = update();
    if (!group.current || !label.current) return;
    const neighbor = other?.position.map((v,i)=>v-pose.position[i]) as Vec3|undefined;
    updateLabel(state,group.current,label.current,neighbor);
  },-3);
  return <group ref={group} name={'daily-'+id} userData={{dailyPerson:id}}>
    <primitive object={figure.model} dispose={null} onClick={(event:ThreeEvent<MouseEvent>)=>{event.stopPropagation();inspect();}}/>
    <HeldObject item={stop.objects[index]!} {...{holder,elapsed,motion}}/>
    <CharacterShadow rig={figure.rig} deck={stop.start[1]>1}/>
    {labels && name && <Html position={[0,figure.headY+.36*figure.scale,0]} center zIndexRange={[15,1]}>
      <button ref={label} type="button" className="sim-person-label" style={{visibility:'hidden'}} data-daily-person={id}
        aria-haspopup="dialog" aria-label={'查看'+name+'的人物关系与相关原著'} title={stop.activity+' · '+(stop.staging??'查看人物与原著')}
        onClick={e=>{e.stopPropagation();inspect();}}>{name}</button>
    </Html>}
  </group>;
}

class Arrival extends Component<{stop: Stop; children: ReactNode},{failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() {return {failed:true};}
  render() {
    if (!this.state.failed) return this.props.children;
    const {stop} = this.props;
    return <Html position={[stop.end[0],stop.end[1]+1,stop.end[2]]} center>
      <button type="button" className="sim-character-retry" onClick={()=>{
        retryStage(stop.people.map(id=>actorURL(id)));
        this.setState({failed:false});
      }}>园中人物暂未载入 · 重试</button>
    </Html>;
  }
}

function DailyGroup({stop,season,answering}:{stop: Stop;season: GardenSeason;answering:boolean}) {
  const elapsed = useRef(0),walk=useRef(0),reply=useRef(0);
  const walls=useMemo(labelWalls,[]);
  const motionSetting = useGarden(s=>s.motion);
  const [reduced,setReduced] = useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const motion = motionSetting && !reduced;
  const invalidate = useThree(s=>s.invalidate);
  useEffect(()=>{
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = ()=>setReduced(media.matches);
    media.addEventListener('change',change);
    return ()=>media.removeEventListener('change',change);
  },[]);
  useEffect(()=>{
    if (!motion) return;
    const timer = window.setInterval(()=>{
      if (!document.hidden && !useReplay.getState().request) invalidate();
    },50);
    return ()=>window.clearInterval(timer);
  },[invalidate,motion]);
  useFrame((_,delta)=>{
    if(!motion){reply.current=answering?1:0;return;}
    if(document.hidden||useReplay.getState().request)return;
    const step=dailyStep(delta,season);
    elapsed.current+=step;
    if(answering)reply.current=Math.abs(reply.current)+step;
    else if(reply.current)reply.current=Math.min(0,-Math.min(.74,Math.abs(reply.current))+step);
    else walk.current+=step;
  },-4);
  return <>
    {stop.people.map((id,index)=><Figure key={id} {...{stop,index,motion,elapsed,walk,reply,walls}}/>)}
    {stop.objects[0]==='leaf' && <PoemSheet {...{stop,elapsed,motion}}/>}
  </>;
}

export default function GardenDaily({manifest,season,station,answering=false}:Props) {
  const id = useGarden(s=>s.selectedPlaceId), time = useGarden(s=>s.timeOfDay);
  const place = manifest.places.find(p=>p.id===id), stop = station??dailyStop(id,time);
  const key=stop?.people.join(',')??'';
  useLayoutEffect(()=>{
    if(key)return reserveStage(key.split(',').map(id=>actorURL(id)));
  },[key]);
  if (!place || !stop) return null;
  return <group position={place.position} name={'garden-daily-'+id}>
    <Arrival key={id+'-'+time} stop={stop}>
      <Suspense fallback={null}><DailyGroup stop={stop} season={season} answering={answering}/></Suspense>
    </Arrival>
  </group>;
}
