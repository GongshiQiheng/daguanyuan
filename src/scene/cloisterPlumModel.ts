import * as T from 'three';
import {Vector3 as V} from 'three';
import type {GardenSeason} from './seasonMaterials';

type Knot=[number,number,number,number];
const up=new V(0,1,0),tau=Math.PI*2;
const tint=new T.Color();
const along=(p:V,d:V,length:number)=>p.clone().addScaledVector(d,length);
const radial=(a:number,r:number,h:number)=>new V(Math.cos(a)*r,h,Math.sin(a)*r);

class Surface {
  xyz:number[]=[];
  rgb:number[]=[];
  uv:number[]=[];
  indices:number[]=[];
  vertex(p:V,color:number,k=1,u=0,v=0){
    const i=this.xyz.length/3;
    this.xyz.push(p.x,p.y,p.z);
    tint.setHex(color);
    this.rgb.push(tint.r*k,tint.g*k,tint.b*k);
    this.uv.push(u,v);
    return i;
  }
  face(a:number,b:number,c:number){this.indices.push(a,b,c)}
  mesh(name:string,map:T.Texture|null=null){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    if(map)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.86,side:T.DoubleSide});
    const m=new T.Mesh(g,material);
    m.name=name;
    m.castShadow=true;m.receiveShadow=true;
    return m;
  }
}

