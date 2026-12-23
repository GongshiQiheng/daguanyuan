import {useLayoutEffect,useMemo} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as T from 'three';
import {actorMark,type Performance} from './director';
import {householdRoom,rail} from './householdProps';
import {Inlay} from './inlay';
import type {StageShot} from './stagePhase';

const wood='#774430',lacquer='#532f24',rim='#a66a44',gold='#d4ad69',sage='#526959';
const sides=[-1,1];

// 030 p9: only the near end of the summer couch enters the shot.
// The sleeping occupant is outside the frame. Materials and carving are
// scenic choices, not a reconstruction of the furnishings.
function couch(){
  const bed=new Inlay();
  bed.box([0,.415,0],[2.08,.097,.872],wood,.014);
  bed.box([0,.469,0],[2.093,.026,.887],rim,.009);
  const straw=['#c8a86d','#dbbd85','#d4b477','#e3c99a'];
  for(let i=0;i<31;i++)bed.box([0,.485,.391-i*.026],[2,.012,.024],straw[i%4]);
  for(let i=-4;i<=4;i++)bed.box([i*.218,.493,0],[.009,.004,.814],i%2?sage:'#9f7a46');
  for(const s of sides){
    bed.box([s*1.012,.497,0],[.06,.04,.876],lacquer,.009);
    bed.box([0,.497,s*.426],[2,.04,.04],lacquer,.007);
    bed.box([0,.411,s*.438],[2.05,.011,.009],gold);
    for(const j of sides){
      const x=s*.964,z=j*.374;
      bed.box([x,.275,z],[.089,.55,.083],wood,.009);
      bed.box([x,.071,z],[.093,.054,.092],lacquer,.006);
      bed.box([x,.103,z],[.096,.012,.094],gold);
      bed.bead([x,.552,z],[.047,.019,.046],rim);
      bed.line([[x,.318,z],[x-s*.048,.319,z],[x-s*.104,.362,z],[x-s*.178,.374,z]],.024,wood);
    }
    bed.box([s*.965,.168,0],[.045,.041,.76],wood);
    for(let k=-2;k<=2;k++)bed.box([s*.972,.274,.124*k],[.031,.17,.017],wood);
  }
  return bed.mesh('summer-couch',.78,0);
}

// 030 p10: Baoyu carries a purse at his waist. The contents stay inside.
function purse(){
  const silk=new Inlay();
  silk.line([[0,0,0],[-.012,-.043,.023],[.005,-.07,.03]],.004,'#8f3030');
  silk.line([[.017,.001,0],[.017,-.034,.022],[.005,-.07,.03]],.0028,gold);
  silk.bead([.005,-.046,.026],[.01,.009,.009],'#92baac');
  silk.bead([.005,-.115,.034],[.063,.061,.03],'#315b59');
  silk.bead([.005,-.119,.038],[.061,.054,.031],'#54867d');
  silk.box([.005,-.072,.04],[.079,.014,.044],gold,.006);
  silk.ring([.005,-.121,.067],.023,.0024,gold);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    silk.bead([.005+.013*Math.cos(a),-.121+.013*Math.sin(a),.068],[.006,.006,.003],'#f0d396');
  }
  silk.bead([.005,-.121,.07],[.005,.005,.004],'#cc6852');
  for(const sign of sides){
    const x=.005+sign*.016;
    silk.bead([x,-.174,.042],[.007,.009,.007],gold);
    for(let k=-2;k<=2;k++)silk.line([[x,-.18,.042],[x+k*.002,-.214,.05],[x+k*.004,-.229,.055]],.002,k%2?'#963a30':'#b3503d');
  }
  return silk.mesh('embroidered-purse',.76,0);
}

