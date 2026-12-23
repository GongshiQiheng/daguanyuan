import {useLayoutEffect,useMemo} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as T from 'three';
import {Inlay} from './inlay';
import {identityMoment,inspection,jewels,pairedSwords} from './identityActions';
import type {Performance} from './director';
import type {StageShot as Props} from './stagePhase';
import {between,ease,type XYZ} from './staging';

type Update=(t:number,scene?:T.Scene)=>void;
const gold='#e8b459',honey='#ffe196',bronze='#89502a',garnet='#992d32',pearl='#fff1cd';
const sides=[-1,1],zero:XYZ=[0,0,0],pi=Math.PI;

function flash(){
  const shape=new T.Shape();
  for(let i=0;i<=8;i++){
    const a=i*pi/4,r=i%2?.0027:.019;
    shape.lineTo(Math.cos(a)*r,Math.sin(a)*r*1.4);
  }
  const glint=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:'#ffffe9',side:T.DoubleSide}));
  glint.rotation.z=.31;
  return glint;
}
function jadeStone(old:boolean){
  const carving=new Inlay();
  carving.bead(zero,[.034,.041,.015],old?'#767764':'#79bcaa');
  carving.bead([0,0,.006],[.029,.036,.011],old?'#9a9682':'#b5e6c7');
  carving.ring([0,0,.012],.024,.0016,old?'#827960':'#5c9c84',1.25);
  carving.ring([0,0,.016],.01,.0013,old?'#746f5e':'#558e72');
  for(let i=0;i<8;i++){
    const x=.015*Math.cos(i*pi/4),y=.02*Math.sin(i*pi/4);
    carving.bead([x,y,.015],[.0038,.0042,.0016],old?'#736d5e':'#e2f7cc');
  }
  carving.ring([0,.041,0],.007,.0023,old?bronze:gold);
  if(!old){
    carving.bead([0,-.044,0],[.006,.008,.006],garnet);
    for(let i=-3;i<=3;i++)carving.line([[0,-.048,0],[i*.0014,-.069,.002],[i*.003+.006,-.106,.008]],.0014,i%2?'#a34047':'#dc6e68');
  }
  return carving.mesh(old?'dull-jade':'celadon',old?.78:.23,.05);
}
function necklace(root:T.Group):Update{
  const jade=jadeStone(false),mount=new Inlay(),fringe=new Inlay();
  const silhouette=new T.Shape();
  silhouette.moveTo(-.046,.019);
  silhouette.bezierCurveTo(-.027,.021,-.019,.039,0,.033);
  silhouette.bezierCurveTo(.019,.039,.027,.021,.046,.019);
  silhouette.bezierCurveTo(.073,-.003,.044,-.025,.025,-.019);
  silhouette.bezierCurveTo(.009,-.038,-.009,-.038,-.025,-.019);
  silhouette.bezierCurveTo(-.044,-.025,-.073,-.003,-.046,.019);
  mount.add(new T.ExtrudeGeometry(silhouette,{depth:.012,bevelSize:.002,bevelThickness:.002,curveSegments:9}),gold,[0,0,-.006]);
  mount.line([[-.031,.018,0],[-.028,.044,0],[0,.048,0],[.028,.044,0],[.031,.018,0]],.004,honey);
  mount.line(silhouette.getPoints(9).map(v=>[v.x*.896,v.y*.88,.008]),.0014,bronze);
  mount.ring([0,0,.01],.019,.0021,honey);
  mount.bead([0,0,.009],[.014,.016,.005],'#287674');
  mount.bead([-.004,.005,.014],[.005,.005,.001],pearl);
  for(const s of sides){
    mount.ring([s*.035,0,.01],.009,.0018,honey);
    mount.bead([s*.035,0,.011],[.0055,.006,.0032],garnet);
  }
  for(const i of [-1,0,1]){
    const x=i*.034,y=i?-.021:-.032;
    fringe.ring([x,y,0],.004,.0015,honey);
    fringe.bead([x,y-.01,0],[.005,.006,.005],'#3d8e7d');
    fringe.bead([x,y-.022,0],[.006,.008,.006],pearl);
  }
  const lock=mount.mesh('gold-lock',.31,.38),drops=fringe.mesh('pearls'),shine=flash();
  lock.add(drops,shine);shine.position.set(.032,.011,.018);
  root.add(jade,lock);
  const chains=sides.map(s=>{
    const chain=new Inlay();
    chain.line([zero,[0,1,0]],.0019,gold);
    for(let i=0;i<22;i++)chain.bead([0,i/22,0],[.003,.013,.003],i%4===0?pearl:honey);
    const mesh=chain.mesh('necklace');
    mesh.position.set(-.324+s*.046,1.374,-.013-s*.036);
    root.add(mesh);
    return mesh;
  });
  return t=>{
    const {jade:at,turn,lock:focus,lift}=jewels(t);
    jade.position.set(...at);jade.rotation.set(-.19,.37-.66*turn,.097*Math.sin(17*t));
    lock.position.set(...focus);
    lock.rotation.set(-.107,.592-.48*lift,.068*Math.sin(17*t));
    lock.scale.setScalar(Math.max(.001,ease(t,.383,.499)));
    drops.rotation.z=.169*Math.sin(22*t);
    shine.scale.setScalar(.74*between(t,.693,.866,.083));
    chains.forEach((chain,i)=>{
      const end=new T.Vector3(.026*sides[i],.044,0).applyQuaternion(lock.quaternion).add(lock.position).sub(chain.position);
      chain.scale.y=end.length();
      chain.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.normalize());
      chain.visible=lift>.04;
    });
  };
}

