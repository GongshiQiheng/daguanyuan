import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import type {StageShot as Shot} from './stagePhase';
import {between,ease} from './staging';
import {usePaper} from './Props';
import {coalBrazier,manuscriptFurniture} from './coalBrazier';
import {coalAt} from './coalFire';
import {remnantHeat,singedPaper} from './coalPaper';
import {burning,oldClothAt,pagesRest,rescueAt} from './manuscript';

const pi=Math.PI;

type Furniture=ReturnType<typeof manuscriptFurniture>;

function LinenBox({furniture,...p}:Shot&{furniture:Furniture}){
  const pale=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!pale.current)return;
    const t=p.score.beat.id==='old-cloth'?p.phase.current:1;
    const k=oldClothAt(t);
    pale.current.position.fromArray(k.blank);
    pale.current.rotation.z=.15*between(t,.078,.273,.069);
    furniture.hinge.rotation.x=p.score.beat.id==='old-cloth'?2.836*k.lid:0;
  });
  return <>
    <primitive object={furniture.chest} dispose={null}/>
    <group name="plain-handkerchief" ref={pale}>
      <mesh><boxGeometry args={[.131,.013,.129]}/><meshStandardMaterial color="#fffcf1"/></mesh>
      <mesh rotation-y={.134} position-y={.006}><boxGeometry args={[.119,.006,.136]}/><meshStandardMaterial color="#f9f6e7"/></mesh>
    </group>
  </>;
}

function FireTable({furniture,...p}:Shot&{furniture:Furniture}){
  const scrap=useRef<THREE.Group>(null);
  const coal=useRef<THREE.MeshBasicMaterial>(null);
  const embers=useMemo(remnantHeat,[]);
  useLayoutEffect(()=>()=>embers.dispose(),[embers]);
  useFrame(()=>{
    if(!scrap.current||!coal.current)return;
    const t=p.phase.current,r=rescueAt(t);
    furniture.low.position.fromArray(r.table);
    scrap.current.position.fromArray(r.point);
    scrap.current.rotation.set((-.165-.51*r.lift)*(1-r.fall),.216+r.fall*.857,.693*Math.sin(pi*r.fall));
    scrap.current.scale.setScalar(1-.295*r.out);
    coal.current.opacity=(1-r.out)*(.827+.166*Math.sin(113*t));
  });
  return <>
    <primitive object={furniture.low} dispose={null}/>
    <group name="rescued-paper" ref={scrap}>
      <mesh castShadow><boxGeometry args={[.15,.006,.116]}/><meshStandardMaterial color="#5b3326"/></mesh>
      <mesh position={[-.014,.004,-.016]} rotation-y={-.133}><boxGeometry args={[.113,.004,.087]}/><meshStandardMaterial color="#d5ac77"/></mesh>
      <mesh position={[.011,.004,.003]} rotation-y={.307}><boxGeometry args={[.166,.008,.081]}/><meshBasicMaterial map={embers} ref={coal} transparent depthWrite={false} toneMapped={false}/></mesh>
      {[-1,0,1].map(i=><mesh key={i} position={[.021*i-.024,.01,-.016]}>
        <boxGeometry args={[.004,.001,.069]}/><meshStandardMaterial color="#654331"/></mesh>)}
    </group>
  </>;
}

export function LostPages(p:Shot){
  const map=usePaper(false);
  const leaf=useRef<THREE.Group>(null);
  const fire=useMemo(coalBrazier,[]);
  const furniture=useMemo(manuscriptFurniture,[]);
  const paper=useMemo(singedPaper,[]);
  useLayoutEffect(()=>()=>{fire.dispose();furniture.dispose();paper.surface.dispose()},[fire,furniture,paper]);
  const pages=burning(p.score,0).pages;
  useFrame(()=>{
    if(!leaf.current)return;
    const t=p.phase.current,m=burning(p.score,t);
    leaf.current.position.fromArray(m.point);
    leaf.current.rotation.set(.239+pi*.95*m.fall,.33+.197*m.fall,-.176+.339*m.fall);
    const selecting=p.score.beat.id==='old-cloth';
    leaf.current.scale.setScalar(1-.979*m.ash);
    if(selecting){
      leaf.current.scale.x=.565+.435*ease(t,.338,.581)+.153*oldClothAt(t).strain;
      leaf.current.scale.z=.739+.261*ease(t,.363,.56);
    }
    leaf.current.rotation.x*=pages?ease(t,0,.074)*(1-between(t,.157,.303,.063)):selecting?ease(t,.338,.559):1;
    paper.update(pages,m.releasing?.199*ease(t,.552,.632)+.801*m.ash:m.ash);
    fire.update(coalAt(p.score,t,m));
  });
  return <>
    {p.score.beat.id==='remains'&&<FireTable {...p} furniture={furniture}/>}
    <LinenBox {...p} furniture={furniture}/>
    <primitive object={furniture.rest} dispose={null}/>
    {!pages&&<group position={pagesRest} name="pages-waiting">
      <mesh><boxGeometry args={[.224,.032,.167]}/><meshStandardMaterial color="#f2dcae"/></mesh>
      <mesh position-y={.0168} rotation-x={-pi/2}><planeGeometry args={[.194,.143]}/><meshStandardMaterial map={map}/></mesh>
    </group>}
    <group ref={leaf} name={pages?'poem-pages':'old-handkerchief'}>
      <mesh castShadow material={paper.surface}><boxGeometry args={[.224,pages?.032:.008,.167]}/></mesh>
      {!pages&&[-1,1].map(y=><mesh key={y} position={[0,.0047,.073*y]}><boxGeometry args={[.201,.001,.003]}/><meshStandardMaterial color="#6b8e81"/></mesh>)}
      <mesh position-y={pages?.0167:.0047} rotation-x={-pi/2}><planeGeometry args={[.194,.134]}/><meshStandardMaterial map={map} color={pages?'#ffffff':'#e7e7df'}/></mesh>
    </group>
    <primitive object={fire.root} dispose={null}/>
  </>;
}
