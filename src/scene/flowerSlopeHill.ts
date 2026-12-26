import {BufferGeometry,Color,Float32BufferAttribute,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {gardenInk} from './gardenInk';
import {stoneTools} from './gateSurfaces';

const {abs,sin,cos,hypot}=Math;
export function ease(a:number,b:number,x:number){
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

// A spring hillside, not a reconstruction of the location of the mound.
// The left ridge is higher. The path descends between the two shoulders.
// Keep a genuinely level patch under the actors, shadows and fallen flowers.
export function hill(x:number,z:number){
  const rim=ease(1.18,4.88,-z);
  const shoulder=ease(1.65,3.6,abs(x))*ease(1.55,-2.78,z);
  const bank=rim*(1.39+.39*cos(x*1.32-z*.42)-.161*x+.17*sin(x*2.51+z*.71))+
    shoulder*(.59+.125*sin(z*3.72+x*1.55)+.09*cos(x*5.03-z*1.15));
  const skirt=ease(4.06,5.38,hypot(x,Math.max(z,-z*.575)));
  return bank*(1-skirt)-.29*skirt;
}

type Spur=[number,number,number,number,number];
const spurs:Spur[]=[
  [-2.33,-1.16,.52,.314,.72],[-1.94,-.94,.317,.18,.41],[-2.78,-.73,.39,.231,.51],
  [-3.34,-2.34,.92,.73,.41],[-2.85,-2.23,.47,.619,.413],[-2.66,-1.71,.42,.327,.31],
  [-1.69,-3.07,.51,.512,.42],[-1.26,-2.88,.368,.234,.341],[-1.92,-2.673,.49,.259,.408],
  [1.88,-1.438,.589,.368,.379],[2.41,-1.235,.391,.21,.27],[1.649,-1.208,.236,.179,.213],
  [3.014,-1.714,.431,.46,.614],[3.449,-2.11,.416,.716,.37],[2.76,-2.087,.422,.335,.315],
  [1.399,-3.63,.374,.38,.307],[1.838,-3.326,.514,.328,.479],[1.213,-3.399,.311,.163,.317],
  [.528,-4.152,.518,.282,.348],[-2.187,.748,.411,.155,.218],[2.476,.393,.449,.213,.367],
];

const groundShader:MeshStandardMaterial['onBeforeCompile']=shader=>{
  const varying='varying vec3 vSlope;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvSlope=position;');
  shader.fragmentShader=varying+stoneTools+shader.fragmentShader.replace('#include <color_fragment>',`
#include <color_fragment>
vec2 q=vSlope.xz;
float wet=gateGrain(q*3.1);
float peat=gateGrain(q*8.31+.41*wet);
float litter=gateGrain(q*28.8+peat);
float moss=gateGrain(q*vec2(58.7,71.4)+wet+peat);
float sharp=1.-smoothstep(.003,.022,length(fwidth(q)));
float sand=gateGrain(q*173.55+peat+moss);
float nearPath=smoothstep(-3.18,-.47,q.y);
float grit=.204*(wet-.5)+.186*(peat-.5)+(.18+.51*nearPath)*(.32*(litter-.5)+.38*(moss-.5)+sharp*.47*(sand-.5));
float fleck=smoothstep(.493,.921,moss-.18*(peat-.5)+.118*(sand-.5));
vec3 soil=diffuseColor.rgb*(1.+grit)+vec3(.036,.03,.018)*fleck*(.371+.629*nearPath);
float mottled=gateGrain(q*vec2(1.63,2.98)+wet*.253);
float inset=length((q-vec2(.064,.54))*vec2(1.16,1.61));
float openLight=1.-smoothstep(.126,1.15,inset);
float leafShade=smoothstep(.226,.851,mottled+.35*(peat-.5)+.105*(litter-.5)-.651*openLight);
diffuseColor.rgb=soil*mix(vec3(1.041,1.01,.948),vec3(.638,.719,.796),leafShade);
`);
};

export function slopeGround(compact:boolean){
  const nx=compact?32:48,nz=compact?34:54,positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const turf=new Color('#7d8b5e'),track=new Color('#a28c66'),fern=new Color('#5a7051'),c=new Color();
  for(let j=0;j<=nz;j++){
    const z=4.6-j*13.6/nz;
    for(let i=0;i<=nx;i++){
      const x=(i/nx-.5)*10.8,y=hill(x,z);
      const p=positions.length/3;
      positions.push(x,y,z);
      const vein=.61*sin(2.6*x+1.52*z)+.265*cos(9.07*x+4*z)+.118*cos(7.58*z+13.42*x);
      const path=abs(x-.55*sin(z*1.14))+.31*vein+.084*abs(z);
      const around=ease(.327,1.497,path);
      let light=1;
      for(const [u,v,w,,d] of spurs){
        if(abs(x-u)>w+.72||abs(z-v)>d+.72)continue;
        const shade=ease(1.61,.53,hypot((x-u)/w,(z-v)/d));
        light=Math.min(light,1-.52*shade);
      }
      c.copy(track).lerp(turf,around).lerp(fern,ease(.21,1.73,y+.42*around+.38*vein));
      c.multiplyScalar((.938+.109*vein)*light).toArray(colors,colors.length);
      if(i&&j)indices.push(p-nx-2,p-nx-1,p-1,p-1,p-nx-1,p);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const m=new MeshStandardMaterial({vertexColors:true,roughness:.967});
  m.onBeforeCompile=groundShader;
  const ground=new Mesh(geometry,m);
  ground.receiveShadow=true;ground.name='flower-slope-path';
  return ground;
}

export function slopeBanks(compact:boolean){
  const g=gardenInk(71866),{between:b,rand,blade,petal,stone}=g;
  const up=new Vector3(0,1,0);
  const greens=['#78944d','#9ca55e','#627947','#456343','#708c56'];
  function tuft(x:number,z:number,size:number,rich:boolean){
    const root=new Vector3(x,hill(x,z)-.058*size,z);
    const phase=b(-1,1);
    for(let j=0;j<(rich?10:7);j++){
      const r=size*b(.29,1.07),a=j*2.4+phase;
      const tip=new Vector3(x+r*cos(a),root.y+b(.18,.92)*size,z+r*sin(a));
      const c=greens[Math.floor(rand()*greens.length)];
      if(rich)blade(c,root,tip,size*b(.032,.142),size*b(.08,.279),b(-.98,.81),.28,compact?2:3);
      else petal(c,root,tip,up,size*b(.02,.107),size*b(.07,.231),0,.24);
    }
  }
  for(const [i,[x,z,w,h,d]] of spurs.entries()){
    const c=['#76796a','#65695f','#8a8c7c','#676b67'][i%4];
    stone(c,x,hill(x,z)-h*.24,z,w,h,d,b(-.57,.591),compact?8:11);
    for(const s of [-1,1]){
      const u=x+s*b(.54,.91)*w,v=z+b(.59,1.13)*d;
      tuft(u,v,b(.083,.31),i%2===0);
      stone(i%2?'#817c6c':'#6f7867',u,hill(u,v)-.012,v,w*.237,.063,d*.22,b(-1,2),6);
    }
  }
  for(let i=0;i<(compact?31:64);i++){
    const z=b(-4.85,1.97),x=(i%2?1:-1)*b(z< -2.41?.17:1.58,3.68);
    tuft(x,z,b(.061,.286),false);
  }
  // Small things at the worn edge only. Leave the patch between both
  // pairs of feet free for the fallen flowers which start the first shot.
  for(let i=0;i<(compact?37:58);i++){
    const z=b(-1.3,1.583),x=(i%2?1:-1)*b(1.019,1.93)+.41*sin(1.12*z);
    if(abs(x)<1.1&&z<.44&&z>-.39)continue;
    const r=b(.014,.052);
    if(i%3)tuft(x,z,b(.029,.152),false);
    else stone('#a0967a',x,hill(x,z)-.002,z,r,r*.313,r*.74,b(0,4),5);
  }
  // A small fringe beside the opening shot, and windrows caught at the
  // base of each bank. Keep them sparser than the flowers at Baoyu's feet.
  for(const [x,z,h] of [[-.697,.964,.096],[-.81,.746,.064],[.763,.925,.086],
    [.784,1.047,.044],[-.917,-1.955,.163],[.912,-2.58,.133]]){
    tuft(x,z,h,false);
  }
  const dyes=['#e8aca1','#d3a078','#b98464','#e1c4a6'];
  for(const [x,z] of [[-.827,-1.926],[.988,-2.32],[-.41,-1.19],[1.13,-1.421]]){
    for(let i=0;i<(compact?8:13);i++){
      const a=x+b(-.286,.316),c=z+b(-.329,.449),r=b(.034,.065),t=b(0,6.28);
      const u=a+r*cos(t),w=c+r*sin(t);
      petal(dyes[i%4],new Vector3(a,hill(a,c)+.018,c),new Vector3(u,hill(u,w)+.022,w),up,r*.42,r*.074);
    }
  }
  return g.bake();
}
