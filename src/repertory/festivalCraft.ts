import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {gardenInk} from '../scene/gardenInk';
import {screenPainting} from './festivalNight';
import {coloredParts} from './coloredParts';
import {feastZ as z0} from './festival';
import type {XYZ} from './staging';

const wood='#5a2822',rim='#883d27',gold='#e6b970',bronze='#a57243',red='#ad3821';
const jade='#9ac8bd',porcelain='#f0e5ca',blue='#306775',pi=Math.PI;
const v=(p:XYZ)=>new T.Vector3(...p);
function workshop(){
  const {add,quill,feather,bake}=coloredParts();
  const box=(p:XYZ,size:XYZ,c:string,angle=0)=>add(new T.BoxGeometry(...size).rotateY(angle).translate(...p),c);
  const cylinder=(p:XYZ,r:number,h:number,c:string,n=28,base=r)=>
    add(new T.CylinderGeometry(r,base,h,n).translate(...p),c);
  const profile=(p:XYZ,points:number[][],c:string,n=20)=>
    add(new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),n).translate(...p),c);
  return {add,box,cylinder,profile,quill,feather,bake};
}

export function festivalLanterns(gate:boolean,garden:boolean){
  const g=workshop(),shade=workshop();
  const lights:number[][]=[];
  function silk(x:number,y:number,z:number,r:number,top:number,c:string){
    const at=(dy:number):XYZ=>[x,y+dy*r,z];
    const A=(dx:number,dy:number,dz:number):XYZ=>[x+dx*r,y+dy*r,z+dz*r];
    g.quill(bronze,at(.85),[x,top,z],.008);
    shade.profile(at(0),[[.48,-.88],[.77,-.73],[.96,-.39],[1,0],[.96,.4],[.72,.75],[.48,.86]]
      .map(p=>p.map(t=>t*r)),c,16);
    lights.push([...at(0),4.115*r]);
    for(const s of [-1,1]){
      g.cylinder(at(.891*s),r*.575,.155*r,wood,12);
      g.cylinder(at(.832*s),r*.579,.046*r,gold,12);
      g.cylinder(at(.972*s),r*.446,.049*r,bronze,12);
    }
    for(let i=0;i<8;i++){
      const a=i*pi/4,dx=Math.sin(a),dz=Math.cos(a);
      for(const s of [-1,1]){
        const mid=A(.915*dx,.502*s,.915*dz);
        g.quill(bronze,A(dx,0,dz),mid,r*.019);
        g.quill(bronze,mid,A(.536*dx,.851*s,.536*dz),r*.019);
      }
    }
    g.cylinder(at(-1.182),.034*r,.431*r,bronze,6);
    g.feather(red,at(-1.369),[.132*r,.169*r,.132*r],0,0,7);
    g.cylinder(at(-1.914),.077*r,.89*r,red,9,.142*r);
    g.cylinder(at(-1.608),.113*r,.114*r,gold,9);
  }
  for(const side of [-1,1]){
    const x=side*(gate?1.538:1.591),z=gate?-.858:-.77;
    if(gate){
      g.cylinder([x,.098,z],.156,.196,wood,10,.211);
      g.cylinder([x,.213,z],.187,.051,bronze,10);
      g.cylinder([x,1.373,z],.047,2.316,rim,10,.074);
      for(const h of [.351,.377,1.068,2.412,2.471,2.56])g.cylinder([x,h,z],.078,.037,gold,10);
      for(const sign of [-1,1]){
        const end=[x+side*sign*.393,2.284+.221*sign,z+.17] as XYZ;
        g.quill(bronze,[x,2.123,z],end,.039,.028);
        g.quill(rim,end,[end[0],end[1],end[2]+.183],.024);
        silk(end[0],end[1]-.381,end[2]+.175,.131,end[1],sign>0?'#ed5e2b':'#ffc05a');
      }
      g.quill(bronze,[x,2.57,z],[x,2.679,z+.45],.044,.029);
      silk(x,2.269,z+.443,.234,2.678,'#ee5628');
      for(let j=0;j<3;j++){
        const d=z-1.524-1.117*j;
        // Only the courtyard version extends the procession beyond the threshold.
        if(garden){
          g.cylinder([x,1.407,d],.035,2.813,wood,9);
          g.quill(bronze,[x,2.79,d],[.64*x,2.79,d],.027);
          silk(.72*x,2.291,d,.149,2.79,j===1?'#ec5021':'#ffaf49');
        }
      }
    }else{
      g.cylinder([x,.043,z],.165,.081,wood,10);
      g.cylinder([x,.743,z],.032,1.414,wood,10,.053);
      for(const y of [.103,.193,1.491,1.971])g.cylinder([x,y,z],.055,.072,bronze,10);
      g.cylinder([x,1.763,z],.026,.627,wood,8);
      g.quill(wood,[x,2.025,z],[x,2.092,z+.42],.026);
      silk(x,1.709,z+.377,.19,2.08,'#ffae44');
    }
  }
  return {wood:g.bake(),silk:shade.bake(),lights};
}

