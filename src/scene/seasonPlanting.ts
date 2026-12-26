import * as THREE from 'three';
import type {Vec3} from '../data/types';
import type {OpeningManifest} from '../data/planting';
import type {GardenSeason} from './seasonMaterials';

type Kind='peach'|'crabapple'|'osmanthus'|'plum'|'seedpod';
export type SeasonalPlant={kind:Kind;position:Vec3;scale:number;rotation:number;placeId:string};
const distance=(a:Vec3,b:Vec3)=>Math.hypot(a[0]-b[0],a[2]-b[2]);

/**
 * Staged additions only. Use existing planted ground or aquatic anchors
 * (including their authored elevations), never a flat y=0 scattering grid.
 */
export function seasonalPlants(manifest:OpeningManifest,season:GardenSeason):SeasonalPlant[]{
 const result:SeasonalPlant[]=[];
 if(season==='summer')return result;
 if(manifest.plantingIndex)return manifest.plantingIndex.seasons[season];
 const beds=[...(manifest.understory??[]),...(manifest.sunwenPlanting??[]).filter(p=>p.kind!=='lotus')];
 for(const [i,place] of manifest.places.entries()){
  const [x,,z]=place.position;
  const options=beds.filter(p=>{
   if(p.placeId!==place.id||Math.abs(p.position[0]-x)<3.1)return false;
   if(distance(p.position,place.position)>36)return false;
   if(place.hotspots.some(h=>Math.hypot(p.position[0]-x-h.position[0],p.position[2]-z-h.position[2])<2.1))return false;
   return !manifest.vegetation?.some(t=>distance(t.position,p.position)<2.4);
  });
  const featured=['xiaoxiangguan','yihongyuan','qiushuangzhai','hengwuyuan','luxuean','longcuian'].includes(place.id);
  for(const side of i%2?[1,-1]:[-1,1]){
   const target:Vec3=[x+side*8,0,z+6];
   const p=options.filter(o=>(o.position[0]-x)*side>0&&!result.some(r=>distance(r.position,o.position)<4))
    .sort((a,b)=>distance(a.position,target)-distance(b.position,target))[0];
   if(!p)continue;
   const kind=season==='winter'?'plum':season==='autumn'?'osmanthus':
    place.id==='yihongyuan'||place.id==='qiushuangzhai'||(side<0&&place.id!=='xiaoxiangguan')?'crabapple':'peach';
   result.push({kind,position:p.position,scale:(.87+.08*Math.cos(i*7+side))*(featured?1.13:1),rotation:p.rotation,placeId:place.id});
   if(!featured)break;
  }
 }
 if(season==='autumn'||season==='winter'){
  const lotus=manifest.sunwenPlanting?.filter(p=>p.kind==='lotus')??[];
  for(const [i,p] of lotus.entries()){
   if(i%(season==='winter'?7:3))continue;
   result.push({kind:'seedpod',position:p.position,scale:p.scale*.85,rotation:p.rotation,placeId:p.placeId??'ouxiangxie'});
  }
 }
 return result;
}

const V=THREE.Vector3;
type Point=THREE.Vector3;
const up=new V(0,1,0);
const polar=(a:number,r:number,y:number)=>new V(Math.cos(a)*r,y,Math.sin(a)*r);
const tau=2*Math.PI;

/** A small, reproducible set of faceted botanical prototypes instanced in the scene. */
class Form{
 positions:number[]=[];colors:number[]=[];
 private palette=new Map<string,THREE.Color>();
 triangle(a:Point,b:Point,c:Point,hex:string,light=1){
  let color=this.palette.get(hex);
  if(!color){color=new THREE.Color(hex);this.palette.set(hex,color);}
  for(const p of [a,b,c]){
   this.positions.push(p.x,p.y,p.z);
   this.colors.push(color.r*light,color.g*light,color.b*light);
  }
 }
 stem(a:Point,b:Point,r:number,end:number,hex:string,sides=5){
  const axis=b.clone().sub(a).normalize();
  const u=axis.clone().cross(Math.abs(axis.y)>.9?new V(0,0,1):up).normalize();
  const v=axis.clone().cross(u);
  const rim=(i:number)=>u.clone().multiplyScalar(Math.cos(tau*i/sides)).addScaledVector(v,Math.sin(tau*i/sides));
  for(let i=0;i<sides;i++){
   const p=rim(i),q=rim(i+1);
   const a0=a.clone().addScaledVector(p,r),a1=a.clone().addScaledVector(q,r);
   const b0=b.clone().addScaledVector(p,end),b1=b.clone().addScaledVector(q,end);
   this.triangle(a0,a1,b1,hex);this.triangle(b1,b0,a0,hex);
  }
 }
 leaf(base:Point,a:number,size:number,hex:string){
  const center=base.clone().add(polar(a,.45*size,.18*size));
  const tip=base.clone().add(polar(a,size,.08*size));
  const left=center.clone().add(polar(a+1.57,size*.22,0));
  const right=center.clone().add(polar(a-1.57,size*.22,0));
  this.triangle(base,left,tip,hex,.87);
  this.triangle(tip,right,base,hex,1.11);
 }
 bloom(center:Point,a:number,r:number,hex:string,near:boolean,kind:Kind){
  const face=polar(a,.87,.5),x=polar(a+1.57,1,0),y=face.clone().cross(x);
  const petals=kind==='osmanthus'?4:5;
  const petal=(angle:number,radius:number,h:number)=>center.clone().addScaledVector(x,r*radius*Math.cos(angle)).addScaledVector(y,r*radius*Math.sin(angle)).addScaledVector(face,h*r);
  for(let i=0;i<petals;i++){
   const mid=tau*i/petals;
   const left=petal(mid-.53,.74,.15),right=petal(mid+.53,.74,.15);
   const tip=petal(mid,1,.27);
   if(near){
    this.triangle(center,left,tip,hex,.93);
    this.triangle(center,tip,right,hex,1.15);
   }else this.triangle(center,left,petal(mid+.58,.96,.25),hex);
  }
  if(near)this.triangle(petal(0,.24,.15),petal(2.1,.24,.15),petal(4.2,.24,.15),'#ffd467');
 }
 geometry(){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
 }
}