function inscription(text:string){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 80px "Songti SC","Noto Serif CJK SC",serif';
  ctx.fillStyle='#233e49';ctx.fillText(text,48,51);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(.022,.022),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
}

function twinSwords(root:T.Group,returned:boolean):Update{
  const sheath=new Inlay();
  sheath.box([-.235,0,0],[.47,.066,.043],'#2d4449',.013);
  sheath.box([-.239,0,.021],[.434,.04,.003],'#733534',.001);
  for(const s of sides)sheath.line([[-.455,s*.019,.023],[-.009,s*.019,.023]],.0016,gold);
  for(const x of [-.445,-.339,-.125,-.023]){
    sheath.box([x,0,0],[.029,.071,.049],bronze,.006);
    sheath.box([x,0,0],[.02,.072,.052],gold,.005);
    sheath.bead([x,0,.026],[.008,.012,.005],'#328477');
  }
  for(let i=0;i<5;i++){
    const x=-.155-i*.037;
    sheath.line([[x+.017,0,.024],[x,.012,.024],[x-.017,0,.024],[x,-.012,.024],[x+.017,0,.024]],.0014,gold);
    sheath.bead([x,0,.025],[.004,.005,.003],pearl);
  }
  const scabbard=sheath.mesh('sheath');
  root.add(scabbard);
  const hilts=sides.map(s=>{
    const b=new Inlay();
    b.box([.092,0,0],[.151,.027,.027],s<0?'#54342c':'#59332f',.008);
    for(let i=0;i<10;i++)b.box([.04+i*.01,0,.013],[.003,.025,.003],i%2?gold:bronze,0,.3*s);
    b.box([.153,0,0],[.026,.031,.034],gold,.006);
    b.bead([.157,0,.017],[.008,.01,.004],garnet);
    b.box([.013,s*.005,0],[.026,.041,.048],gold,.008);
    b.line([[.02,0,0],[.018,.03*s,0],[-.002,.043*s,0],[.003,.051*s,0],[.017,.05*s,0]],.008,gold);
    b.bead([.013,.009*s,.025],[.009,.011,.004],'#256967');
    if(!returned){
      b.box([-.155,0,0],[.312,.023,.009],'#b8d4db',.002);
      b.box([-.155,s*.011,.005],[.312,.002,.001],'#f4ffff');
      b.box([-.176,0,.005],[.263,.002,.001],'#85a5ab');
    }
    const hilt=b.mesh(s<0?'yang':'yuan',.294,.244);
    if(!returned){
      const name=inscription(s<0?'鴦':'鴛');
      if(name){name.position.set(-.029,0,.006);hilt.add(name)}
    }
    scabbard.add(hilt);
    return hilt;
  });
  const light=flash(),support=new Inlay();
  if(!returned){
    support.box([.554,1.047,-.288],[.087,2.094,.093],'#68352c',.009);
    support.box([.444,1.572,-.142],[.028,.032,.212],bronze,.006);
    support.box([.498,1.572,-.237],[.129,.042,.04],gold,.004);
    for(const y of [1.067,1.542,1.601])support.box([.554,y,-.288],[.099,.018,.109],gold,.004);
    support.line([[.415,1.294,-.047],[.444,1.59,-.058],[.484,1.563,-.057],[.463,1.08,-.046]],.004,garnet);
    support.bead([.438,1.568,-.039],[.021,.021,.017],gold);
    scabbard.add(light);
  }
  const peg=returned?null:support.mesh('suspension');
  if(peg)root.add(peg);
  return t=>{
    const {mouth,draw,hung}=pairedSwords(returned,t);
    scabbard.position.set(...mouth);
    scabbard.rotation.z=hung?pi/2:0;
    if(peg)peg.visible=hung;
    hilts.forEach((h,i)=>h.position.set(draw,sides[i]*(.014+.017*draw),0));
    light.position.set(-.009+.149*ease(t,.358,.512),.026,.013);
    light.scale.setScalar(between(t,.345,.52,.071));
  };
}

