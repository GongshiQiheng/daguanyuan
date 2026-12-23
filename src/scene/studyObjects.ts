import * as T from 'three';
import {Inlay} from '../repertory/inlay';
import type {XYZ} from '../repertory/staging';
import {gardenInk,type GardenInk} from './gardenInk';
import {writingSurface} from './studyScale';

const point=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const tau=2*Math.PI,up=point(0,1,0);
function chrysanthemum(ink:GardenInk,center:T.Vector3,axis:T.Vector3,r:number,turn:number){
  const left=axis.clone().cross(up).normalize(),forward=axis.clone().cross(left);
  const root=center.clone().addScaledVector(axis,-.29*r);
  for(const [count,elevation,width,color] of [
    [17,-.24,.244,'#e4dfcb'],[15,.23,.278,'#fff8e5'],[13,.59,.288,'#fffdf2'],
    [11,.97,.225,'#fff9db'],[8,1.294,.183,'#f8eda2']
  ] as const){
    for(let i=0;i<count;i++){
      const a=tau*i/count+turn+elevation*1.7;
      const radial=left.clone().multiplyScalar(Math.cos(a)).addScaledVector(forward,Math.sin(a));
      const d=r*ink.between(.88,1.085);
      const tip=center.clone().addScaledVector(radial,d*Math.cos(elevation)).addScaledVector(axis,d*Math.sin(elevation));
      // Roll the outer petals down and the inner whorl towards the centre.
      const normal=axis.clone().multiplyScalar(Math.cos(elevation)).addScaledVector(radial,-Math.sin(elevation));
      ink.petal(color,root,tip,normal,width*d,-d*.145,.842,.41);
    }
  }
}

// Chapter 40 names the vessel, flowers, inkstones and brushes. Dimensions,
// stands and ornament are interpretive and shared by both delivery tiers.
// A porcelain scroll holder beside the west bay, clear of the painters.
export function scrollHolder(){
  const ink=new Inlay();
  const blue='#325467',glaze='#97b5ac',rim='#836847';
  function vessel(nodes:number[][],c:string){
    ink.add(new T.LatheGeometry(nodes.map(([r,y])=>new T.Vector2(r,y)),32),c);
  }
  vessel([[0,0],[.151,0],[.153,.041],[.117,.057],[.165,.134],[.223,.26],[.226,.322],
    [.211,.385],[.159,.452],[.136,.491],[.147,.543],[.138,.546],[.123,.491],[.107,.441],[0,.392]],glaze);
  vessel([[.153,.032],[.153,.04],[.125,.047]],rim);
  vessel([[.205,.218],[.224,.259],[.226,.317]],blue);
  vessel([[.137,.496],[.14,.506],[.139,.513]],blue);
  vessel([[.147,.529],[.152,.544],[.136,.553],[.126,.544]],rim);
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9;
    ink.add(new T.BoxGeometry(.037,.037,.009).rotateZ(.785).rotateY(a),
      '#dbbd76',[.224*Math.sin(a),.271,.224*Math.cos(a)]);
  }
  for(let i=0;i<5;i++){
    const h=.269+.061*Math.sin(i*3.146+.72),angle=i*2.47,lean=.219+.116*Math.cos(i*1.33);
    const roll=(r:number,d:number,y:number,c:string)=>{
      const radial=.03+y*Math.sin(lean);
      const g=new T.CylinderGeometry(r,r,d,14).rotateX(lean).rotateY(angle);
      ink.add(g,c,[radial*Math.sin(angle),.44+y*Math.cos(lean),radial*Math.cos(angle)]);
    };
    roll(.032,h,h/2,['#d2bc94','#a68060','#849a95','#e3cca0','#74443c'][i]);
    roll(.025,.012,h,'#e8deb4');
    roll(.009,.034,h+.009,'#523628');
    roll(.033,.016,h-.053,rim);
  }
  const mesh=ink.mesh('studio-scroll-holder',.38,.111);
  mesh.position.set(-5,.587,-6.598);
  mesh.receiveShadow=true;
  return {root:mesh,dispose(){mesh.geometry.dispose();mesh.material.dispose()}};
}