// One joined mesh for the round table, three unoccupied stools, warmed
// wine, moon cakes, fruit and place settings. Dimensions are in metres.
export function feastTable(){
  const {cylinder,quill,feather,box,bake}=workshop();
  const vessels=workshop(),stools=workshop();
  const polar=(a:number,r:number,y:number):XYZ=>[r*Math.sin(a),y,z0+r*Math.cos(a)];
  const centre=(y:number):XYZ=>[0,y,z0];
  const top=.746;
  cylinder(centre(.708),.683,.076,wood,56);
  cylinder(centre(.735),.687,.011,gold,56);
  cylinder(centre(.692),.691,.024,rim,56);
  cylinder(centre(.639),.604,.074,rim,40);
  cylinder(centre(.603),.612,.016,bronze,48);
  cylinder(centre(top+.001),.647,.003,bronze,56);
  cylinder(centre(top+.003),.64,.003,'#72342a',56);
  for(let i=0;i<8;i++){
    const a=(i+.5)*pi/4;
    // Inset the stretcher and feet, leaving space for the seated robes.
    box(polar(a,.399,.316),[.082,.628,.086],wood,a);
    box(polar(a,.401,.071),[.096,.107,.092],rim,a);
    box(polar(a,.401,.096),[.098,.014,.098],bronze,a);
    quill(wood,polar(a,.394,.129),polar(a+pi/4,.394,.129),.021);
    for(const sign of [-1,1])quill(wood,polar(a,.40,.432),polar(a+sign*.294,.416,.626),.022);
  }
  for(const a of [-pi/3,0,pi/3]){
    const [x,,z]=polar(a,.987,0);
    for(const [y,r,h,c] of [[.43,.227,.084,wood],[.459,.232,.014,bronze],[.475,.213,.017,rim]] as const)
      stools.cylinder([x,y,z],r,h,c,24);
    for(const sign of [-1,1])for(const s of [-1,1])
      stools.quill(wood,[x+sign*.12,0,z+s*.12],[x+sign*.109,.397,z+s*.109],.026,.021);
  }
  function plate(x:number,z:number,r:number){
    cylinder([x,.761,z],r*.591,.021,jade,24);
    cylinder([x,.776,z],r,.023,porcelain,32,r*.71);
    cylinder([x,.786,z],r,.006,blue,32);
    cylinder([x,.79,z],r*.934,.004,jade,32);
    cylinder([x,.793,z],r*.766,.0035,porcelain,32);
  }
  for(let j=0;j<6;j++){
    const a=j*pi/3,[x,,z]=polar(a,.536,0);
    plate(x,z,.078);
    const c=polar(a+.281,.542,.75);
    vessels.profile(c,[[.017,0],[.025,.009],[.024,.021],[.041,.053],[.042,.057],[.037,.058],[.034,.05],[0,.042]],jade,16);
    cylinder([c[0],.806,c[2]],.0425,.005,gold,16);
    cylinder([c[0],.809,c[2]],.035,.003,'#924e2a',16);
    for(const gap of [.18,.211])quill('#ce9c5e',polar(a-gap,.624,.76),polar(a-gap*1.48,.397,.762),.005,.0028);
  }
  // The warmer is a second vessel, with a darker neck at its rim.
  const pot:XYZ=[.051,.753,z0+.023];
  const ewer=workshop();
  ewer.profile(pot,[[.067,0],[.083,.021],[.112,.124],[.116,.156],[.096,.167],[.073,.17],
    [.091,.212],[.077,.251],[.037,.276],[.042,.291],[0,.306]],jade);
  for(const y of [.877,.913])ewer.cylinder([.051,y,z0+.023],.116,.009,blue);
  ewer.cylinder([.051,1.045,z0+.023],.045,.013,gold);
  ewer.feather(gold,[.051,1.068,z0+.023],[.018,.016,.018]);
  ewer.quill(jade,[-.012,.947,z0],[-.091,.986,z0],.033,.016);
  ewer.quill(jade,[-.091,.986,z0],[-.125,1.045,z0],.016,.01);
  ewer.quill(gold,[.117,.95,z0],[.209,.987,z0],.016);
  ewer.quill(gold,[.209,.987,z0],[.172,1.055,z0],.016);
  ewer.quill(gold,[.172,1.055,z0],[.089,1.012,z0],.016);
  plate(-.224,z0-.161,.151);
  for(let k=0;k<4;k++){
    const a=k*2*pi/3,r=k===3?0:.069;
    const x=-.224+r*Math.sin(a),z=z0-.161+r*Math.cos(a),y=.797+(k===3?.042:0);
    cylinder([x,y+.021,z],.054,.042,'#cb7636',24);
    cylinder([x,y+.042,z],.049,.004,'#a65425',24);
    cylinder([x,y+.044,z],.017,.012,'#e7a455',10);
    for(let i=0;i<10;i++){
      const b=pi*i/5;
      cylinder([x+.036*Math.sin(b),y+.044,z+.036*Math.cos(b)],.011,.006,'#e7a455',6);
    }
  }
  for(const [x,z,c] of [[.29,z0-.16,'#c24f22'],[-.206,z0+.224,'#deb051'],[.223,z0+.242,'#9a452e']] as const){
    plate(x,z,.113);
    for(let i=0;i<6;i++){
      const r=i===5?0:.057,y=i===5?.888:.829,a=i*pi*.4;
      const s=x+r*Math.sin(a),d=z+r*Math.cos(a);
      feather(c,[s,y,d],[.034,.035,.036],.052,a,8);
      quill('#626238',[s,y+.027,d],[s+.006,y+.044,d],.003);
    }
  }
  const parts=[bake(),vessels.bake(),ewer.bake().scale(.692,.684,.692)
    .translate(.008,.75*.316,.316*z0+.026)];
  // Move the whole setting toward the unoccupied half. This clears
  // Grandmother Jia's sleeves and the cup, without moving either row of
  // seats or changing the hand-off between her and Jia She.
  for(const geometry of parts)geometry.translate(0,0,.116);
  parts.push(stools.bake());
  const combined=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  return combined;
}

