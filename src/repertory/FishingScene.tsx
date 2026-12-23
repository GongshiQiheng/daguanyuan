import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {Inlay} from './inlay';
import type {StageShot} from './stagePhase';
import {between,ease,type XYZ} from './staging';
import {brick,splash,splashAt,tackle} from './fishing';

const zAxis=new T.Vector3(0,0,1);
const pi=Math.PI;

function bambooRod(){
  const rod=new Inlay();
  const at=(t:number)=>.0147-.009*t;
  const node=[-.192,.089,.393,.687,.951,1.18,1.371,1.533,1.67];
  for(let i=1;i<node.length;i++){
    const a=node[i-1],b=node[i];
    rod.add(new T.CylinderGeometry(at(b/1.67),at(a/1.67),b-a,9),
      ['#753f23','#986537','#b98646'][Math.min(2,i-1)],[0,0,(a+b)/2],[pi/2,0,0]);
    rod.add(new T.CylinderGeometry(at(b/1.67)+.001,at(b/1.67)+.002,.014,10),
      '#4a3228',[0,0,b],[pi/2,0,0]);
    rod.ring([0,0,b-.007],at(b/1.67),.0017,'#e4c694');
  }
  for(let i=0;i<13;i++)rod.ring([0,0,-.12+i*.012],.015,.0024,'#725133');
  return rod.mesh('bamboo-rod');
}

function silverFish(){
  const scales=new Inlay(),tail=new Inlay();
  scales.bead([0,0,0],[.102,.034,.024],'#b6c2b2');
  scales.bead([0,.012,0],[.084,.026,.020],'#5f8471');
  scales.bead([-.017,-.013,0],[.08,.021,.021],'#f4dfaa');
  scales.bead([.076,-.001,0],[.042,.028,.024],'#9fb69e');
  for(const s of [-1,1]){
    scales.bead([.088,.004,s*.023],[.008,.008,.003],'#2e312e');
    scales.bead([.09,.007,s*.026],[.002,.002,.001],'#eee7c4');
    scales.bead([0,0,s*.022],[.057,.004,.0027],'#e6d486');
    scales.add(new T.SphereGeometry(1,9,5).scale(.024,.01,.004),'#ad6543',[.02,-.012,s*.025],[0,.03*s,.49]);
    tail.add(new T.SphereGeometry(1,11,6).scale(.037,.015,.006),'#ba7e4f',[-.021,s*.014,0],[0,0,-s*.568]);
  }
  const body=scales.mesh('silver-fish',.3,.33);
  const fin=tail.mesh('fish-tail');
  fin.position.x=-.086;
  body.add(fin);
  return {body,fin};
}

function mountain(){
  // The outcrop screens Baoyu until the splash. This is a scenic wing,
  // independent of the navigable garden's surveyed paths.
  const stone=new Inlay();
  for(let i=0;i<9;i++){
    const q=i%3,k=Math.floor(i/3);
    const g=new T.DodecahedronGeometry(1,1);
    const pos=g.attributes.position;
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j),z=pos.getZ(j),y=pos.getY(j);
      const r=1+.096*Math.sin(x*6.57+y*4.13+i)+.052*Math.sin(z*9.03-x*4.42);
      pos.setXYZ(j,(x*r+.23*y)*.54,y*r*(.68-.088*q),z*r*.579);
    }
    g.computeVertexNormals();
    stone.add(g,['#786f5a','#8e8569','#81795d'][(q+k)%3],[-2.728+.117*q+.067*k,.418+.42*k-.176*q,.313+.52*q],[-.116*k,.92*i,0]);
  }
  return stone.mesh('rock-screen',.93,0);
}

