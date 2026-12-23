import {useLayoutEffect,useMemo} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as T from 'three';
import type {Performance} from './director';
import {Inlay} from './inlay';
import type {StageShot} from './stagePhase';
import {ease,type XYZ} from './staging';

const gold='#d4a85b',light='#f3d894',wood='#633928',bronze='#805427',red='#912f20';
const sides=[-1,1],pi=Math.PI;
type Update=(scene:T.Scene,t:number)=>void;
const rim=(item:Inlay,p:XYZ,r:number,width:number,c:string)=>
  item.add(new T.TorusGeometry(r,width,6,24),c,p,[pi/2,0,0]);

// 三十九回 p4. The hands emptying the bags are outside the frame.
// Dates roll clear of the gathered mouth while the heavier produce rests.
function harvest(root:T.Group):Update{
  const crop=new Inlay();
  crop.bead([-.232,.112,.847],[.131,.109,.131],'#b75818');
  for(let i=0;i<11;i++){
    const a=i*2*pi/11;
    crop.bead([-.232+.081*Math.cos(a),.11,.847+.081*Math.sin(a)],
      [.061,.102,.061],['#cc6821','#de8431','#bf571c'][i%3]);
  }
  crop.line([[-.232,.197,.847],[-.234,.227,.847],[-.205,.253,.837]],.013,'#6c6732');
  const greens=['#506c37','#6a8139','#748637','#426039'];
  for(let i=0;i<10;i++){
    const k=i/9,x=.046+k*.19,z=.69+k*.167;
    crop.line([[.037,.036,.917],[x,.027,z],[x+.097,.041,z-.046]],.006,'#9b9e5c');
    crop.add(new T.SphereGeometry(1,10,6).scale(.041,.017,.088),greens[i%4],
      [x+.061,.046,z-.027],[.22+k*.44,-1.3+k*.726,-.53+k*.661]);
  }
  crop.bead([-.513,.078,.789],[.215,.105,.154],'#9d7546');
  for(let i=0;i<5;i++){
    crop.add(new T.TorusGeometry(.077+.004*i,.009,7,18).scale(.92,.717,1),
      i%2?'#ae8753':'#d0ae73',[-.411+.012*i,.057,.909+.011*i],[0,.59,0]);
  }
  crop.bead([-.352,.059,.945],[.08,.057,.052],'#623d22');
  for(let i=0;i<10;i++){
    crop.line([[-.687,.098,.728+i*.013],[-.54,.15+.022*Math.sin(i),.831+i*.009],[-.416,.087,.931+i*.004]],.005,'#bf9859');
  }
  for(let i=0;i<13;i++){
    const x=-.066+.118*Math.sin(i*1.91),z=.875+.071*Math.cos(i*2.76);
    crop.bead([x,.025+.043*(i%3===1?1:0),z],[.024,.021,.033],i%2?'#92361a':'#743013');
  }
  root.add(crop.mesh('harvest-bag',.62,.02));
  const rolling=Array.from({length:4},(_,i)=>{
    const date=new Inlay();
    date.bead([0,0,0],[.028,.021,.021],i%2?'#973b17':'#ac4326');
    date.bead([.025,0,0],[.004,.007,.007],'#492416');
    const mesh=date.mesh('fallen-date-'+i,.37,.05);root.add(mesh);
    return mesh;
  });
  return (_,t)=>{
    for(const [i,fruit] of rolling.entries()){
      const roll=1-(1-ease(t,.008*i,.11+.011*i))**2;
      const x=.053*i*roll,z=(.121+.029*Math.cos(i*4))*roll;
      fruit.position.set(-.36+.049*i+x,.021+.018*Math.abs(Math.sin(13*roll))*(1-roll),.966+z);
      fruit.rotation.set(0,Math.atan2(x,z),0,'YXZ');
      fruit.rotation.x=Math.hypot(x,z)/.021;
    }
  };
}

