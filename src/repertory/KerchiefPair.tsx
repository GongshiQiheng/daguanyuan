import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {actorMark,type Performance} from './director';
import {carryFolds,deliverShot,layFolds,poemShot,railingShot,tableCorner,type Folds} from './oldKerchiefs';
import type {StageShot} from './stagePhase';
import {ease,mix} from './staging';
import {inscribeSilk} from './silkInk';

// Two pieces of washed silk. The narrow woven stripes let the viewer follow
// each handkerchief even after the cut to Daiyu's writing desk.
const cols=[0,.01,.021,.033,.045,.054,...Array.from({length:24},(_,i)=>(i+2)/27),.946,.955,.967,.979,.99,1];
const rows=[0,.014,.028,.041,.054,.067,.111,.188,.27,.39,.493,.586,.687,.778,.839,.889,
  .933,.946,.959,.972,.986,1,1.02,1.042,1.064,1.086,1.108,1.13,1.17,1.26,1.38,1.54,1.72,1.89,2];
const rest:Folds={position:tableCorner,tilt:0,turn:0,lower:1};

export function oldKerchiefs(score:Performance){
  const rail=score.id===railingShot,deliver=score.id===deliverShot,write=score.id===poemShot;
  const qingwen=score.visible.find(a=>a.id==='qingwen');
  const geometry=new T.BufferGeometry(),faces:number[]=[],tones:number[]=[];
  const shape:number[]=[],laid:number[]=[];
  const tau=2*Math.PI;
  for(let k=0;k<2;k++){
    const silk=new T.Color(k?'#f4e9d7':'#d7e7df');
    const border=new T.Color(k?'#bb8981':'#709792');
    const edge=new T.Color(k?'#e3cbaa':'#b8cdc0');
    // A continuous, rounded turn under the leading hem. Both surfaces
    // retain their own seam and their normal through the curl.
    for(const [j,row] of rows.entries())for(const [i,u] of cols.entries()){
      const index=shape.length/3;
      if(i&&j){
        const a=index-1,b=index-cols.length,c=b-1;
        faces.push(c,a,index,c,index,b);
      }
      const roll=ease(row,1,1.13),back=row>1.13;
      const v=row<=1?row:back?1-(row-1.13)/.87:1;
      const phase=tau*((2.63+k*.7)*u+.23*v+.31*k);
      const wave=Math.sin(phase)+.31*Math.sin(phase*1.93);
      const bone=.5-Math.abs(.5-u);
      const depth=Math.min(bone,v,1-v);
      const rim=depth<.01||depth>=.03&&depth<.039;
      const pigment=rim?border:depth<.055?edge:silk;
      const thread=.941+.033*Math.sin(phase+.51)+.021*Math.cos(j*2.28-i*.21);
      const shade=thread*(1-.204*roll)*(k||write?1:1-.179*ease(u,.58,.73));
      tones.push(pigment.r*shade,pigment.g*shade,pigment.b*shade);
      const curl=.005*Math.sin(Math.PI*roll);
      const bevel=.009*(1-roll);
      if(write){
        const a=k?.046:-.007,w=k?.425:.339;
        const z=k?.619+.26*v:.555+.227*v-.029*u;
        // The top face is level over the swept brush tip. Its corners
        // relax towards the paper underneath without covering the ink.
        const side=(1-ease(bone,0,.132))*(.0015+.0009*wave);
        shape.push(a+(u-.5)*w,k?.772+.007*(1-roll)+side:.7615+bevel+side,z+curl);
        continue;
      }
      // A fan of loose folds hangs from the two pinch points. Let the
      // pale corner fall across its neighbour, away from the fingers.
      const free=ease(v,.03,.96);
      const x=(k?.046:-.051)+.19*(u-.5)+(k?.046:-.011)*v+.004*wave*free;
      const z=.012+v*(k?.142-.032*u:.102+.022*u);
      const overlap=k*(1-ease(u,.05,.36));
      const y=.004+k*.013-.009*(1-bone*2)+.004*Math.sin(phase+v)+.008*overlap;
      const sag=k?.115-.047*u:.085+.067*u;
      // Turn the lower layer under along the fabric normal. At the
      // dangling ends this moves it back, not just further down.
      shape.push(x,y-.023*v-sag*v*v-.007*roll*(1-.86*v)-curl*v,
        z+curl*(1-v)-.058*v*v+(.008*wave+.009*overlap-.007*roll)*free);
      const puff=.0026+.0073*Math.exp(-((v-.25)**2)/.052)+.0013*wave;
      const near=.024*(1-ease(v,.015,.3));
      const support=k*(.015-.014*ease(x,.043,.143)*free);
      laid.push(x,.7605-tableCorner[1]+puff+bevel+near+support,z+curl);
    }
  }
  const pos=new T.Float32BufferAttribute(shape,3);
  if(deliver)pos.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  geometry.setIndex(faces);
  const silk=new T.MeshStandardMaterial({vertexColors:true,roughness:.827,side:T.DoubleSide});
  const ink=write?inscribeSilk(silk):undefined;
  const mesh=new T.Mesh(geometry,silk);
  mesh.name='两方旧帕';
  let previous=-1;
  function update(t:number){
    ink?.update(t);
    if(!rail&&!deliver&&previous===1)return;
    const mark=qingwen&&(rail||deliver)?actorMark(score,qingwen,t):null;
    const folds=mark?(rail?carryFolds(mark,t):layFolds(mark,t)):rest;
    const {position,turn,tilt,lower}=folds;
    if(!write)mesh.position.fromArray(position);
    mesh.rotation.set(tilt,turn,0,'YXZ');
    mesh.userData.owner=rail||deliver&&t<.46?'qingwen':'daiyu';
    if(lower===previous)return;
    previous=lower;
    if(!write)for(let i=0;i<pos.count;i++){
      const j=i*3;
      const x=mix(shape[j],laid[j],lower),z=mix(shape[j+2],laid[j+2],lower);
      const y=mix(shape[j+1],laid[j+1],lower);
      pos.setXYZ(i,x,y,z);
    }
    pos.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  update(0);
  // Enclose both positions of the falling corners. The close-ups of
  // the speakers can then skip the desk entirely.
  geometry.computeBoundingSphere();
  if(deliver)geometry.boundingSphere!.union(new T.Box3().setFromArray(laid).getBoundingSphere(new T.Sphere()));
  return {mesh,update,dispose(){ink?.dispose();geometry.dispose();silk.dispose()}};
}

export default function OldKerchiefs({score,phase}:StageShot){
  const prop=useMemo(()=>oldKerchiefs(score),[score]);
  useLayoutEffect(()=>prop.dispose,[prop]);
  useLayoutEffect(()=>{prop.update(phase.current)},[phase,prop]);
  useFrame(()=>prop.update(phase.current));
  return <primitive object={prop.mesh} dispose={null}/>;
}
