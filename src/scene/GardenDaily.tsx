import {Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject} from 'react';
import {Html, useGLTF} from '@react-three/drei';
import {useFrame, useThree, type RootState, type ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import {viewResources} from '../repertory/viewResources';
import {cloneActorRig,disposeActorRig} from '../repertory/actorRig';
import type {Manifest, Vec3} from '../data/types';
import {actorURL, reserveStage, retryStage, useStageResource} from '../repertory/resources';
import {revisit, useReplay} from '../repertory/navigation';
import {useGarden} from '../state/store';
import {applyHandPose} from './characterHands';
import {facePerformance} from './characterPresentation';
import type {GardenSeason} from './seasonMaterials';
import {dailyGuestName, dailyPose, dailyStep, dailyStop} from './dailySchedule';
import {HeldObject, PoemSheet} from './DailyObjects';
import {poseDailyHands} from './dailyGestures';

type Stop = NonNullable<ReturnType<typeof dailyStop>>;
type Pose = ReturnType<typeof dailyPose>;
type Props = {manifest: Manifest; season: GardenSeason};

function prepareFigure(source: THREE.Object3D, id: string) {
  const model = cloneActorRig(source), rig: Record<string,THREE.Object3D> = {};
  const surfaces=viewResources();
  surfaces.prepare(model);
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
  const scale = rig.body.getWorldScale(new THREE.Vector3()).y;
  const headY = rig.head.getWorldPosition(new THREE.Vector3()).y + scale*.07;

  function animate(pose: Pose,seconds: number,motion: boolean,root:THREE.Group,object:THREE.Group,stop:Stop,index:number) {
    const t = motion ? seconds : 0;
    const {stride,voice,reach,lift,leftSwing} = pose;
    const breath = motion ? Math.sin(t*1.78+phase) : 0;
    const glance = motion ? Math.sin(t*.59+phase) : 0;
    rig.body.rotation.z = .006*breath+.011*stride;
    rig.skirt.rotation.x = Math.abs(stride)*.02;
    const incline=stop.people[1]==='jialan' ? (index===0?.16:-.16)*(1-pose.speed) : 0;
    rig.head.rotation.set(.015+.023*breath+.038*voice*Math.sin(t*4)+.11*pose.nod+incline,
      glance*.071+pose.look,.021*glance-.035*voice);
    for(const eye of [rig.leftEye,rig.rightEye])if(eye)eye.rotation.set(.04*pose.nod,.12*pose.look+.023*glance,0);
    for (const {leg,base,left} of shoes) {
      leg.position.copy(base);
      leg.position.z += left ? reach : -reach;
      leg.position.y += left===leftSwing ? lift : 0;
    }
    const face = facePerformance(t,phase,'talk',motion);
    for (const mesh of [rig.face,rig.lashes] as THREE.Mesh[]) {
      if (!mesh?.morphTargetDictionary || !mesh.morphTargetInfluences) continue;
      const {blink,speak} = mesh.morphTargetDictionary;
      if (blink!==undefined) mesh.morphTargetInfluences[blink] = face.blink;
      if (speak!==undefined) mesh.morphTargetInfluences[speak] = face.speak*voice;
    }
    for (const key of ['leftArm','rightArm','leftForearm','rightForearm','leftHand','rightHand']) {
      rig[key].rotation.set(0,0,0);
    }
    applyHandPose(rig,'wait',t,motion,0,true,-stride*.11);
    rig.rightArm.rotation.x -= voice*.21;
    rig.rightForearm.rotation.x -= voice*(.88+.1*Math.sin(t*4));
    rig.rightForearm.rotation.z = -.35*voice;
    poseDailyHands(rig,root,object,stop,index,pose,t,motion);
    for (const key of ['leftArm','rightArm','leftForearm','rightForearm']) {
      rig['cloth_'+key]?.quaternion.copy(rig[key].quaternion);
    }
  }
  return {model,animate,headY,scale,dispose(){surfaces.dispose();disposeActorRig(model)}};
}

/** Hide the DOM button behind walls and screens when the visitor orbits.
 * Skip instanced vegetation, the batched overview and all character rigs. */
export function labelSightline(headY:number) {
  const origin = new THREE.Vector3(),head = new THREE.Vector3(),screen = new THREE.Vector3();
  const ray = new THREE.Raycaster(), walls: THREE.Mesh[] = [];
  let checked = -Infinity, visible = false;
  return (state: RootState, figure: THREE.Group, label: HTMLButtonElement, neighbor?: Vec3) => {
    const {camera,scene,size} = state;
    figure.getWorldPosition(head);
    head.y += headY;
    camera.getWorldPosition(origin);
    // R3F's elapsed time restarts on return from a performance. A figure can
    // walk behind a wall even if the camera stays at the identical viewpoint.
    const now=performance.now();
    if (now-checked>=250 || origin.distanceToSquared(ray.ray.origin)>.01) {
      checked = now;
      walls.length = 0;
      scene.traverseVisible(o=>{
        if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
        const m = o.material;
        if (o instanceof THREE.BatchedMesh && (!m.userData?.architecturalRole || m.userData.deliveryPigment)) return;
        if ((m.userData?.referenceFinished || m.userData?.architecturalRole) && /wood|plaster|tile|roof|wall|screen|stone|paper|thatch|brick|jade/i.test(m.name)) walls.push(o);
      });
      ray.far = origin.distanceTo(head)-.06;
      ray.set(origin,screen.copy(head).sub(origin).normalize());
      visible = ray.intersectObjects(walls,false).length===0;
    }
    screen.copy(head).project(camera);
    const x = screen.x;
    let offset = 0;
    if (neighbor) {
      const otherX = screen.copy(head).add(new THREE.Vector3(...neighbor)).project(camera).x;
      const separation = (x-otherX)*size.width*.5;
      offset = Math.sign(separation || 1)*Math.max(0,39-Math.abs(separation)/2);
    }
    screen.copy(head).project(camera);
    const inView = screen.z<1 && screen.z>-1 && Math.abs(x+offset*2/size.width)<.94 && Math.abs(screen.y)<.93;
    label.style.visibility = visible && inView ? 'visible' : 'hidden';
    label.style.transform = 'translate('+offset.toFixed(1)+'px,-54%)';
  };
}

// A soft moving contact shadow is separate from the cached sun map. Limit its
// length on a raised deck so the shadow cannot hang over open water.
function FootShadow({deck}:{deck:boolean}) {
  const night = useGarden(s=>s.timeOfDay==='night');
  const uniforms = useMemo(()=>({
    sun:{value:night?new THREE.Vector2(74/98,76/98):new THREE.Vector2(80/62,42/62)},
    opacity:{value:deck?0:night?.16:.31},
  }),[night,deck]);
  return <mesh rotation={[-Math.PI/2,0,0]} position={[0,.012,0]}>
    <planeGeometry args={[5.7,4.3]}/>
    <shaderMaterial key={String(night)+'/'+String(deck)} uniforms={uniforms} transparent depthWrite={false}
      vertexShader={'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'}
      fragmentShader={`varying vec2 p;
        uniform vec2 sun;
        uniform float opacity;
        void main(){
          vec2 axis=normalize(sun);
          float u=dot(p,axis)/length(sun);
          float v=abs(dot(p,vec2(axis.y,-axis.x)));
          float hem=.23+.10*smoothstep(.70,1.05,u)-.19*smoothstep(1.14,1.49,u);
          float blur=.045+.091*max(0.,u);
          float body=(1.-smoothstep(hem-blur,hem+blur,v))*smoothstep(-.17,.01,u)*(1.-smoothstep(1.49,1.82,u));
          float contact=.57*pow(1.-smoothstep(.04,.39,length(p)),1.8);
          gl_FragColor=vec4(.028,.037,.033,max(contact,opacity*body));
        }`}/>
  </mesh>;
}

type FigureProps = {stop: Stop; index: number; motion: boolean; elapsed: RefObject<number>};
function Figure({stop,index,motion,elapsed}: FigureProps) {
  const id = stop.people[index],url = actorURL(id);
  const source = useGLTF(url,import.meta.env.BASE_URL+'draco/').scene;
  useStageResource(url,source,'actor');
  const figure = useMemo(()=>prepareFigure(source,id),[source,id]);
  const group = useRef<THREE.Group>(null), label = useRef<HTMLButtonElement>(null);
  const shadow = useRef<THREE.Group>(null), holder = useRef<THREE.Group>(null);
  const name = useGarden(s=>s.data?.characters.find(p=>p.id===id)?.name) ?? dailyGuestName(id);
  const labels = useGarden(s=>s.labels);
  const updateLabel = useMemo(()=>labelSightline(figure.headY),[figure.headY]);
  const inspect = ()=>revisit({personId:id,library:true});
  const update = () => {
    const pose = dailyPose(stop,elapsed.current,index,motion);
    if (group.current) {
      group.current.position.fromArray(pose.position);
      group.current.rotation.y = pose.yaw;
      if (shadow.current) shadow.current.rotation.y = -pose.yaw;
      if (holder.current) figure.animate(pose,elapsed.current,motion,group.current,holder.current,stop,index);
    }
    return pose;
  };
  useLayoutEffect(()=>{update();});
  useEffect(()=>figure.dispose,[figure]);
  useFrame(state=>{
    const current = update();
    if (!group.current || !label.current) return;
    const other = stop.companion && dailyPose(stop,elapsed.current,1-index,motion).position;
    const neighbor = other?.map((v,i)=>v-current.position[i]) as Vec3|undefined;
    updateLabel(state,group.current,label.current,neighbor);
  },-3);
  return <group ref={group} name={'daily-'+id} userData={{dailyPerson:id}}>
    <primitive object={figure.model} dispose={null} onClick={(event:ThreeEvent<MouseEvent>)=>{event.stopPropagation();inspect();}}/>
    <HeldObject item={stop.objects[index]!} {...{holder,elapsed,motion}}/>
    <group ref={shadow} scale={figure.scale}><FootShadow deck={stop.start[1]>1}/></group>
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

function DailyGroup({stop,season}:{stop: Stop;season: GardenSeason}) {
  const elapsed = useRef(0);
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
    if (motion && !document.hidden && !useReplay.getState().request) elapsed.current += dailyStep(delta,season);
  },-4);
  return <>
    {stop.people.map((id,index)=><Figure key={id} {...{stop,index,motion,elapsed}}/>)}
    {stop.objects[0]==='leaf' && <PoemSheet {...{stop,elapsed,motion}}/>}
  </>;
}

export default function GardenDaily({manifest,season}:Props) {
  const id = useGarden(s=>s.selectedPlaceId), time = useGarden(s=>s.timeOfDay);
  const place = manifest.places.find(p=>p.id===id), stop = dailyStop(id,time);
  const key=stop?.people.join(',')??'';
  useLayoutEffect(()=>{
    if(key)return reserveStage(key.split(',').map(id=>actorURL(id)));
  },[key]);
  if (!place || !stop) return null;
  return <group position={place.position} name={'garden-daily-'+id}>
    <Arrival key={id+'-'+time} stop={stop}>
      <Suspense fallback={null}><DailyGroup stop={stop} season={season}/></Suspense>
    </Arrival>
  </group>;
}