function spentLotus(form:Form,near:boolean){
 const start=new V(0,-.09,0),bend=new V(.09,.46,.03),pod=new V(-.035,.68,.11);
 form.stem(start,bend,.016,.012,'#736238',4);form.stem(bend,pod,.012,.01,'#8d6741',4);
 const top=new V(.01,.744,.11);
 form.stem(pod,top,.023,.087,'#9b693d',8);
 for(let i=0;i<8;i++){
  const rim=(k:number)=>top.clone().add(polar(k*tau/8,.086,-.036*Math.cos(k*tau/8)));
  form.triangle(top,rim(i),rim(i+1),'#774528');
  if(near){
   const seed=top.clone().lerp(rim(i),.60);
   seed.y+=.006;
   form.triangle(seed.clone().add(new V(.015,0,0)),seed.clone().add(new V(-.01,0,.012)),seed.clone().add(new V(-.01,0,-.012)),'#302e1b');
  }
 }
 const leaf=new V(-.25,.19,-.17);
 form.stem(start,leaf,.012,.009,'#937040',4);
 for(let i=0;i<10;i++){
  const rim=(k:number)=>leaf.clone().add(polar(k*tau/11,.24+.035*Math.sin(4*k),.065*Math.cos(k*1.76)));
  form.triangle(leaf,rim(i),rim(i+1),i%3===0?'#a38042':'#7f7640');
 }
}

export function botanicalForm(kind:Kind,near:boolean){
 const form=new Form();
 if(kind==='seedpod'){spentLotus(form,near);return form.geometry();}
 const plum=kind==='plum',osmanthus=kind==='osmanthus',crab=kind==='crabapple';
 const bark=plum?'#4e3431':osmanthus?'#625440':'#63443e';
 const blossoms=plum?['#a41c3d','#dc3850','#fb7876']:osmanthus?['#f4b84e','#f9da75','#ffe19b']:
  crab?['#ef718a','#fda5b0','#fff4df']:['#f3a5bd','#ffd0d3','#fa82a3'];
 const root=new V(0,-.16,0),knee=new V(-.18,.68,.03),fork=new V(plum?.23:.06,1.36,-.03);
 form.stem(root,knee,.15,.108,bark,7);
 form.stem(knee,fork,.114,.077,bark,6);
 for(let j=0;j<(plum?6:8);j++){
  const a=j*2.39996;
  const split=knee.clone().lerp(fork,.27+.73*j/7);
  const spread=(osmanthus?.86:1.18)-j*.07;
  const turn=split.clone().add(polar(a,spread*.64,.28+.09*Math.cos(j*5)));
  const end=turn.clone().add(polar(a+.32,spread*.59,.35+j*.108));
  form.stem(split,turn,.064,.041,bark);form.stem(turn,end,.042,.017,bark);
  for(let k=0;k<(near?5:3);k++){
   const h=near?k/4:k/2;
   const from=turn.clone().lerp(end,h),dir=a+(k%2?1:-1)*(.54+.67*h);
   const tip=from.clone().add(polar(dir,.39+.18*Math.cos(2*k+j),.25+.12*Math.sin(3*k+j)));
   form.stem(from,tip,.021,.005,bark,3);
   for(let f=0;f<(near?7:3);f++){
    const angle=dir+f*2.4;
    const center=from.clone().lerp(tip,.2+.8*(f+1)/(near?7:3));
    const offset=polar(angle,.06,.06*Math.sin(angle));
    if(near)form.stem(center,center.clone().add(offset),.008,.004,bark,3);
    center.add(offset);
    if(!plum)form.leaf(center,angle+.8,osmanthus?.32:.18,osmanthus?'#486c3e':'#74914f');
    if(osmanthus)form.leaf(center,angle-.8,.30,'#739246');
    const radius=(near?1:1.65)*(osmanthus?.065:plum?.098:.125)*(.87+.18*Math.cos(j+4*k+f));
    form.bloom(center,angle,radius,blossoms[(j+k+f)%3],near,kind);
   }
  }
 }
 return form.geometry();
}
