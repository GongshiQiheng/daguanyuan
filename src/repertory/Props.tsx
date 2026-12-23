import {useEffect, useMemo, useRef, type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {bambooFolio} from './bambooFolio';
import {turnSheet} from './pageTurn';

function makePaper(fan:boolean) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#f9e6bf';
    c.fillRect(0,0,256,256);
    if (fan) {
      c.lineCap = 'round';
      c.strokeStyle = '#675034';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(14,198);c.bezierCurveTo(60,193,94,76,206,48);c.stroke();
      for(let i=0;i<11;i++){
        const x = 60+i*13, y=129-i*7+Math.sin(i*3)*18;
        c.fillStyle=i%3 ? '#b0534b' : '#923327';
        for(let j=0;j<5;j++){
          c.beginPath();c.arc(x+Math.cos(j*1.257)*6,y+Math.sin(j*1.257)*6,4.5,0,Math.PI*2);c.fill();
        }
        c.fillStyle='#e9b85d';c.fillRect(x-2,y-2,5,5);
      }
      c.strokeStyle='#c2924d';c.lineWidth=6;
      c.beginPath();c.arc(128,128,124,0,Math.PI*2);c.stroke();
    } else {
      // Decorative brush marks carry no invented dialogue or verse.
      c.strokeStyle='#73604b';c.lineWidth=1.5;
      c.strokeRect(18,18,220,220);
      c.strokeStyle='#433d33';c.lineWidth=2.7;
      for(let i=0;i<8;i++) for(let j=0;j<12;j++){
        const x=29+i*27,y=30+j*17;
        for(let k=1;k<=3;k++){
          c.beginPath(); c.moveTo(x+Math.sin(i+j*k)*4, y+k*2.4);
          c.lineTo(x+7+Math.cos(i*k)*2,y-2+k*2.4); c.stroke();
        }
      }
      c.strokeStyle='#ae3d31';c.lineWidth=1.8;
      for(const [x,y] of [[116,102],[198,168],[89,66]]){c.beginPath();c.arc(x,y,10,0,Math.PI*2);c.stroke();}
    }
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    return map;
}
export function usePaper(fan:boolean){
  const texture=useMemo(()=>makePaper(fan),[fan]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return texture;
}
export function BoundVolume({phase,still=false,late=false,painted=false}:{phase:RefObject<number>;still?:boolean;late?:boolean;painted?:boolean}) {
  const maps=useMemo(()=>painted?bambooFolio():[makePaper(false)],[painted]);
  useEffect(()=>()=>maps.forEach(m=>m.dispose()),[maps]);
  const leaf=useRef<THREE.PlaneGeometry>(null);
  useFrame(()=>{
    const geometry=leaf.current;if(!geometry)return;
    const positions=geometry.getAttribute('position');
    turnSheet(positions,still?0:phase.current,late);
    positions.needsUpdate=true;geometry.computeVertexNormals();
  });
  return <>
    <mesh frustumCulled={false}><planeGeometry ref={leaf} args={[.18,.23,12,4]}/>
      <meshStandardMaterial map={maps[1]??maps[0]} side={THREE.DoubleSide} color="#fff8ec"/>
    </mesh>{[-1,1].map(s=><group key={s} position={[s*.089,0,0]} rotation-z={s*.119}>
    <mesh position={[0,-.014,0]} castShadow><boxGeometry args={[.181,.009,.244]}/><meshStandardMaterial color="#366169"/></mesh>
    <mesh><boxGeometry args={[.176,.021,.238]}/><meshStandardMaterial color="#e6c794"/></mesh>
    <mesh rotation-x={-Math.PI/2} position={[0,.011,0]}><planeGeometry args={[.177,.231]}/><meshStandardMaterial map={maps[s+1]??maps[0]} side={THREE.DoubleSide}/></mesh>
  </group>)}</>;
}
export function RoundFan() {
  const map = usePaper(true);
  return <>
    <mesh position={[0,.046,0]}><cylinderGeometry args={[.009,.013,.28,12]}/><meshStandardMaterial color="#925437"/></mesh>
    <mesh position={[0,.29,0]}><circleGeometry args={[.158,48]}/><meshStandardMaterial side={THREE.DoubleSide} map={map}/></mesh>
    <mesh position={[0,.29,0]}><torusGeometry args={[.157,.004,5,48]}/><meshStandardMaterial color="#8a5036"/></mesh>
    <mesh position={[0,-.15,0]}><cylinderGeometry args={[.004,.011,.116,8]}/><meshStandardMaterial color="#b04839"/></mesh>
  </>;
}

export function BrushModel(){
  return <>
    <mesh position-y={.155}><cylinderGeometry args={[.006,.008,.246,9]}/><meshStandardMaterial color="#593a28"/></mesh>
    <mesh position-y={.061}><cylinderGeometry args={[.009,.009,.022,9]}/><meshStandardMaterial color="#c79c57"/></mesh>
    <mesh position-y={.024}><cylinderGeometry args={[.011,.001,.048,9]}/><meshStandardMaterial color="#363632"/></mesh>
  </>;
}

export function PorcelainCup({filled=true}:{filled?:boolean}){
  const curve=useMemo(()=>[
    [.001,-.042],[.034,-.042],[.034,-.031],[.028,-.027],[.043,-.022],
    [.054,-.008],[.063,.016],[.065,.036],[.061,.036],[.056,.011],[.044,-.01],[.001,-.028],
  ].map(([x,y])=>new THREE.Vector2(x,y)),[]);
  return <>
    <mesh castShadow><latheGeometry args={[curve,28]}/><meshStandardMaterial color="#edead9" roughness={.28}/></mesh>
    {filled&&<mesh position-y={.025} rotation-x={-Math.PI/2}><circleGeometry args={[.059,28]}/><meshStandardMaterial color="#966222" roughness={.16}/></mesh>}
    {[.016,.029].map(y=><mesh key={y} position-y={y} rotation-x={Math.PI/2}><torusGeometry args={[y===.029?.064:.063,.002,6,32]}/><meshStandardMaterial color="#375e7c"/></mesh>)}
  </>;
}
