import {Waters,Distance,Keepsake,Particles} from './OutdoorEffects';
import {CreekRock} from '../scene/CreekRockProp';
import {StudyVisits} from './StudyVisits';
import {FestivalProps} from './FestivalProps';
import {TowerProps} from './TowerProps';
import {PictureProps} from './PictureProps';
import {VisitBamboo} from './VisitBamboo';
import {BranchBird} from './BranchBird';
import VisitObjects from './VisitScene';
import WitnessProps from './WitnessProps';
import {FishingScene} from './FishingScene';
import {Smartweed} from './Smartweed';
import {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useFrame} from '@react-three/fiber';
import {WinterProps} from './WinterProps';
import {RainProps} from './RainProps';
import {ChamberProps} from './ChamberProps';
import {IdentityProps} from './IdentityProps';
import {Crane} from './WhiteCrane';
import {GardenPoetry} from './GardenPoetry';
import {RequiemProps} from './RequiemProps';
import {ErrandProps} from './ErrandProps';
import {PeriodObjects} from './PeriodObjects';
import {RidingHorse} from './RidingHorse';
import {StageObjects} from './StageObjects';
import {writingAtDesk} from './blocking';
import {BrushModel} from './Props';
import {inscriptionPen} from './actorPen';
import {poemShot} from './oldKerchiefs';
import {fallingSilk} from './fallingSilk';
import {brushTip,eggAt} from './movement';
import {ease} from './director';
import {Flutter} from './JadeButterfly';
import type {StageShot} from './stagePhase';

export {Flutter};

type Props=StageShot&{inscription?:string};
const pi=Math.PI;
function Moon() {
  return <group position={[1.96,3.376,-6.61]}>
    <mesh><sphereGeometry args={[.407,40,21]}/><meshBasicMaterial fog={false} color="#fff8dc"/></mesh>
    <mesh><planeGeometry args={[4,4]}/><shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending}
      vertexShader="varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
      fragmentShader="varying vec2 v;void main(){float a=length(v-.5)*2.;gl_FragColor=vec4(.94,.86,.65,.34*pow(max(0.,1.-a),3.));}"/></mesh>
  </group>;
}

function Brush({score,phase}:Props){
  const root=useRef<THREE.Group>(null);
  useFrame(()=>{if(root.current)root.current.position.fromArray(brushTip(score,phase.current))});
  return <group ref={root} rotation={[.036,0,-.176]} name="writing-brush"><BrushModel/></group>;
}

function SilkPen({phase}:Props){
  const pen=useMemo(inscriptionPen,[]);
  useEffect(()=>pen.dispose,[pen]);
  useFrame(()=>pen.update(phase.current));
  return <primitive object={pen.mesh} dispose={null}/>;
}
function Garments({score,phase}:Props){
  const silk=useMemo(fallingSilk,[]);
  useEffect(()=>silk.dispose,[silk]);
  useFrame(()=>silk.update(score.beat.id==='empty'?phase.current:0));
  return <>
    <mesh name="silk-garments" frustumCulled={false} geometry={silk.geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={.689}/>
    </mesh>
    <mesh name="silk-contact" frustumCulled={false} geometry={silk.shade}>
      <meshBasicMaterial vertexColors transparent depthWrite={false}/>
    </mesh>
  </>;
}
function Egg({phase}:Props){
  const root=useRef<THREE.Mesh>(null),chopsticks=useRef<THREE.Group>(null);
  useFrame(()=>{
    const t=phase.current;
    if(!root.current||!chopsticks.current)return;
    root.current.position.fromArray(eggAt(t));
    const tip=root.current.position.clone();
    if(t>.512)tip.fromArray(eggAt(.512));
    const handle=new THREE.Vector3(.19,1.084+.11*ease(t,.21,.52),.534);
    chopsticks.current.visible=t>.12&&t<.81;
    chopsticks.current.position.copy(handle);
    chopsticks.current.scale.z=handle.distanceTo(tip);
    chopsticks.current.lookAt(chopsticks.current.parent?.localToWorld(tip)??tip);
  });
  return <>
    <mesh ref={root} scale={[.034,.044,.034]}><sphereGeometry args={[1,16,12]}/><meshStandardMaterial color="#fff1cc"/></mesh>
    <group ref={chopsticks}>{[-1,1].map(s=><mesh key={s} position={[s*.026,0,.5]} rotation-x={pi/2}>
      <cylinderGeometry args={[.006,.008,1,9]}/><meshStandardMaterial color="#82442c"/>
    </mesh>)}</group>
  </>;
}

const outdoors=new Set(['lunargate','gate','peach','stream','peonies','wall','shore','boat','bridge','snow','pavilion','crossing','bamboo','moss','roses','rockery','threshold','sedan']);
// These cues can be repeated inside a real courtyard. The local stage
// remains in metres, the building and its ambient effects stay outside.
export function TableEffects(props:Props) {
  const {score}=props;
  return <>
    <StageObjects {...props}/>
    <VisitBamboo {...props}/>
    <StudyVisits {...props}/>
    <PictureProps {...props}/>
    <PeriodObjects {...props}/>
    {writingAtDesk(score)&&(score.id===poemShot?<SilkPen {...props}/>:<Brush {...props}/>)}
    {score.scene.id==='original80.074.search-chest'&&<Garments {...props}/>}
    {score.beat.id==='egg'&&<Egg {...props}/>}
  </>;
}

export default function StageEffects(props:Props) {
  const {score}=props;
  return <>
    {outdoors.has(score.set)&&<Distance season={score.night?'moon':['snow','shore','boat'].includes(score.set)?'cold':'warm'}/>}
    {score.set==='lunargate'&&<BranchBird {...props}/>}
    <TableEffects {...props}/>
    {score.scene.id==='original80.076.miaoyu-arrives'&&<CreekRock/>}
    <FestivalProps {...props}/>
    <TowerProps {...props}/>
    <VisitObjects {...props}/>
    {score.scene.id==='cheng120.081.revisit'&&<FishingScene {...props}/>}
    <WitnessProps {...props}/>
    {score.set==='bridge'&&score.scene.id==='original80.079.match'&&<Smartweed {...props}/>}
    <ErrandProps {...props}/>
    <RequiemProps {...props}/>
    <GardenPoetry {...props}/>
    <WinterProps {...props}/>
    <RainProps {...props}/>
    <ChamberProps {...props}/>
    <IdentityProps {...props}/>
    {score.set==='crossing'&&score.visible.some(a=>a.id==='xuepan')&&<RidingHorse phase={props.phase}/>}
    {(score.scene.id.endsWith('026.handkerchief')||score.set==='pavilion'&&score.side==='inner'&&score.beat.id==='hear')&&<Keepsake {...props}/>}
    {['pavilion','stream','snow','peach','bridge','crossing','boat','vision'].includes(score.set)&&<Waters {...props}/>}
    {score.set==='pavilion'&&score.side!=='inner'&&score.beat.id==='chase'&&[0,1].map(i=><Flutter {...props} index={i} key={i}/>)}
    {score.beat.id==='crane'&&<Crane {...props}/>}
    {score.set==='stream'&&score.night&&<Moon/>}
    {['peach','gate','snow','wall','boat','shore','peonies','vision'].includes(score.set)&&<Particles {...props}/>}
  </>;
}