// A narrow rolled hem and raised longitudinal folds keep the four corners
// distinct as the silk opens. Each corner pivots on a different crease.
function flap(index:number){
  const cloth=new Inlay();
  const point=(u:number,v:number):XYZ=>[u*(.057-.048*v*v),.005*Math.sin(u*8+v*2+index)-.008*v*v,.103*v];
  const g=new T.PlaneGeometry(1,1,16,8),p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setXYZ(i,...point(p.getX(i)*2,p.getY(i)+.5));
  g.computeVertexNormals();
  cloth.add(g,index%2?'#b2272f':'#ce353c');
  for(const s of sides)cloth.line(Array.from({length:9},(_,i)=>point(s*.922,i/8)),.0012,'#f19a6a');
  const panel=cloth.mesh('silk-fold',.538,.04);
  panel.material.side=T.DoubleSide;
  panel.position.z=.054;
  return panel;
}
function spectacles(root:T.Group,p:Performance):Update{
  const silk=new Inlay(),frame=new Inlay(),glass=new Inlay();
  silk.box(zero,[.116,.021,.116],garnet,.009);
  const packet=silk.mesh('silk');
  const corners=Array.from({length:4},(_,i)=>{
    const crease=new T.Group(),panel=flap(i);
    crease.rotation.y=pi*i/2;
    crease.add(panel);
    packet.add(crease);
    return panel;
  });
  const jade=jadeStone(true);
  jade.position.set(0,.024,0);jade.rotation.x=-pi/2;
  packet.add(jade);
  for(const s of sides){
    frame.ring([s*.031,0,0],.0257,.0022,bronze);
    frame.ring([s*.031,0,.001],.025,.0012,gold);
    frame.line([[s*.056,0,0],[s*.071,.002,-.013],[s*.084,.005,-.074],[s*.081,-.008,-.119]],.0021,bronze);
    glass.bead([s*.031,0,0],[.0245,.0245,.003],'#bddeea');
  }
  frame.line([[-.006,.003,0],[0,.009,.002],[.006,.003,0]],.0024,gold);
  const glasses=frame.mesh('spectacles'),lenses=glass.mesh('glass'),shine=flash();
  lenses.material.transparent=true;lenses.material.opacity=.216;lenses.material.depthWrite=false;
  shine.position.set(-.042,.009,.006);
  glasses.add(lenses,shine);
  root.add(glasses,packet);
  const eye=new T.Vector3(),centre=new T.Vector3(),direction=new T.Quaternion();
  let skull:T.Object3D|undefined;
  return (t,scene)=>{
    const pose=inspection(p,t);
    packet.position.set(...pose.packet);
    packet.rotation.x=.128+.294*pose.show;
    corners.forEach((c,i)=>c.rotation.x=-2.651-i*.043+(2.93+.072*i)*ease(t,.34+.034*i,.45+.032*i));
    glasses.position.set(...pose.glasses);
    glasses.rotation.set(-.365,-.35,.117);
    glasses.visible=pose.aided||t>.576;
    shine.scale.setScalar(.81*between(t,.824,.954,.047));
    // Use the rendered sockets, including the breathing and gaze of the
    // live rig. Resolve by name only when the actor has joined the stage.
    if(pose.fit>0){
      const head=skull?.parent&&skull.parent.parent?skull:scene?.getObjectByName('jiamu_head');
      const l=head?.getObjectByName('jiamu_leftEye'),r=head?.getObjectByName('jiamu_rightEye');
      if(head&&l&&r){
        skull=head;
        head.getWorldQuaternion(direction);
        centre.copy(l.getWorldPosition(eye)).add(r.getWorldPosition(eye)).multiplyScalar(.5);
        centre.add(eye.set(0,-.003,.029).applyQuaternion(direction));
        glasses.position.lerp(centre,pose.fit);
        glasses.quaternion.slerp(direction,pose.fit);
      }
    }
  };
}