// A small local bark tile. Grain follows the bend of each limb via its
// transported cross sections. Narrow fissures alternate with lichen flecks.
function barkGrain(){
  const size=128,data=new Uint8Array(size*size*4);
  let seed=44981;
  const noise=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(let i=0;i<size;i++)for(let j=0;j<size;j++){
    const x=tau*j/size,y=tau*i/size;
    const warp=.53*Math.sin(x*4+y)+.18*Math.sin(y*3-x*5);
    const crack=Math.sin(x*13+warp*2)+.69*Math.sin(x*31+warp*4)+.44*Math.sin(y*2+x*6);
    const lichen=Math.sin(7*x+Math.sin(y*5))+.78*Math.cos(x*11-y*6)+noise()*.61>1.92;
    const light=Math.max(80,Math.min(255,204+noise()*46+(crack< -1.05?-73:14*crack)));
    const n=(i*size+j)*4;
    data[n]=lichen?173:light;data[n+1]=lichen?212:light;data[n+2]=lichen?188:light;data[n+3]=255;
  }
  const map=new T.DataTexture(data,size,size);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

// Chs. 49–50 describe rouge-coloured blossom in the snow and one very
// long, nearly horizontal spray. The particular silhouettes are invented.
export function cloisterPlums(low:boolean,season:GardenSeason){
  const winter=season==='winter',autumn=season==='autumn',summer=season==='summer';
  const wood=new Surface(),bloom=new Surface();
  function plum(x:number,z:number,scale:number,turn:number,seed:number){
    const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const origin=new V(x,.099,z);
    // The eastern trunk reaches out of the shadow of the tea-room eaves.
    const point=([a,b,c]:Knot)=>{
      const p=new V(a,b,c).multiplyScalar(scale).applyAxisAngle(up,turn);
      const lean=x>0?Math.max(0,p.y-.16):0;
      p.x-=lean*.27;p.z+=lean*.225;
      return p.add(origin);
    };
    const stem=(p:V,q:V,r:number,t:number)=>p.clone().lerp(q,r).addScaledVector(up,t*scale);
    function limb(path:V[],radii:number[],sides:number){
      if(path.length>4&&radii[0]>.063){
        const spline=new T.CatmullRomCurve3(path);
        const steps=low?2:radii[0]>.34?3:2;
        const lim=(path.length-1)*steps;
        path=spline.getPoints(lim);
        radii=path.map((_,j)=>{
          const i=Math.floor(j/steps),r=radii[i];
          return T.MathUtils.lerp(r,radii[i+1]??r,j/steps-i);
        });
      }
      const u=new V(1,0,0);
      let length=0;
      const phase=random()*tau;
      for(let i=0;i<path.length;i++){
        const axis=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize();
        if(Math.abs(u.dot(axis))>.99)u.set(0,0,1);
        u.addScaledVector(axis,-axis.dot(u)).normalize();
        const v=new V().crossVectors(axis,u),base=wood.xyz.length/3,r=radii[i]*scale;
        if(i)length+=path[i-1].distanceTo(path[i]);
        for(let j=0;j<sides;j++){
          const a=tau*j/sides;
          const normal=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
          const ridge=.085*Math.sin(5*a+phase+.53*length)+.047*Math.sin(a*3-phase+length);
          const frost=winter&&r>.018&&normal.y>.57+.12*Math.sin(length*14+a);
          const p=along(path[i],normal,r*(1+ridge));
          if(frost)p.y+=Math.min(.035,r*.43);
          const skin=normal.y>.36?0x856444:0x725748;
          wood.vertex(p,frost?0xf5f6ec:skin,frost?1.13:.91+ridge*1.69+normal.y*.14,j/sides,length*.82);
          if(i){
            const b=base+j,c=base+(j+1)%sides;
            wood.face(b-sides,c-sides,b);
            wood.face(c-sides,c,b);
          }
        }
      }
    }
    function petalCluster(p:V,axis:V,size:number,bud:boolean){
      const n=axis.clone().normalize(),u=new V().crossVectors(n,Math.abs(n.y)<.91?up:new V(1,0,0)).normalize();
      const v=new V().crossVectors(n,u);
      const start=random()*tau;
      const count=bud?4:5;
      const edge=[0xf46a86,0xf996a0,0xde455e,0xf68186][Math.floor(random()*4)];
      if(summer||autumn)return;
      const base=bloom.vertex(p,0x942734);
      for(let j=0;j<count;j++){
        const a=start+tau*j/count,d=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
        const side=new V().crossVectors(n,d);
        const tip=(t:number,w:number,h:number,c:number)=>bloom.vertex(
          along(p,d,t*size).addScaledVector(side,w*size).addScaledVector(n,h*size),c);
        if(bud){
          const m=tip(.49,-.37,.46,0x982334),b=tip(.49,.37,.46,0xb6324e),e=tip(.12,0,1,edge);
          bloom.face(base,m,b);bloom.face(m,e,b);
        }else{
          const h=.23+.23*Math.sin(a*3);
          const m=tip(.56,-.385,h*.48,0xe03a56),b=tip(.56,.385,h*.48,0xe04256);
          const e=tip(1,0,h+.08,edge);
          bloom.face(base,m,b);
          if(low)bloom.face(m,e,b);
          else{
            const l=tip(.91,-.319,h+.17,edge),r=tip(.91,.319,h+.17,edge);
            bloom.face(m,l,e);bloom.face(m,e,b);bloom.face(e,r,b);
          }
        }
      }
      if(bud)return;
      const core=along(p,n,size*.126),gold=bloom.vertex(along(core,n,size*.177),0xffdb83);
      const rim=bloom.xyz.length/3;
      for(let i=0;i<5;i++){
        const a=i*tau/5;
        bloom.vertex(along(core,u,size*.285*Math.cos(a)).addScaledVector(v,size*.285*Math.sin(a)),0xeb983f);
        bloom.face(gold,rim+i,rim+(i+1)%5);
      }
    }
    function leaf(p:V,a:number,r:number){
      const d=radial(a,r,r*(.13+.422*Math.cos(7*a))),u=radial(a+Math.PI/2,.292*r,0);
      const i=bloom.vertex(p,autumn?0x784323:0x475135);
      bloom.vertex(stem(p,p.clone().add(d),.48,.075*r).add(u),autumn?0xb97d30:0x698745);
      bloom.vertex(p.clone().add(d).addScaledVector(up,-r*.216),autumn?0xf1b94a:0x91ab54);
      bloom.vertex(stem(p,p.clone().add(d),.52,.042*r).sub(u),autumn?0xa85529:0x4d713b);
      bloom.vertex(stem(p,p.clone().add(d),.51,.135*r),autumn?0xe4a43d:0x90af53);
      for(let j=0;j<4;j++)bloom.face(i+4,i+j,i+(j+1)%4);
    }
    function spray(p:V,q:V,angle:number,radius:number){
      const mid=stem(p,q,.56,.037).add(radial(angle-.9,.084*scale,0));
      limb([p,mid,q],[.013,.008,.0026],low?3:4);
      const count=low?3:5;
      for(let j=0;j<count;j++){
        const a=angle+j*2.4,b=j/(count-1),t=.14+.855*b;
        const seat=t<.56?p.clone().lerp(mid,t/.56):mid.clone().lerp(q,(t-.56)/.44);
        const axis=radial(a,1,.81*random()-.25);
        if(j%2===0)axis.x+=(x<0?1:-1)*1.03;
        const r=radius*(.81+.33*random())*scale;
        const bud=j===count-1||random()<.17;
        petalCluster(seat,axis,bud?r*.68:r,bud);
        if(summer){
          for(let k=0;k<4;k++)leaf(seat,a+1.487*k,r*(low?3.24:2.75));
        }else if(autumn&&j!==0)leaf(seat,a,r*2.615);
        else if(!winter&&!autumn&&j%2===1)leaf(seat,a+1.46,r*2.08);
      }
    }
    function bough(knots:Knot[]){
      const path=knots.map(point);
      const widths=knots.map(k=>k[3]);
      widths[0]=Math.min(widths[0]*.64,widths[1]*1.09);
      limb(path,widths,low?4:8);
      for(let i=2;i<path.length;i++){
        const foot=path[i],angle=i*2.399+turn+random()*.76;
        const len=(.53+random()*.56)*scale;
        const elbow=foot.clone().add(radial(angle,.51*len,.19*len));
        const tip=foot.clone().add(radial(angle+.27,.84*len,(.42+.42*random())*len));
        limb([foot,elbow,tip],[.032,.021,.007],low?3:5);
        for(let j=0;j<(low?2:3);j++){
          const a=angle+j*2.399+random()*.63;
          const from=j===0?tip:j===1?elbow:foot.clone().lerp(elbow,.48);
          const end=from.clone().add(radial(a,(.243+.362*random())*scale,(random()*.547-.136)*scale));
          spray(from,end,a,i<4?.092:.077);
        }
      }
    }

    // The stone and moss mound stays between the existing ground leaves.
    // The centre is darker where light cannot reach the spreading roots.
    function rock(at:V,r:number,h:number,color:number){
      const count=low?6:10,crest=bloom.vertex(along(at,up,h),color,1.1);
      for(let j=0;j<count;j++){
        const a=tau*j/count,edge=radial(a,r*(.81+.29*random()),0);
        const i=crest+1+2*j,k=crest+1+2*((j+1)%count);
        const top=along(at,edge,.698).addScaledVector(up,h*(.53+.34*random()));
        bloom.vertex(top,color,.6+.39*random());
        bloom.vertex(at.clone().add(edge).addScaledVector(up,-.021),color,.32);
        bloom.face(crest,k,i);
        bloom.face(i,k,k+1);
        bloom.face(i,k+1,i+1);
      }
    }
    const saved=seed;
    // The green fade in the landscape map extends almost two metres from
    // the stem. A low, broken stone edging encloses the existing ground
    // cover. Its uneven line and inner joint remain clear of the east hall.
    const edge=(a:number)=>scale*(x>0?1-.468*Math.pow(Math.max(0,Math.cos(a+.962)),3):1)*(1.61+.127*Math.sin(a*3+turn)+.067*Math.cos(a*5+.6)-.094*Math.cos(a*2-.8));
    const pad=origin.clone().addScaledVector(up,.044);
    const middle=bloom.vertex(pad,winter?0xd9dfd9:0x342815),rim=bloom.xyz.length/3;
    const stones=low?16:24;
    for(let i=0;i<stones;i++){
      const a=tau*i/stones;
      bloom.vertex(origin.clone().add(radial(a,edge(a)+.093,.052+.019*random())),
        winter?0xe8ece5:i%3===0?0x675133:0x5d5838);
      bloom.face(middle,rim+(i+1)%stones,rim+i);
    }
    for(let i=0;i<stones;i++){
      const a=tau*i/stones,b=tau*(i+1)/stones,h=.12+.067*random();
      const tone=[0x878574,0x8e9186,0x6f746d,0x737974,0x898e7f][i%5];
      const width=.202+.08*random(),base=bloom.xyz.length/3;
      for(const level of [0,1,2])for(const j of [0,1,2,3]){
        const side=j===0||j===3,outer=j>=2;
        const angle=(side?a:b)+(side?1:-1)*(level===2?.019:.003);
        const radius=edge(side?a:b)+(outer?width:0)+(outer?-1:1)*(level===2?.041:0);
        const y=level===0?-.021:level===1?h-.039:h+.017*random();
        const snow=winter&&level===2;
        bloom.vertex(origin.clone().add(radial(angle,radius,y)),snow?0xe2e8e5:tone,level===0?.36:level===1?.73:1.04);
        if(level){
          const p=base+level*4+j,q=base+level*4+(j+1)%4;
          bloom.face(p-4,q-4,p);bloom.face(q-4,q,p);
        }
      }
      bloom.face(base+8,base+9,base+10);bloom.face(base+8,base+10,base+11);
    }
    for(let i=0;i<(low?14:29);i++){
      const a=i*2.399+turn;
      const seat=pad.clone().add(radial(a,edge(a)*(.54+.34*random()),.011));
      const r=.056+.095*random();
      rock(seat,r,r*.73,winter?0xd4dfdb:0x686447);
      if(winter)continue;
      for(let j=0;j<(low?4:7);j++){
        const d=j*2.399+a,span=.125+.147*random();
        const tip=seat.clone().add(radial(d,span,.11+.162*random()));
        const u=radial(d+Math.PI/2,.034+.012*random(),0);
        const mid=stem(seat,tip,.46,.083);
        const p=bloom.vertex(seat,0x414026);
        bloom.vertex(mid.clone().add(u),autumn?0x9b7234:0x597144);
        bloom.vertex(tip,autumn?0xddaf65:0x9ab063);
        bloom.vertex(mid.clone().sub(u),autumn?0x956c34:0x47633d);
        bloom.vertex(along(mid,up,.018),autumn?0xd7a34c:0x91a154);
        for(let k=0;k<4;k++)bloom.face(p+4,p+k,p+(k+1)%4);
      }
    }
    rock(origin,.96,.058,winter?0xd7dfd6:0x4e6038);
    for(let j=0;j<(low?6:11);j++){
      const a=j*2.3995+turn,r=(.086+.12*random())*scale;
      const dirt=origin.clone().add(radial(a,(.518+.357*random())*scale,0));
      rock(dirt,r,.78*r,winter?0xe9eeeb:j%3===0?0x777565:0x636749);
      if(!winter){
        for(let k=0;k<3;k++)leaf(along(dirt,up,.057),a+k-.98,.073+.122*random());
      }
    }
    seed=saved;
    // Keep the broad framework aligned across detail levels.
    const trunk:Knot[]=[
      [0,-.07,0,.41],[.015,.083,0,.353],[-.054,.26,.022,.304],[-.159,.56,.094,.258],
      [-.187,.778,.117,.225],[-.148,.959,.085,.227],[-.025,1.166,.036,.236],
      [.067,1.335,.034,.207],[.034,1.515,.035,.188],[-.16,1.821,-.037,.175],
      [-.253,2.046,-.11,.16],[-.241,2.187,-.17,.146],[-.048,2.556,-.201,.12],
    ];
    limb(trunk.map(point),trunk.map(k=>k[3]),low?8:17);
    for(let i=0;i<7;i++){
      const a=i*tau/7+turn,r=(.696+.367*random())*scale;
      limb([point(trunk[2]),origin.clone().add(radial(a,.26,.118)),
        origin.clone().add(radial(a+.119,.61*r,.049)),origin.clone().add(radial(a,.81*r,.014)),
        origin.clone().add(radial(a-.196,r,-.03))],[.116,.113,.069,.04,.014],low?4:7);
    }
    bough([trunk[6],[.28,1.44,.05,.144],[.631,1.53,.08,.116],[.9,1.81,.129,.082],
      [1.32,1.914,.276,.059],[1.573,1.85,.28,.047],[2.01,2.032,.415,.032],[2.413,2.258,.39,.009]]);
    bough([trunk[9],[-.53,2.026,.039,.119],[-.86,2.264,.16,.099],[-1.233,2.249,.338,.084],
      [-1.543,2.41,.503,.069],[-1.801,2.866,.524,.051],[-2.034,3.035,.576,.03],[-2.237,3.287,.544,.009]]);
    bough([trunk[10],[-.462,2.302,-.364,.106],[-.581,2.432,-.718,.071],[-.957,2.645,-1.062,.052],
      [-1.04,3.052,-1.217,.043],[-1.44,3.302,-1.55,.021],[-1.496,3.606,-1.737,.008]]);
    bough([trunk[11],[-.141,2.483,.163,.109],[.162,2.813,.478,.085],[.165,3.08,.838,.067],
      [.234,3.208,1.196,.044],[.517,3.467,1.443,.033],[.528,3.866,1.61,.008]]);
    bough([trunk[12],[.304,2.79,-.277,.109],[.55,3.157,-.337,.082],[.9,3.216,-.294,.071],
      [1.23,3.366,-.402,.055],[1.431,3.69,-.593,.04],[1.866,3.992,-.61,.022],[2.064,4.317,-.578,.009]]);
    bough([trunk[12],[-.063,2.885,-.132,.11],[-.329,3.341,-.07,.099],[-.548,3.71,-.184,.082],
      [-.521,4.159,-.261,.064],[-.321,4.464,-.197,.055],[-.402,4.802,-.111,.036],
      [-.644,5.031,.021,.03],[-.595,5.471,.11,.012]]);
    bough([[-.329,3.322,-.07,.076],[-.254,3.721,-.086,.069],[.181,4.083,-.033,.057],
      [.5,4.214,.194,.048],[.663,4.473,.244,.036],[.792,4.823,.252,.029],[.991,4.994,.331,.009]]);
  }
  plum(-8,4,1,1.182,21231);
  plum(7,7,.898,-1.63,8551);
  const bark=barkGrain(),branches=wood.mesh('cloister-wood',bark),flowers=bloom.mesh('cloister-red-plum');
  const root=new T.Group();
  root.name='cloister-plums';
  root.add(branches,flowers);
  return {root,dispose(){
    bark.dispose();
    branches.geometry.dispose();branches.material.dispose();
    flowers.geometry.dispose();flowers.material.dispose();
  }};
}

// Only the two front trees in the delivered GLBs are replaced. The rear
// plum, pine, and the small potted plant merged into the low mesh survive.
// Refuse an unknown export or split faces, leaving the original visible.
const full=[['longcuian_bark',13610,5464],['longcuian_flower',75050,24300],['longcuian_leafdark',8592,2592]] as const;
const small=[['Mobile_longcuian_plants',33499,6400]] as const;
function rearGeometry(mesh:T.Mesh,scene:T.Object3D,count:number,removed:number){
  const source:T.BufferGeometry=mesh.geometry,pos=source.getAttribute('position'),faces=source.index;
  if(!faces||pos?.count!==count||source.groups.length)return;
  const matrix=new T.Matrix4(),point=new V();
  for(let p:T.Object3D|null=mesh;p&&p!==scene;p=p.parent){
    if(p.matrixAutoUpdate)p.updateMatrix();
    matrix.premultiply(p.matrix);
  }
  const map=new Int32Array(count);
  let n=0;
  for(let i=0;i<count;i++){
    const {x,z}=point.fromBufferAttribute(pos,i).applyMatrix4(matrix);
    const front=(x< -3&&x> -12&&z> -1&&z<9)||(x>3&&x<11&&z>2&&z<11);
    map[i]=front?-1:n++;
  }
  const keep:number[]=[];
  for(let i=0;i<faces.count;i+=3){
    const a=map[faces.getX(i)],b=map[faces.getX(i+1)],c=map[faces.getX(i+2)];
    if((a<0)!==(b<0)||(a<0)!==(c<0))return;
    if(a>=0)keep.push(a,b,c);
  }
  if(faces.count-keep.length!==removed*3)return;
  const out=new T.BufferGeometry();
  for(const [key,attr] of Object.entries(source.attributes)){
    if(!(attr instanceof T.BufferAttribute))return;
    const size=attr.itemSize,array=attr.array.slice(0,n*size);
    for(let i=0;i<count;i++)if(map[i]>=0){
      for(let k=0;k<size;k++)array[map[i]*size+k]=attr.array[i*size+k];
    }
    out.setAttribute(key,new T.BufferAttribute(array,size,attr.normalized));
  }
  return out.setIndex(keep);
}

function mount(scene:T.Object3D,low:boolean,season:GardenSeason){
  const changes:{mesh:T.Mesh;before:T.BufferGeometry;after:T.BufferGeometry}[]=[];
  for(const [name,vertices,removed] of low?small:full){
    const mesh=scene.getObjectByName(name);
    const after=mesh instanceof T.Mesh?rearGeometry(mesh,scene,vertices,removed):undefined;
    if(!(mesh instanceof T.Mesh)||!after){
      for(const item of changes)item.after.dispose();
      return;
    }
    changes.push({mesh,before:mesh.geometry,after});
  }
  const pair=cloisterPlums(low,season);
  for(const item of changes)item.mesh.geometry=item.after;
  scene.add(pair.root);
  return {users:0,remove(){
    pair.root.removeFromParent();
    pair.dispose();
    for(const {mesh,before,after} of changes){
      if(mesh.geometry===after)mesh.geometry=before;
      after.dispose();
    }
  }};
}

const installed=new WeakMap<T.Object3D,NonNullable<ReturnType<typeof mount>>>();
export function arrangePlums(scene:T.Object3D,low:boolean,season:GardenSeason){
  const set=installed.get(scene)??mount(scene,low,season);
  if(!set)return ()=>{};
  installed.set(scene,set);
  set.users++;
  let active=true;
  return ()=>{
    if(!active)return;
    active=false;
    if(--set.users===0){installed.delete(scene);set.remove()}
  };
}