// 五十三回 p17. For visual distinction only. No inscriptions are supplied
// for the spirit tablets, which Baoqin cannot make out.
function ceremonial(){
  const room=new Inlay();
  for(let i=-19;i<=19;i++){
    const x=i*.111;
    room.add(new T.BoxGeometry(.117,2.724,.049),['#6d241e','#903123','#702021','#511a1d'][(i+20)%4],
      [x,1.434,-1.687+.041*Math.sin(i*1.571)]);
    if(i%4===0)room.box([x,1.433,-1.609],[.008,2.65,.008],'#b48141');
  }
  room.box([0,2.254,-1.588],[4.343,.231,.053],'#74231c');
  for(let i=-7;i<=7;i++)room.box([i*.276,2.248,-1.552],[.108,.108,.016],gold,0,pi/4);
  for(const y of [2.144,2.347])room.box([0,y,-1.554],[4.297,.011,.016],light);
  for(const s of sides){
    const x=s*1.974,z=-.904;
    room.line([[x,0,z],[x,1.318,z]],.041,wood);
    for(const [y,r]of [[.042,.19],[.139,.107],[1.168,.087],[1.293,.158]]){
      room.bead([x,y,z],[r,.035,r],bronze);
      rim(room,[x,y+.009,z],r,.009,gold);
    }
    room.line([[x,1.305,z],[x,1.717,z]],.041,'#cf3b21');
    room.bead([x,1.775,z],[.024,.07,.024],light);
  }
  return room.mesh('ceremonial-drapes',.55,.08);
}

function offering(id:string){
  const item=new Inlay();
  if(id==='jiazhen'){
    item.add(new T.CylinderGeometry(.084,.06,.114,24),bronze,[0,.046,0]);
    for(const y of [-.009,.011,.077,.105])rim(item,[0,y,0],.064+.19*y,.006,gold);
    item.add(new T.CylinderGeometry(.073,.073,.003,24),'#572513',[0,.103,0]);
    for(let i=0;i<3;i++){
      const x=Math.sin(2*pi*i/3),z=Math.cos(2*pi*i/3);
      item.line([[x*.051,.001,z*.051],[x*.076,-.101,z*.076]],.009,bronze);
    }
    for(const s of sides){
      item.line([[s*.038,.102,.061],[s*.041,.136,.061]],.006,gold);
      item.bead([s*.041,.141,.061],[.012,.008,.012],light);
      item.line([[s*.073,.096,0],[s*.096,.098,0],[s*.123,.113,0]],.012,gold);
    }
    item.ring([0,.048,.089],.039,.008,gold);
  }else if(id==='baoyu'){
    for(let i=-1;i<=1;i++){
      const x=.014*i;
      item.line([[x,-.137,0],[x,.296,0]],.005,'#714129');
      item.bead([x,.301,0],[.006,.012,.006],'#e95d27');
    }
    item.box([0,.031,0],[.045,.068,.019],red,.004);
  }else{
    for(let i=0;i<3;i++){
      item.box([0,.029+i*.018,.006*i],[.324,.022,.16],i%2?'#ddbb8b':'#f6e1ac',.009);
      for(const s of sides)item.box([s*.106,.029+i*.018,.006*i],[.02,.024,.164],'#bd7338',.006);
    }
  }
  return item.mesh('offering-'+id,id==='jiazhen'?.27:.63,id==='jiazhen'?.64:.04);
}