// Taper each brush stroke at both ends. The two painted panels share a
// palette but have different heights, nodes and clusters of leaves.
function inkBamboo(panel:Inlay,x:number,side:number){
  const colors=['#77745a','#8e8b6d','#5b634e','#64634b'];
  let depth=.057;
  function stroke(u:number,y:number,dx:number,dy:number,w:number,tint:string,bow=0){
    const length=Math.hypot(dx,dy);
    const brush=new T.Shape();
    brush.moveTo(0,0);
    brush.quadraticCurveTo(length*.37,w+bow,length,0);
    brush.quadraticCurveTo(length*.49,bow-w,0,0);
    panel.add(new T.ShapeGeometry(brush,4),tint,[x+u,y,depth+=.000036],[0,0,Math.atan2(dy,dx)]);
  }
  for(let j=0;j<3;j++){
    let u=side*(.101*j-.082),y=.693;
    const lean=(.034-j*.044)*side;
    for(let i=0;i<5;i++){
      const dy=(.233-.012*i)*(1-.17*((j+side+2)%3));
      const dx=lean+.009*Math.sin(1.7*i+side);
      const k=side+5*i+13*j;
      panel.box([x+u+dx/2,y+dy/2,depth],[.011-.0012*i,Math.hypot(dx,dy)-.006,.0001],
        colors[j],0,-Math.atan2(dx,dy));
      u+=dx;y+=dy;
      stroke(u-.011,y-.003,.022,.002,.006,colors[j]);
      if(i<1||Math.sin(k)<-.79)continue;
      const sign=u>.044?-1:u<-.044?1:Math.cos(k)<0?-1:1;
      const a=sign*(.075+.026*Math.sin(k*9)),b=.039+.053*Math.sin(k*18);
      stroke(u,y,a,b,.004,colors[j],.009);
      for(let n=0;n<4;n++){
        const f=.35+.209*n;
        stroke(u+f*a,y+f*b+.003,sign*(.039+.024*Math.cos(n+k)),
          -.043+.065*Math.cos(4*n+k),.013+.005*Math.cos(n*8+k),colors[(j+n)%4],.017);
      }
    }
  }
}

// The screen door is behind Baoyu; 033 p1 begins after he stops.
function screenDoor(){
  const gate=new Inlay();
  for(const s of sides){
    const x=s*.356;
    gate.box([x,1.047,0],[.706,2.094,.057],wood);
    gate.box([x,1.287,.035],[.589,1.331,.025],'#bca579');
    gate.box([x,1.287,.05],[.553,1.288,.013],'#d5c8a6');
    gate.box([x,.346,.036],[.59,.442,.029],lacquer);
    gate.box([x,.346,.05],[.538,.393,.028],wood);
    for(const side of sides){
      gate.box([x+.316*side,1.045,.043],[.034,2.067,.04],lacquer);
      gate.box([x,1.286+.606*side,.064],[.55,.017,.016],rim);
      gate.box([x+.24*side,1.286,.064],[.018,1.23,.016],rim);
      for(const k of sides){
        gate.box([x+.194*side,1.286+.556*k,.064],[.092,.012,.017],rim);
        gate.box([x+.149*side,1.286+.58*k,.064],[.012,.057,.017],rim);
      }
      gate.box([x+.136*side,.349,.068],[.139,.013,.008],rim);
    }
    gate.box([x,.349,.07],[.107,.107,.009],rim,0,.785);
    gate.box([x,.349,.075],[.065,.065,.009],wood,0,.785);
    gate.bead([s*.068,1.024,.068],[.037,.037,.009],gold);
    gate.ring([s*.068,.991,.084],.032,.006,lacquer);
    inkBamboo(gate,x,s);
  }
  return gate.mesh('screen-door',.84,0);
}

// Complete the common actor seat with a curved back and rails. Keep its
// original seat pan and feet rather than drawing a second chair.
function chair(){
  const frame=new Inlay();
  const r=rail.x;
  for(const s of sides){
    frame.line([[s*.187,.425,-.181],[s*.23,.549,-.245],[s*r,.69,-.26],[s*.249,1.042,-.312]],.025,wood);
    frame.line([[s*.196,.435,.026],[s*r,.539,.085],[s*r,rail.top-.025,.137]],.022,wood);
    frame.box([s*r,rail.top-.022,-.033],[.061,.044,.46],wood,.012);
    frame.box([s*r,rail.top-.04,.178],[.065,.024,.035],rim,.008);
    frame.box([s*r,rail.top-.049,.168],[.06,.01,.018],gold);
    frame.line([[s*.066,.419,-.232],[s*.098,.68,-.247],[s*.101,1.027,-.306]],.02,lacquer);
  }
  frame.line([[-.334,1.008,-.301],[-.183,1.042,-.322],[0,1.082,-.321],[.183,1.042,-.322],[.334,1.008,-.301]],.034,wood);
  frame.box([0,.739,-.287],[.19,.654,.034],wood,.008);
  frame.ring([0,.917,-.267],.065,.007,rim);
  return frame.mesh('chair-back-and-rails',.61,.04);
}