function brokenStone(root:T.Group):Update{
  const stone=new Inlay(),base='#7a7c6a',chalk='#aaa58b',dark='#494f45';
  stone.box([0,.074,0],[.681,.148,.387],base,.017);
  stone.box([0,.159,0],[.591,.071,.319],chalk,.009);
  stone.box([0,.213,0],[.532,.053,.258],base,.008);
  const shape=new T.Shape();
  shape.moveTo(-.231,.233);shape.lineTo(-.231,1.052);
  shape.lineTo(-.219,1.157);shape.lineTo(-.171,1.124);shape.lineTo(-.128,1.139);
  shape.lineTo(-.063,1.054);shape.lineTo(-.021,1.042);shape.lineTo(.059,1.134);
  shape.lineTo(.121,1.11);shape.lineTo(.133,1.191);shape.lineTo(.226,1.229);
  shape.lineTo(.226,.702);shape.lineTo(.197,.662);shape.lineTo(.226,.599);
  shape.lineTo(.226,.233);shape.closePath();
  stone.add(new T.ExtrudeGeometry(shape,{depth:.168,bevelSize:.007,bevelThickness:.006,bevelSegments:1}),'#939581',[0,0,-.084]);
  for(const s of sides){
    stone.line([[.181*s,.301,.091],[.181*s,1.123+.035*s,.091]],.007,base);
    stone.line([[.165*s,.301,.091],[.165*s,1.084+.025*s,.091]],.002,base);
  }
  // The inscription is unreadable in the checked passage. These are
  // eroded chisel marks, deliberately not a reconstructed place name.
  for(let j=0;j<3;j++)for(let i=0;i<7;i++){
    const x=(j-1)*.097,y=.991-i*.098;
    for(let n=0;n<6;n++){
      const k=(j*61+i*49+n*11);
      if(Math.sin(k*6.7)<-.36)continue;
      const dx=.019*Math.sin(k),dy=.029*Math.cos(k*5.6);
      stone.box([x+dx,y+dy,.0904],[.023+.011*Math.cos(k*4),.005,.0017],k%3?base:'#6a7269',0,k%2?.093:1.347);
    }
  }
  stone.line([[-.032,1.048,.09],[-.074,.935,.091],[-.059,.887,.091],[-.097,.821,.091],[-.084,.773,.091]],.0034,dark);
  stone.line([[.211,.671,.091],[.164,.639,.091],[.127,.589,.091],[.084,.571,.091]],.0027,dark);
  for(let i=0;i<54;i++){
    const x=Math.cos(94*i)*.217,h=.27+.355*Math.abs(x*4)*(.5+.5*Math.sin(9*i));
    stone.bead([x,h,.091],[.011+.012*Math.abs(Math.sin(i)),.013,.003],['#73774f','#757e58','#979872'][i%3]);
    if(i%4===0)stone.bead([x*1.52,.022,.238+.073*Math.cos(i)],[.059,.025,.038],i%3?base:dark);
  }
  for(let i=0;i<29;i++){
    const x=.341+.065*Math.sin(i*6.61),z=.054+.131*Math.sin(i*8);
    stone.line([[x,0,z],[x+.057*Math.sin(i),.164+.071*Math.cos(i),z+.051*Math.sin(i)]],.004,i%2?'#546037':'#777e46');
  }
  const slab=stone.mesh('broken-stele',.93,0);
  slab.position.set(-1.112,0,.137);slab.rotation.y=.186;
  root.add(slab);
  return ()=>{};
}

export function createIdentityProps(p:Performance){
  const root=new T.Group();
  const key=identityMoment(p);
  const update=key==='stone'?brokenStone(root):key==='lock'?necklace(root):key==='glass'?spectacles(root,p)
    :key==='gift'||key==='return'?twinSwords(root,key==='return'):undefined;
  root.name='stage-identity-'+key;
  return {root,update,dispose:()=>root.traverse(o=>{
    if(o instanceof T.Mesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
  })};
}

function PerformanceProps({score,phase}:Props){
  const scene=useThree(s=>s.scene);
  const props=useMemo(()=>createIdentityProps(score),[score]);
  const update=()=>props.update?.(phase.current,scene);
  useLayoutEffect(update);
  useLayoutEffect(()=>()=>props.dispose(),[props]);
  useFrame(update,-1);
  return <primitive object={props.root} dispose={null}/>;
}

export function IdentityProps(props:Props){
  return identityMoment(props.score)?<PerformanceProps {...props}/>:null;
}