// The solve runs on the actors first. Use the actual palm centres, not
// memorised heights, including the smaller child and the compact cast.
function grip(node:T.Object3D,v:T.Vector3){
  return node.localToWorld(v.set(0,node.userData.handAnchorY,0));
}
const holder=(scene:T.Scene,id:string)=>scene.children.find(child=>child.name==='player-'+id);
function rites(root:T.Group,p:Performance):Update{
  root.add(ceremonial());
  const props=p.visible.filter(a=>a.id!=='jiajing').map(({id})=>{
    const mesh=offering(id);root.add(mesh);return {mesh,id};
  });
  const left=new T.Vector3(),right=new T.Vector3();
  return scene=>{
    for(const {mesh,id} of props){
      const player=holder(scene,id);
      const l=player?.getObjectByName(id+'_leftForearm'),r=player?.getObjectByName(id+'_rightForearm');
      mesh.visible=Number.isFinite(l?.userData.handAnchorY)&&Number.isFinite(r?.userData.handAnchorY);
      if(!l||!r||!mesh.visible)continue;
      root.worldToLocal(grip(l,left));root.worldToLocal(grip(r,right));
      mesh.position.copy(left).lerp(right,.5);
      mesh.rotation.y=Math.atan2(left.z-right.z,right.x-left.x);
    }
  };
}

// 五十八回 p9. Burned paper and a live ember remain in view. No image,
// tablet or name is added to answer the question Bao Yu asks here.
function embers(root:T.Group):Update{
  const ash=new Inlay();
  ash.bead([0,.012,0],[.211,.016,.147],'#50443c');
  const colours=['#413830','#7d736b','#dfc99a','#ae9f8c','#292322'];
  for(let i=0;i<34;i++){
    const a=i*2.399,r=.213*Math.sqrt((i+.5)/34);
    const x=r*Math.cos(a),z=r*.724*Math.sin(a);
    ash.add(new T.BoxGeometry(.038+.021*(i%4),.004,.035),colours[i%5],
      [x,.032-.017*r/.21,z],[a*.014,a,.24*Math.sin(a)]);
    if(i%6===0)ash.bead([x,.036,z],[.012,.006,.014],'#eb641a');
  }
  const mound=ash.mesh('paper-ash',.86,.01);
  mound.position.set(-.014,0,.816);
  const wick=new Inlay();
  wick.line([[0,-.029,0],[.018,.027,.041],[.049,.062,.097]],.012,'#663e26');
  wick.bead([.049,.062,.096],[.021,.016,.017],'#ff8a26');
  const held=wick.mesh('live-ember',.62,.01);
  const flicker=new Inlay();
  flicker.add(new T.ConeGeometry(.024,.103,12),'#ff8728',[0,.041,0],[0,0,-.143]);
  flicker.bead([.004,.026,.009],[.018,.033,.017],'#ffe19c');
  const flame=flicker.mesh('flame',.9,0);
  flame.material.emissive.set('#fa6513');flame.material.emissiveIntensity=.92;
  const glow=new T.PointLight('#ff8c3d',.254,1.218,1.82);
  held.add(flame,glow);flame.position.set(.049,.066,.096);glow.position.set(.049,.115,.096);
  const tear=new Inlay();
  // Trace the convex cheek at the two measured eye lines in the streamed
  // Ou Guan head. A straight chord between lid and jaw is inside the mesh.
  for(const s of sides){
    const end:XYZ=s===1?[.034,.057,.1117]:[-.032,.037,.1011];
    const path:XYZ[]=[[s*.037,.087,.109],[s*.036,.077,.113],[s*.035,.067,.1149]];
    if(s===-1)path.push([-.034,.057,.1117],[-.033,.047,.1064]);
    tear.line([...path,end],.00115,'#d8e5e9');
    tear.bead(end,[.0024,.0036,.0024],'#f3fafa');
  }
  const traces=tear.mesh('tear-traces',.12,.18);
  traces.material.transparent=true;traces.material.opacity=.68;traces.material.depthWrite=false;
  root.add(mound,held,traces);
  const q=new T.Quaternion();
  return (scene,t)=>{
    const player=holder(scene,'ouguan');
    const hand=player?.getObjectByName('ouguan_rightForearm'),head=player?.getObjectByName('ouguan_head');
    held.visible=Number.isFinite(hand?.userData.handAnchorY);traces.visible=!!head;
    if(hand&&held.visible)root.worldToLocal(grip(hand,held.position));
    if(head){
      root.worldToLocal(head.getWorldPosition(traces.position));
      traces.quaternion.copy(root.getWorldQuaternion(q).invert()).multiply(head.getWorldQuaternion(q));
      head.getWorldScale(traces.scale);
    }
    const pulse=.88+.135*Math.sin(101*t)+.095*Math.cos(71*t);
    flame.scale.y=pulse*(1-.468*ease(t,0,.842));
    flame.rotation.z=.143*Math.sin(55*t);
    glow.intensity=.196*pulse;
  };
}