export function fishingProps(beat:string){
  const root=new T.Group(),rod=bambooRod();
  root.name='fishing';
  root.add(rod,mountain());
  const bent=new T.Vector3(),point=new T.Vector3();
  function thread(name:string){
    const m=new T.Mesh(new T.CylinderGeometry(.0023,.0022,1,5).rotateX(pi/2),
      new T.MeshBasicMaterial({color:'#c9b995',transparent:true,opacity:.871}));
    m.name=name;root.add(m);
    return (a:XYZ,b:XYZ,visible:boolean)=>{
      m.visible=visible;
      if(!visible)return;
      bent.fromArray(b).sub(point.fromArray(a));
      m.scale.z=bent.length();m.position.copy(point).addScaledVector(bent,.5);
      m.quaternion.setFromUnitVectors(zAxis,bent.normalize());
    };
  }
  const line=thread('line'),leader=thread('leader');
  const bob=new Inlay();
  bob.line([[0,-.154,0],[0,.147,0]],.0055,'#674229');
  bob.bead([0,.004,0],[.026,.067,.026],'#c7552d');
  bob.bead([0,.03,0],[.025,.033,.026],'#ffeeae');
  bob.bead([0,.136,0],[.01,.021,.011],'#e67232');
  const cork=bob.mesh('reed-float');
  root.add(cork);

  const flat=new Inlay();
  flat.box([0,0,0],[.133,.059,.096],'#874735',.009,.03);
  flat.box([-.02,.031,.017],[.076,.004,.017],'#ad7053');
  const pebble=flat.mesh('brick');
  root.add(pebble);
  const {body,fin}=silverFish();
  root.add(body);
  const spray=new T.InstancedMesh(new T.SphereGeometry(1,6,5),
    new T.MeshStandardMaterial({color:'#dff7e6',transparent:true,opacity:.779,roughness:.24}),33);
  spray.name='spray';spray.frustumCulled=false;
  const pose=new T.Object3D();
  root.add(spray);
  const update=(t:number)=>{
    const state=tackle(beat,t);
    rod.position.fromArray(state.grip);
    rod.quaternion.setFromUnitVectors(zAxis,bent.fromArray(state.axis));
    line(state.tip,state.cork,true);
    leader(state.cork,state.fish,state.showFish&&t<.719);
    cork.position.fromArray(state.cork);
    cork.rotation.z=.097*Math.sin(t*18.78)+.356*state.u;
    const thrown=brick(t);
    pebble.visible=beat==='moment'&&thrown.visible;
    pebble.rotation.set(t*28,.19+14*t,16*t);
    pebble.position.fromArray(thrown.point);
    body.visible=state.showFish;
    body.position.fromArray(state.fish);
    const flip=between(t,.53,.928,.037);
    body.rotation.set(flip*.92*Math.sin(83*t),.18+.46*flip*Math.sin(121*t),.27*flip*Math.sin(77*t));
    fin.rotation.y=(.297+.66*flip)*Math.sin(136*t);
    const drop=beat==='moment';
    const time=drop?(t-splashAt)*5.3:(t-.514)*8.6;
    spray.visible=(drop||beat==='catch')&&time>=0&&time<.55;
    if(spray.visible){
      for(let i=0;i<spray.count;i++){
        const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a);
        const f=drop?1:.593,v=(.83+1.769*(i*17%33)/33)*f;
        const u=time-(i%4)*.016;
        const r=.079+(.38+.143*(i%6))*u;
        const y=v*u-4.905*u*u;
        const size=y<=0?0:.021*(1-ease(u,.049,.45))*f;
        pose.scale.set(size,size*1.53,size);
        pose.position.set((drop?splash[0]:-.22)+r*dx,-.296+y,(drop?splash[2]:3.154)+r*dz);
        pose.updateMatrix();spray.setMatrixAt(i,pose.matrix);
      }
      spray.instanceMatrix.needsUpdate=true;
    }
  };
  return {root,update,dispose(){
    spray.dispose();
    root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}});
  }};
}

export function FishingScene({score,phase}:StageShot){
  const prop=useMemo(()=>fishingProps(score.beat.id),[score.beat.id]);
  const update=()=>prop.update(phase.current);
  useFrame(update,-1);
  useLayoutEffect(update);
  useLayoutEffect(()=>prop.dispose,[prop]);
  return <primitive object={prop.root} dispose={null}/>;
}