export function moonScreen(){
  const g=workshop(),silk:T.BufferGeometry[]=[];
  for(let i=0;i<6;i++){
    const r=i%2?.194:-.194;
    const x=(i-2.5)*.593;
    const p=(u:number,y:number,z=0):XYZ=>[x+u*Math.cos(r)+z*Math.sin(r),y,-1.181+z*Math.cos(r)-u*Math.sin(r)];
    g.box(p(0,.966),[.589,1.711,.034],wood,r);
    g.box(p(0,1.031,.019),[.546,1.447,.012],bronze,r);
    const pane=new T.PlaneGeometry(.515,1.407).rotateY(r).translate(...p(0,1.031,.026));
    const uv=pane.attributes.uv;
    for(let j=0;j<4;j++){
      const u=uv.getX(j);
      uv.setXY(j,(i+.018+.964*u)/6,.01+.98*uv.getY(j));
    }
    silk.push(pane);
    for(const s of [-1,1]){
      g.box(p(s*.278,.921),[.048,1.842,.068],rim,r);
      for(const y of [.18,.256,1.79])g.box(p(s*.278,y),[.052,.023,.071],gold,r);
    }
  }
  const paper=mergeGeometries(silk);
  silk.forEach(g=>g.dispose());
  return {frame:g.bake(),paper,map:screenPainting()};
}

export function osmanthus(){
  const {bake,petal,stalk,between}=gardenInk(902);
  const up=v([0,1,0]);
  stalk('#724624',v([-.12,0,0]),v([.106,0,0]),.0075,.0058);
  for(let j=0;j<5;j++){
    const h=v([-.021+.039*j,0,0]),tip=v([h.x+(j-1.5)*.039,.124+.057*Math.sin(j*.955),.042+.039*Math.cos(4*j)]);
    stalk('#617233',h,tip,.004,.0016);
    for(let k=0;k<7;k++){
      const a=k*2.4+j,side=v([Math.sin(a),.31+between(0,.66),Math.cos(a)]).normalize();
      const base=h.clone().lerp(tip,.22+.114*k);
      petal(k%2?'#8dba61':'#458b50',base,base.clone().addScaledVector(side,between(.063,.113)),up,.02,.007,0);
      for(let m=0;m<3;m++){
        const root=base.clone().addScaledVector(side,.014*m);
        for(let i=0;i<4;i++){
          const b=pi*i/2+k;
          petal(m?'#ffc13d':'#ffe39c',root,root.clone().add(v([.012*Math.sin(b),.013*Math.cos(b)+.004,.008])),v([0,.7,.7]),.0072,-.002);
        }
      }
    }
  }
  return bake();
}