// 六十五回 p1. The larger sedan is already in the delivered set. This
// smaller, undecorated one settles behind, keeping the poles on a separate
// depth plane. The body and poles share a single local mesh.
function secondChair(root:T.Group):Update{
  const chair=new Inlay();
  const cloth='#46565b',edge='#252e35',bamboo='#936443';
  for(const s of sides){
    chair.line([[-1.674,.479,s*.281],[1.674,.479,s*.281]],.032,bamboo);
    for(const k of sides){
      chair.box([s*.382,.865,k*.372],[.053,1.73,.053],wood,.007);
      chair.box([s*.382,.059,k*.372],[.062,.068,.062],bronze);
      chair.box([s*.545,.479,k*.281],[.061,.083,.083],bronze);
    }
    chair.box([s*.373,1.043,0],[.037,1.107,.723],cloth);
    chair.box([0,.731,s*.366],[.718,.461,.04],edge);
    for(const y of [.594,.911])chair.box([0,y,s*.389],[.727,.009,.011],bamboo);
  }
  chair.box([0,.431,0],[.853,.118,.837],wood,.018);
  chair.box([0,.517,0],[.882,.063,.864],bronze,.007);
  for(let i=-6;i<=6;i++)chair.box([i*.054,1.219,.393+.012*Math.sin(i*1.55)],[.058,.725,.036],
    i%2?'#57676c':cloth,.008);
  for(const y of [.904,1.536])chair.box([0,y,.426],[.729,.035,.009],edge);
  chair.box([0,1.623,0],[.96,.135,.959],cloth,.029);
  chair.box([0,1.587,0],[.963,.018,.961],bamboo,.006);
  chair.add(new T.CylinderGeometry(.183,.642,.178,4).rotateY(pi/4),edge,[0,1.769,0]);
  chair.bead([0,1.88,0],[.055,.052,.055],bronze);
  const cab=chair.mesh('small-sedan',.67,.053);root.add(cab);
  return (_,t)=>{
    const stop=ease(t,.05,.214);
    cab.position.set(1.486+.922*(1-stop),.109*(1-stop),-2.622);
  };
}

const build:Partial<Record<string,(root:T.Group,p:Performance)=>Update>>={
  'original80.039.harvest/moment':harvest,
  'original80.053.revisit/moment':rites,
  'original80.058.revisit/moment':embers,
  'original80.065.ceremony/moment':secondChair,
};

export function makeWitnessProps(p:Performance){
  const make=build[p.id];
  if(!make)return null;
  const root=new T.Group();
  const update=make(root,p);
  return {root,update,dispose(){
    root.traverse(o=>{
      if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}
      else if(o instanceof T.PointLight)o.dispose();
    });
  }};
}

function OnStage({score,phase}:StageShot){
  const scene=useThree(s=>s.scene);
  const item=useMemo(()=>makeWitnessProps(score)!,[score]);
  const update=()=>item.update(scene,phase.current);
  useLayoutEffect(update);
  useFrame(update,-1);
  useLayoutEffect(()=>()=>item.dispose(),[item]);
  return <primitive object={item.root} dispose={null}/>;
}

export default function WitnessProps(props:StageShot){
  return build[props.score.id]?<OnStage {...props}/>:null;
}
