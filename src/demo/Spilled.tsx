import {useLayoutEffect,useMemo,useRef,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,DoubleSide,InstancedMesh,Object3D,type Group} from 'three';
import {Hem} from '../repertory/GardenPoetry';
import {fallHands} from '../repertory/demoFall';
import {randomAt} from '../repertory/poetryActions';
import {scatter} from './scatter';

export function Spilled({phase,arrived}:{phase:RefObject<number>;arrived:boolean}){
  const hem=useRef<Group>(null),flowers=useRef<InstancedMesh>(null);
  const brush=useMemo(()=>new Object3D(),[]);
  const previous=useRef(-1);
  const colors=useMemo(()=>['#be3622','#f3806f','#ffd8c2','#e85339','#f3a7ab'].map(c=>new Color(c)),[]);
  const paint=()=>{
    const t=arrived?1:phase.current,m=flowers.current;
    if(!m||previous.current===t)return;
    previous.current=t;
    if(hem.current){
      const hand=fallHands(t);
      hem.current.position.fromArray(hand.center);
      hem.current.rotation.set(.61*hand.pouring,hand.yaw,0,'YXZ');
      hem.current.scale.set(1-hand.release*.5,1-hand.release,.99-hand.release*.98);
      hem.current.visible=hand.release<.996;
    }
    for(let i=0;i<m.count;i++){
      const pos=scatter(t,i),r=.013+.014*randomAt(i+47),ground=pos[1]<.03;
      brush.position.fromArray(pos);
      brush.scale.set(r,.21*r,r*1.4);
      brush.rotation.set(ground?0:.63*Math.cos(i+t*22),i*1.654+t*9,ground?0:.996*Math.sin(i+t*16));
      brush.updateMatrix();
      m.setMatrixAt(i,brush.matrix);
      m.setColorAt(i,colors[i%colors.length]);
    }
    m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor)m.instanceColor.needsUpdate=true;
  };
  useLayoutEffect(()=>{previous.current=-1;paint();});
  useFrame(paint);
  return <>
    <group ref={hem}><Hem/></group>
    <instancedMesh ref={flowers} args={[undefined,undefined,106]} frustumCulled={false}>
      <sphereGeometry args={[1,7,4,0,2*Math.PI,0,1.31]}/>
      <meshStandardMaterial side={DoubleSide} emissive="#a63e38" emissiveIntensity={.11}/>
    </instancedMesh>
  </>;
}
