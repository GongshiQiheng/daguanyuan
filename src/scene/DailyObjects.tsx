import {useLayoutEffect, useRef, type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import {DoubleSide, Mesh, type Group} from 'three';
import {BoundVolume, PorcelainCup, RoundFan, usePaper} from '../repertory/Props';
import {dailyLeaf} from './dailyGestures';
import {Needlework,Osmanthus,WashBasin} from './dailyCrafts';
import type {DailyObject, Station} from './dailySchedule';

type Timing={elapsed:RefObject<number>;motion:boolean};

// The lantern uses an existing fill light. No new shadow map is required.
function SilkLantern() {
  return <>
    <mesh position-y={-.068}><torusGeometry args={[.069,.005,5,24]}/><meshStandardMaterial color="#ae8042"/></mesh>
    <mesh name="daily-lantern" position-y={-.253} scale={[1,1.2,1]}><sphereGeometry args={[.123,16,10]}/>
      <meshStandardMaterial flatShading color="#ffc18c" emissive="#ff8536" emissiveIntensity={1.5}/>
    </mesh>
    {[-.13,-.376].map(y=><mesh key={y} position-y={y}>
      <cylinderGeometry args={[.080,.080,.032,16]}/><meshStandardMaterial color="#915134" emissive="#742e17"/>
    </mesh>)}
    {[-.168,-.338].map(y=><mesh key={y} position-y={y} rotation-x={Math.PI/2}>
      <torusGeometry args={[.1,.004,5,20]}/><meshStandardMaterial color="#ebaf52" emissive="#933f18"/>
    </mesh>)}
    <mesh position-y={-.465}><cylinderGeometry args={[.008,.02,.15,10]}/><meshStandardMaterial color="#a92f24"/></mesh>
  </>;
}

// Rolled hems are visible from the courtyard. The individual inked verses
// are painted only on the full-size unfolded silk at the writing desk.
function FoldedSilk({ink}:{ink:boolean}){
  return <group name={ink?'silk-inscribed':'silk-plain'}>
    {[-1,1].map(s=><group key={s} position={[s*.007,s*.011,0]} rotation-y={s*.047}>
      <mesh><boxGeometry args={[.304,.021,.187]}/><meshStandardMaterial color={s>0?'#fff2da':'#dcc8ad'}/></mesh>
      <mesh position={[0,.005,.096]} rotation-z={Math.PI/2}>
        <cylinderGeometry args={[.006,.006,.304,7]}/><meshStandardMaterial color={s>0?'#c3937e':'#899f94'}/>
      </mesh>
    </group>)}
    {ink&&<mesh position-y={.023} rotation-x={-Math.PI/2}>
      <planeGeometry args={[.229,.132]}/><SilkInk/>
    </mesh>}
  </group>;
}

function SilkInk(){
  const map=usePaper(false);
  return <meshStandardMaterial map={map}/>;
}

export function HeldObject({item,holder,elapsed,motion}: Timing & {item:DailyObject; holder:RefObject<Group|null>}) {
  const phase=useRef(0);
  useFrame(()=>{
    if (motion && item==='volume') phase.current=.5-.5*Math.cos(elapsed.current*.61);
  },-2);
  useLayoutEffect(()=>{
    holder.current?.traverse(node=>{if(node instanceof Mesh) node.castShadow=false;});
  },[holder,item]);
  return <group ref={holder}>
    {item==='fan' && <RoundFan/>}
    {item==='volume' && <BoundVolume phase={phase} still={!motion}/>}
    {item==='cup' && <PorcelainCup/>}
    {item==='lantern' && <SilkLantern/>}
    {item==='sprig' && <Osmanthus/>}
    {item==='basin' && <WashBasin/>}
    {item==='hoop' && <Needlework elapsed={elapsed} motion={motion}/>}
    {(item==='fold'||item==='inked')&&<FoldedSilk ink={item==='inked'}/>}
  </group>;
}

/** One sheet for the pair, with nonverbal brush marks like those in the reading room. */
export function PoemSheet({stop,elapsed,motion}:Timing & {stop: Station}) {
  const map=usePaper(false);
  const sheet=useRef<Group>(null);
  useFrame(()=>{
    if(!sheet.current)return;
    const {center,turn,tilt}=dailyLeaf(stop,elapsed.current,motion);
    sheet.current.position.copy(center);
    sheet.current.rotation.set(tilt,turn,0,'YXZ');
  },-2);
  return <group ref={sheet} name="daily-poem">
    <mesh><boxGeometry args={[.36,.005,.237]}/><meshStandardMaterial color="#bf8657"/></mesh>
    <mesh rotation-x={-Math.PI/2} position-y={.003}>
      <planeGeometry args={[.351,.229]}/><meshStandardMaterial map={map} side={DoubleSide}/>
    </mesh>
  </group>;
}