export function studyObjects(){
  const g=new Inlay(),ink=gardenInk(4021),[x,z]=[-8,-5.91];
  const floor=.587,base=floor+.57,neck=base+.584,wood='#4e241d',bronze='#b38751';
  function turned(at:XYZ,c:string,profile:number[][],segments:number){
    g.add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments),c,at);
  }
  const foot:XYZ=[x,floor,z];
  turned(foot,wood,[[.305,0],[.318,.046],[.283,.074],[.226,.076],[.222,.047],[.221,.012]],32);
  turned(foot,wood,[[.239,.431],[.252,.468],[.302,.476],[.335,.506],[.33,.529],[.353,.54],[.353,.565],[.326,.57],[0,.57]],32);
  for(const [y,r] of [[.032,.318],[.516,.335],[.55,.355]]){
    g.add(new T.TorusGeometry(r,.004,4,32),bronze,[x,floor+y,z],[Math.PI/2,0,0]);
  }
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    const path=[[.264,.032],[.297,.121],[.261,.241],[.237,.363],[.284,.498]];
    g.line(path.map(([r,y])=>[x+r*Math.cos(a),floor+y,z+r*Math.sin(a)] as XYZ),.031,wood);
    const X=x+.267*Math.cos(a),Z=z+.267*Math.sin(a);
    g.add(new T.CylinderGeometry(.03,.032,.029,9),bronze,[X,floor+.038,Z]);
  }
  const glaze=new T.LatheGeometry([[0,0],[.172,0],[.176,.023],[.163,.042],[.206,.057],
    [.25,.092],[.299,.149],[.327,.201],[.344,.256],[.351,.31],[.344,.359],[.318,.414],
    [.278,.453],[.197,.493],[.146,.514],[.132,.535],[.143,.559],[.163,.57],[.162,.583],
    [.149,.59],[.129,.583],[.111,.557],[.108,.451],[0,.45]].map(p=>new T.Vector2(...p)),44);
  g.add(glaze,'#87b8b3',[x,base,z]);
  const clay=g.parts.at(-1)!,attr=clay.attributes.position,c=clay.attributes.color;
  for(let j=0;j<attr.count;j++){
    const v=attr.getY(j)-base,azimuth=Math.atan2(attr.getX(j)-x,attr.getZ(j)-z);
    const k=.79+.153*Math.sin(4.2*v)+.039*Math.cos(7.1*v+azimuth*6)+.014*Math.cos(azimuth*23-20*v);
    c.setXYZ(j,c.getX(j)*k*(1+.3*v),c.getY(j)*k,c.getZ(j)*k);
  }
  for(const [y,r] of [[.021,.173],[.477,.235],[.486,.213],[.58,.162]]){
    g.add(new T.TorusGeometry(r,.0045,4,44),y>.56?'#d9ce9b':'#74a6a0',[x,base+y,z],[Math.PI/2,0,0]);
  }
  for(let i=0;i<23;i++){
    const a=i*2.39996,h=Math.sqrt((i+.25)/23),C=Math.cos(a),S=Math.sin(a);
    const stem=point(x+.088*C,neck-.053,z+.088*S);
    const d=.424*h;
    const tip=point(x+d*C,neck+.532-.263*h*h+ink.between(-.062,.035),z+d*S);
    const middle=stem.clone().lerp(tip,.48);middle.y+=.051;
    ink.stalk('#475534',stem,middle,.0068,.0059);
    ink.stalk('#727439',middle,tip,.0059,.0041);
    for(let k=0;k<4;k++){
      const from=stem.clone().lerp(middle,.53+.115*k);
      const dir=a+(k%2?1:-1)*ink.between(.169,1.446);
      const length=ink.between(.135,.26);
      const to=from.clone().add(point(Math.cos(dir)*length,ink.between(-.087,.079),Math.sin(dir)*length));
      ink.blade(k%2?'#3c5c34':'#648045',from,to,.052,.066,ink.between(-1.22,.647),.36,3);
    }
    chrysanthemum(ink,tip,point(.86*C*h,1-.748*h*h,.86*S*h).normalize(),ink.between(.074,.096),a);
  }

  const {xScale,zScale,top}=writingSurface;
  for(const [index,offset] of [-3.4,-2.5,2.2,3.2].entries()){
    const u=offset*xScale,w=-6-.75*zScale,H=.183+.017*(index%3);
    const profile=[[0,0],[.085,0],[.091,.018],[.086,.031],[.087,H-.011],[.09,H],
      [.076,H+.003],[.071,H-.066],[0,H-.076]];
    turned([u,top,w],index%2?'#76442c':'#573025',profile,18);
    for(const y of [.035,H-.022,H-.011]){
      g.add(new T.TorusGeometry(.086,.0021,4,16),bronze,[u,top+y,w],[Math.PI/2,0,0]);
    }
    for(let j=0;j<12;j++){
      const a=2.39996*j,C=Math.cos(a),S=Math.sin(a),rho=.013+.049*Math.sqrt(j/12);
      const from=point(u+C*rho,top+H-.044,w+S*rho);
      const tip=point(u+C*rho*1.84,top+H+ink.between(.121,.294),w+S*rho*1.84);
      const h=tip.clone().sub(from).normalize();
      const mount=tip.clone().addScaledVector(h,.018);
      ink.stalk(j%3===1?'#8d4628':'#c19154',from,tip,.0049,.0068,6);
      ink.stalk(j%3===1?bronze:'#392522',tip,mount,.007,.007,6);
      ink.stalk(j%3===0?'#171e1c':'#ebe2c5',mount,mount.clone().addScaledVector(h,.037),.007,.0004,6);
    }
  }
  const solid=g.mesh('autumn-study',.42,.10);
  const bouquet=new T.Mesh(ink.bake(),new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.76}));
  bouquet.name='autumn-bouquet';
  solid.receiveShadow=bouquet.receiveShadow=true;
  const root=new T.Group();
  root.add(solid,bouquet);
  return {root,dispose(){
    for(const m of [solid,bouquet]){
      m.material.dispose();
      m.geometry.dispose();
    }
  }};
}