// A bare side table beside the guest's seat. The bowls mentioned in 103
// belong to the previous night and are deliberately absent here.
function sideTable(){
  const stand=new Inlay();
  stand.box([0,.559,0],[.436,.04,.36],wood,.008);
  stand.box([0,.585,0],[.462,.026,.392],rim,.007);
  stand.box([0,.599,0],[.427,.005,.353],wood);
  stand.box([0,.502,0],[.369,.081,.311],lacquer,.007);
  stand.box([0,.503,.159],[.287,.058,.012],wood,.003);
  stand.ring([0,.495,.172],.015,.003,gold);
  for(const s of sides){
    stand.box([0,.15,s*.135],[.36,.026,.029],wood);
    stand.box([s*.166,.15,0],[.028,.026,.296],wood);
    for(const k of sides){
      stand.box([s*.166,.26,k*.136],[.045,.52,.045],wood,.006);
      stand.box([s*.166,.046,k*.136],[.053,.079,.053],lacquer,.005);
    }
  }
  return stand.mesh('guest-side-table',.66,.03);
}

export function makeHouseholdScene(p:Performance){
  const root=new T.Group();
  const kind=householdRoom(p);
  root.name='household-'+kind;
  let bag:T.Mesh|undefined;
  if(kind==='couch'){
    const bed=couch();
    bed.position.set(-1.99,0,-.325);
    bag=purse();bag.visible=false;
    root.add(bed,bag);
  }else if(kind==='chair'){
    const seat=chair(),m=actorMark(p,p.visible.find(v=>v.id==='jiazheng')!,0);
    seat.position.set(m.x,0,m.z);seat.rotation.y=m.yaw;root.add(seat);
  }else if(kind==='side-table'){
    const stand=sideTable();
    stand.position.set(1.04,0,.286);stand.rotation.y=-.13;root.add(stand);
  }else if(kind==='screen-door'){
    const screen=screenDoor();
    screen.position.set(-1.244,0,-1.1);screen.rotation.y=.14;root.add(screen);
  }
  // The holder and the clothing share one actual transform, including
  // breathing. Resolve it after the actor pose, without retaining a rig.
  const belt=new T.Vector3(),rotation=new T.Quaternion();
  function update(scene:T.Scene,t:number){
    if(!bag)return;
    const body=scene.getObjectByName('baoyu_body');
    bag.visible=!!body;
    if(!body)return;
    body.localToWorld(belt.set(.094,.991,.093));
    bag.position.copy(root.worldToLocal(belt));
    bag.quaternion.copy(root.getWorldQuaternion(rotation).invert()).multiply(body.getWorldQuaternion(rotation));
    bag.rotateY(.635);
    bag.rotateZ(.041*Math.sin(11*t));
  }
  return {root,update,dispose(){
    root.traverse(item=>{
      if(item instanceof T.Mesh){item.geometry.dispose();item.material.dispose()}
    });
  }};
}

function OnStage({score,phase}:StageShot){
  const scene=useThree(s=>s.scene);
  const item=useMemo(()=>makeHouseholdScene(score),[score]);
  const update=()=>item.update(scene,phase.current);
  useLayoutEffect(update);
  useFrame(update,-1);
  useLayoutEffect(()=>()=>item.dispose(),[item]);
  return <primitive object={item.root} dispose={null}/>;
}

export function HouseholdScene(props:StageShot){
  const room=householdRoom(props.score);
  return room&&room!=='bare'?<OnStage {...props}/>:null;
}
