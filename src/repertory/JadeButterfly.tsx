import {useEffect,useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import {CanvasTexture,DoubleSide,DynamicDrawUsage,Group,Mesh,MeshBasicMaterial,Shape,ShapeGeometry,SRGBColorSpace,type Texture} from 'three';
import {coloredParts} from './coloredParts';
import {butterflyAt} from './butterfly';
import type {StageShot} from './stagePhase';

// One continuous scalloped silhouette, about a round fan across when open.
// The same pigment lives on BOTH sides. No dark backing plane or decals.
function outline(){
  const p=new Shape();
  p.moveTo(.003,.012);
  p.bezierCurveTo(.033,.049,.096,.091,.14,.085);
  p.bezierCurveTo(.165,.083,.158,.052,.144,.038);
  p.quadraticCurveTo(.142,.024,.128,.021);
  p.quadraticCurveTo(.125,.008,.111,.008);
  p.quadraticCurveTo(.101,-.005,.081,0);
  p.bezierCurveTo(.113,-.018,.105,-.037,.09,-.039);
  p.quadraticCurveTo(.09,-.057,.072,-.053);
  p.quadraticCurveTo(.064,-.068,.055,-.059);
  p.quadraticCurveTo(.048,-.068,.038,-.06);
  p.bezierCurveTo(.033,-.063,.03,-.081,.024,-.078);
  p.bezierCurveTo(.019,-.077,.024,-.062,.021,-.055);
  p.bezierCurveTo(.006,-.049,.004,-.029,.003,.012);
  return p;
}

function pigment(index:number){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d')!;
  const scale=256/.18;
  c.setTransform(scale,0,0,-scale,0,128);
  const ground=c.createLinearGradient(0,-.046,.136,.055);
  ground.addColorStop(0,index?'#77bfae':'#84cabe');
  ground.addColorStop(.32,index?'#d4f6df':'#c5f1e4');
  ground.addColorStop(.68,'#ffffe8');
  ground.addColorStop(1,index?'#9adac2':'#83d2cd');
  c.fillStyle=ground;c.fillRect(0,-.09,.18,.18);
  c.lineCap='round';c.lineJoin='round';
  const ink='#245754',edge=index?'#367866':'#296f74';
  const contour=outline().getPoints(12);
  function trace(width:number,color:string){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    for(const p of contour)c.lineTo(p.x,p.y);
    c.closePath();c.stroke();
  }
  trace(.031,edge);trace(.009,'#a9ddba');trace(.005,ink);
  function vein(x:number,y:number,u:number,v:number,w:number,h:number,width=.00155){
    c.strokeStyle='#4e9585';c.lineWidth=width;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,w,h);c.stroke();
  }
  vein(.003,.01,.046,.022,.133,.085,.0024);
  vein(.004,.008,.045,.002,.103,.003,.0029);
  vein(.069,.003,.092,.019,.077,.042);
  vein(.078,.037,.108,.056,.153,.066);
  vein(.081,.025,.122,.037,.143,.038);
  vein(.075,.014,.101,.014,.128,.021);
  for(const [x,y] of [[.096,-.022],[.09,-.039],[.072,-.053],[.054,-.058],[.039,-.059],[.024,-.077]]){
    vein(.006,.003,x*.51,y*.24,x,y);
  }
  function spot(x:number,y:number,r:number,color:string){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  }
  for(const [x,y] of [[.147,.055],[.134,.033],[.117,.019],[.101,.01],
    [.092,-.027],[.079,-.043],[.044,-.053],[.028,-.052]]){
    spot(x,y,.0036,'#fffbd7');
  }
  for(const [x,y,size] of [[.126,.058,.0125],[.061,-.043,.0107]]){
    spot(x,y,size,ink);spot(x,y,size*.78,'#e6b75b');
    spot(x,y,size*.53,edge);spot(x-.002,y+.002,size*.26,'#fff8cc');
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=2;
  return map;
}

export function jadeButterfly(index:number,map?:Texture){
  const root=new Group();
  const {feather,quill,bake}=coloredParts();
  const ink='#25413b',gold='#ce9f50';
  feather(ink,[0,-.014,0],[.0058,.031,.006],0,0,8);
  feather('#3b6c58',[0,.009,0],[.008,.016,.008],0,0,8);
  feather(ink,[0,.024,0],[.0076,.007,.008],0,0,8);
  for(const y of [-.031,-.022,-.013])feather(gold,[0,y,0],[.0057,.0015,.0061],0,0,6);
  for(const s of [-1,1]){
    quill(ink,[s*.003,.026,0],[s*.009,.042,.003],.00145,.0011);
    quill(ink,[s*.009,.042,.003],[s*.023,.055,.007],.0011,.00086);
    feather(gold,[s*.024,.056,.007],[.0026,.0026,.0026],0,0,6);
  }
  const body=new Mesh(bake(),new MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  const wing=new ShapeGeometry(outline(),10);
  const base=wing.attributes.position.clone(),pos=wing.getAttribute('position');
  if('setUsage' in pos)pos.setUsage(DynamicDrawUsage);
  for(let i=0;i<pos.count;i++){
    wing.attributes.uv.setXY(i,base.getX(i)/.18,.5+base.getY(i)/.18);
  }
  const silk=new MeshBasicMaterial({map:map??null,side:DoubleSide,toneMapped:false});
  const left=new Mesh(wing,silk),right=new Mesh(wing,silk);
  left.scale.x=-1;
  left.frustumCulled=right.frustumCulled=false;
  root.add(body,left,right);
  let previous=-1;
  function at(t:number){
    if(t===previous)return;
    previous=t;
    root.position.set(...butterflyAt(t,index));
    const turn=t*20+index*2.9;
    const stroke=t*(index?122:127)+index*1.879+.83*Math.sin(turn);
    root.rotation.set(.17+.28*Math.cos(turn),.914+.331*Math.sin(turn*.54),
      -.54+.488*Math.sin(turn*.91),'YXZ');
    // The hindwing trails the forewing on the return stroke. Both sides
    // share this small buffer, mirrored about the thorax.
    const beat=.235+.912*Math.sin(stroke),twist=.223*Math.cos(stroke);
    for(let i=0;i<base.count;i++){
      const x=base.getX(i),y=base.getY(i),a=beat+twist*(y*9.3+x*2.5);
      pos.setXYZ(i,x*Math.cos(a),y,-x*Math.sin(a));
    }
    pos.needsUpdate=true;
    silk.color.setScalar(.909+.088*Math.cos(2*beat));
  }
  function dispose(){
    body.geometry.dispose();body.material.dispose();
    wing.dispose();silk.dispose();map?.dispose();
  }
  return {root,at,dispose};
}

export function Flutter({phase,index}:Pick<StageShot,'phase'>&{index:number}){
  const insect=useMemo(()=>jadeButterfly(index,pigment(index)),[index]);
  useLayoutEffect(()=>{insect.at(phase.current)},[insect,phase]);
  useFrame(()=>insect.at(phase.current));
  useEffect(()=>insect.dispose,[insect]);
  return <primitive object={insect.root} dispose={null}/>;
}
