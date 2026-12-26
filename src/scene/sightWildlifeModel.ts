import * as T from 'three';
import {jadeButterfly} from '../repertory/JadeButterfly';
import {whiteCrane} from '../repertory/WhiteCrane';
import {waterLevel} from './waterGeometry';

// These loops are navigational tableaux in garden metres. Neither one
// advances an episode, poses a person, or owns the garden's reflection map.
const tau=2*Math.PI;
const phase=(s:number,period:number)=>s/period-Math.floor(s/period);
const {cos,sin}=Math;
type XYZ=[number,number,number];

// The planar lake reuses a frame when the visitor stands still. Keep moving
// subjects out of that below-surface camera, including when a visit ends
// between refreshes. The crane supplies its own live, broken reflection.
function skipLakeCamera(m:T.Material){
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
      if(cameraPosition.y<${waterLevel})gl_Position=vec4(2.,2.,2.,1.);`);
    // Moonlight catches white feathers but preserves the ink neck band.
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb;');
  };
}

// Paint the actual wing contour on a small sRGB tile. A wing and its
// mirrored mate share both the tile and the animated position buffer.
function enamel(data:Uint8Array,n:number,shape:T.Shape,warm:boolean){
  const scale=n/.18;
  const edge=warm?[34,105,77]:[28,94,101];
  const ink=[22,63,61],highlight=[248,247,205],gold=[230,176,78];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=(i+j*.48)/n,l=Math.max(0,1-2.7*(u-.67)**2);
    const p=(i+j*n)*4;
    data[p]=66+172*l+(warm?12:0);data[p+1]=183+72*l;
    data[p+2]=(warm?142:171)+53*l;data[p+3]=255;
  }
  function dot(x:number,y:number,r:number,colour:number[]){
    x=x*scale;y=y*scale+n/2;r=r*scale+.5;
    for(let j=Math.max(0,Math.floor(y-r));j<Math.min(y+r,n);j++){
      for(let i=Math.max(0,Math.floor(x-r));i<Math.min(x+r,n);i++){
        const a=Math.min(1,r-Math.sqrt((i+.5-x)**2+(j+.5-y)**2));
        if(a<=0)continue;
        const p=(i+j*n)*4;
        for(let k=0;k<3;k++)data[p+k]+=(colour[k]-data[p+k])*a;
      }
    }
  }
  function line(x:number,y:number,u:number,v:number,r:number,colour:number[]){
    const steps=Math.max(1,Math.ceil(scale*Math.hypot(u-x,v-y)));
    for(let i=0;i<steps;i++)dot(x+(u-x)*i/steps,y+(v-y)*i/steps,r,colour);
  }
  for(const [x,y] of [[.134,.084],[.146,.067],[.144,.038],[.128,.021],[.111,.008],[.084,0],
    [.098,-.024],[.091,-.04],[.073,-.053],[.055,-.059],[.039,-.06],[.025,-.078]]){
    const u=x*.57,v=y*.26+.006,vein=[63,142,126];
    line(.004,.009,u,v,.001,vein);
    line(u,v,x,y,.00086,vein);
  }
  const contour=shape.getPoints(9);
  function rim(r:number,colour:number[]){
    for(let i=1;i<contour.length;i++){
      const a=contour[i-1],b=contour[i];
      line(a.x,a.y,b.x,b.y,r,colour);
    }
  }
  rim(.0147,edge);rim(.0051,[166,225,185]);rim(.0025,ink);
  for(const [x,y] of [[.148,.056],[.135,.035],[.118,.019],[.101,.01],[.092,-.027],[.079,-.043],[.044,-.052],[.028,-.052]]){
    dot(x,y,.004,highlight);
  }
  for(const [x,y,r] of [[.124,.058,.0138],[.061,-.042,.0118]]){
    dot(x,y,r,ink);dot(x,y,r*.78,gold);dot(x,y,r*.5,edge);dot(x-.002,y+.002,r*.225,highlight);
  }
}

// Two different excursions, with a slow turn beside the fixed leaf of
// the paper window. The second butterfly leads on the way back to the bridge.
const flights:XYZ[][]=[
  [[-32.84,2.17,58.55],[-32.53,2.22,58.57],[-32.85,1.91,59.08],[-32.34,2.24,59.51],
   [-32.42,2.37,59.72],[-32.51,2.33,59.71],[-32.16,2.13,59.4],[-31.78,1.79,58.56],
   [-32.08,2.06,58.27],[-32.78,2.21,58.36],[-33.26,2.04,58.43],[-33.49,1.98,58.48],
   [-33.34,2.23,58.62],[-32.86,1.82,58.91],[-32.06,2.12,59.06],[-32.34,2.19,58.77]],
  [[-32.71,1.94,58.98],[-33.04,1.77,58.91],[-32.21,1.7,58.84],[-32.78,1.88,58.69],
   [-32.21,2.21,58.73],[-32.14,2.31,58.95],[-31.69,1.77,59.16],[-32.17,2.01,59.65],
   [-32.5,2.13,59.67],[-33.04,1.96,59.09],[-33.54,2.27,58.76],[-33.13,2.3,58.48],
   [-32.99,2.07,58.42],[-32.14,2.15,58.57],[-31.87,1.8,58.65],[-32.27,1.86,59.29]],
];

function butterfly(index:number,low:boolean){
  const n=low?64:128;
  const pixels=new Uint8Array(n*n*4),tile=new T.DataTexture(pixels,n,n);
  const {root,dispose}=jadeButterfly(index,tile);
  root.name='玉色蝴蝶';root.scale.setScalar(index?.82:.89);
  const wing=root.children.find(m=>m instanceof T.Mesh&&m.geometry instanceof T.ShapeGeometry) as T.Mesh<T.ShapeGeometry,T.MeshBasicMaterial>;
  const {shapes}=wing.geometry.parameters;
  enamel(pixels,n,Array.isArray(shapes)?shapes[0]:shapes,index===1);
  tile.colorSpace=T.SRGBColorSpace;tile.generateMipmaps=true;
  tile.minFilter=T.LinearMipmapLinearFilter;tile.magFilter=T.LinearFilter;
  tile.needsUpdate=true;
  for(const o of root.children)if(o instanceof T.Mesh)skipLakeCamera(o.material);
  const pos=wing.geometry.getAttribute('position'),rest=pos.clone();
  const path=new T.CatmullRomCurve3(flights[index].map(p=>new T.Vector3(...p)),true,'catmullrom',.47);
  const velocity=new T.Vector3(),before=new T.Vector3();
  function pose(t:number,night:boolean){
    const a=t*tau,b=index?-.6:.35;
    path.getPoint(t,root.position);
    path.getPoint(phase(t+.015,1),velocity);
    path.getPoint(phase(t-.015,1),before);
    velocity.sub(before).multiplyScalar(1/(.03*12));
    const across=velocity.z*.947-velocity.x*.319,along=velocity.x*.947+velocity.z*.319;
    root.position.y+=.024*sin(9*a+b)+.013*sin(15*a+b);
    root.rotation.set(-.37-.54*Math.tanh(along)+.11*cos(4*a+b),-1.895+.32*sin(3*a+b),
      -.95*Math.atan2(across,.43+.15*velocity.y)+.16*sin(5*a+b),'YXZ');
    // The long forewing catches air first. At the paper the amplitude
    // diminishes while both insects continue to scull, slightly out of phase.
    const stroke=a*(index?59:54)+.82*sin(6*a)+.46*sin(3*a)+b;
    const beat=.26+(.39+.56*Math.min(1,velocity.length()))*sin(stroke);
    const lag=.224*cos(stroke);
    for(let i=0;i<pos.count;i++){
      const x=rest.getX(i),y=rest.getY(i),angle=beat+lag*(y*9-x*2);
      pos.setXYZ(i,x*cos(angle),y,-x*sin(angle));
    }
    pos.needsUpdate=true;
    wing.material.color.setScalar((night?.55:1)*(.89+.11*cos(2*beat)));
  }
  return {root,pose,dispose};
}

function pair(low:boolean){
  const root=new T.Group(),insects=[butterfly(0,low),butterfly(1,low)];
  for(const insect of insects)root.add(insect.root);
  const period=12;
  return {root,period,pose(seconds:number,night=false){
    for(const insect of insects)insect.pose(phase(seconds,period),night);
  },dispose(){for(const insect of insects)insect.dispose()}};
}

// A handful of strips follow the actual bones. Project the reflected
// silhouette onto the water plane from the current eye so the near bank
// still occludes it. One draw, with no additional render target or timer.
function reflection(body:T.Group,neck:T.Object3D,limbs:{arm:T.Object3D;wrist:T.Object3D;leg:T.Object3D;s:number}[]){
  const vertices:{bone:T.Object3D;point:T.Vector3}[]=[],light:number[]=[],faces:number[]=[];
  function strip(bone:T.Object3D,rows:[XYZ,XYZ,number][]){
    for(const [row,[a,b,ink]] of rows.entries()){
      const i=vertices.length;
      vertices.push({bone,point:new T.Vector3(...a)},{bone,point:new T.Vector3(...b)});
      light.push(ink,ink);
      if(row)faces.push(i-2,i-1,i,i-1,i+1,i);
    }
  }
  strip(body,[
    [[-.42,.047,0],[-.42,.013,0],.55],[[-.17,.101,0],[-.17,-.096,0],.83],
    [[.06,.13,0],[.06,-.11,0],1],[[.23,.066,0],[.23,-.062,0],.98],[[.31,.014,0],[.31,-.011,0],.7],
  ]);
  strip(neck,[
    [[0,.053,0],[0,-.023,0],.21],[[.21,.117,0],[.21,.044,0],.04],[[.4,.135,0],[.4,.066,0],.09],
    [[.46,.156,0],[.46,.056,0],.37],[[.51,.119,0],[.51,.078,0],.35],[[.69,.104,0],[.69,.101,0],.24],
  ]);
  for(const {s,arm,wrist,leg} of limbs){
    strip(leg,[[[-.016,0,0],[.016,0,0],.05],[[-.052,-.49,0],[-.038,-.49,0],.025]]);
    strip(arm,[
      [[-.3,0,.043*s],[.15,0,.043*s],.6],[[-.32,.005,.24*s],[.156,.014,.24*s],.82],
      [[-.248,.011,.44*s],[.15,.014,.44*s],.76],
    ]);
    strip(wrist,[
      [[-.261,0,0],[.127,.012,0],.82],[[-.28,.013,.31*s],[.16,.011,.31*s],.98],
      [[-.24,.008,.46*s],[.14,.019,.46*s],1],[[-.105,.01,.688*s],[.058,.02,.688*s],.91],
      [[-.027,.017,.762*s],[.023,.017,.729*s],.84],
    ]);
  }
  const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(vertices.length*3),3);
  g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  g.setAttribute('ink',new T.Float32BufferAttribute(light,1));g.setIndex(faces);
  const paper=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    uniforms:{phase:{value:0},night:{value:0},level:{value:waterLevel}},
    vertexShader:`
      attribute float ink;
      uniform float phase,level;
      varying vec2 pond;
      varying float value;
      void main(){
        vec3 image=position;
        image.y=2.*level-image.y;
        float t=(cameraPosition.y-level)/max(.001,cameraPosition.y-image.y);
        pond=mix(cameraPosition.xz,image.xz,t);
        pond.x+=.024*sin(pond.y*32.+phase)+.008*sin(pond.x*27.-phase);
        value=ink;
        gl_Position=projectionMatrix*viewMatrix*vec4(pond.x,level+.006,pond.y,1.);
        if(cameraPosition.y<level)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      uniform float phase,night;
      varying vec2 pond;
      varying float value;
      void main(){
        float crest=pond.y*42.+1.3*sin(pond.x*9.+pond.y*7.)+.7*sin(pond.x*26.+pond.y*13.+phase);
        float waves=.6+.28*sin(crest-phase)+.12*cos(pond.y*71.+pond.x*6.+phase);
        float shore=smoothstep(-96.,-95.66,pond.y);
        vec3 tint=mix(vec3(.015,.03,.037),mix(vec3(.84,.88,.82),vec3(.37,.48,.56),night),value);
        gl_FragColor=vec4(tint,waves*shore*.48);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(g,paper),p=new T.Vector3();
  mesh.name='水面 · 鹤影';mesh.frustumCulled=false;
  function pose(a:number,night:boolean){
    body.updateMatrixWorld(true);
    for(let i=0;i<vertices.length;i++){
      const {bone,point}=vertices[i];
      p.copy(point).applyMatrix4(bone.matrixWorld);
      pos.setXYZ(i,p.x,p.y,p.z);
    }
    pos.needsUpdate=true;
    paper.uniforms.phase.value=a*7;
    paper.uniforms.night.value=night?1:0;
  }
  return {mesh,pose,dispose(){g.dispose();paper.dispose()}};
}

// The theatrical wings batch ellipsoids into one draw per joint. On small
// screens keep the same feather ends and colour seams, but connect every
// other latitude and longitude. Fall back to the original triangles if a
// future hand model uses a different UV layout.
function lightFeathers(g:T.BufferGeometry){
  const uv=g.getAttribute('uv'),index:number[]=[];
  if(!uv||!g.index)return;
  let base=0;
  while(base<uv.count){
    const w=Math.round(1/(uv.getX(base+1)-uv.getX(base)));
    const h=Math.round(1/(1-uv.getY(base+w+1)));
    const end=base+(w+1)*(h+1);
    if(!(w>=6&&h>=4&&end<=uv.count&&uv.getY(base)===1&&uv.getY(end-1)===0&&
      Math.abs(uv.getX(base)-.5/w)<1e-6))return;
    for(let y=0;y<h;y+=2){
      const row=base+y*(w+1),next=base+Math.min(h,y+2)*(w+1);
      for(let x=0;x<w;x+=2){
        const right=Math.min(w,x+2);
        if(y>0)index.push(row+right,row+x,next+right);
        if(y+2<h)index.push(row+x,next+x,next+right);
      }
    }
    base=end;
  }
  g.setIndex(index);
}

function crane(low:boolean){
  const bird=whiteCrane(),body=bird.root,root=new T.Group();
  body.name='寒塘 · 白鹤';
  const head=body.getObjectByName('crane-neck') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  const neck=head.parent!;
  // From the shore the small red patch of bare skin would disappear
  // behind the white nape. Widen it over the brow without adding a decal.
  const {position,color}=head.geometry.attributes;
  for(let i=0;i<position.count;i++){
    if(color.getX(i)<.3||color.getX(i)<3*color.getY(i))continue;
    position.setXYZ(i,.469+(position.getX(i)-.469)*1.23,.153+(position.getY(i)-.142)*1.22,
      position.getZ(i)*1.37);
    color.setXYZ(i,.97,.041,.019);
  }
  neck.scale.set(1.18,1.26,1.2);
  const arms=body.getObjectsByProperty('name','crane-upper-wing');
  const legs=body.getObjectsByProperty('name','crane-leg');
  const limbs=arms.map((joint,i)=>{
    const arm=joint.parent!,tips=arm.getObjectByName('crane-primaries')!,wrist=tips.parent!;
    if(low)for(const part of [joint,tips])if(part instanceof T.Mesh)lightFeathers(part.geometry);
    return {arm,wrist,leg:legs[i].parent!,s:Math.sign(arm.position.z)};
  });
  const paper=(body.getObjectByName('crane-torso') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material;
  skipLakeCamera(paper);
  const mirror=reflection(body,neck,limbs);
  root.add(body,mirror.mesh);

  // The first pass is broadside. The far leg of the ellipse climbs toward
  // open water. Differentiate the path for a continuous heading and bank.
  body.scale.setScalar(1.12);
  const period=10,side=3.6,depth=3.08,lift=.235;
  const x=cos(.074),z=sin(.074);
  function pose(seconds:number,night=false){
    const a=tau*phase(seconds,period),u=side*sin(a),v=depth*(1-cos(a));
    const du=side*cos(a),dv=depth*sin(a),speed=Math.hypot(du,dv);
    const stroke=16*a+.46*sin(2*a)+1.24;
    const glide=T.MathUtils.smoothstep(cos(2*a-2.82),.47,1);
    const effort=1-.92*glide;
    const pitch=Math.atan2(lift*sin(a),speed)-.022*effort*sin(stroke);
    const bank=Math.atan((tau/period)**2*side*depth/(9.81*speed));
    // From the visitor's eye the reflected bill falls between two real
    // bank stones here. A closer pass would leave only an isolated wing.
    body.position.set(57.5+x*u-z*v,.73+lift*(1-cos(a))-.036*effort*sin(stroke),-89.67+z*u+x*v);
    body.rotation.set(bank,Math.atan2(-z*du-x*dv,x*du-z*dv),pitch,'YZX');
    neck.rotation.z=.078-pitch+.028*effort*sin(stroke+.32);
    const up=.192+.603*effort*cos(stroke);
    const flex=.035+effort*(.2*sin(stroke-.51)-.11*Math.max(0,-sin(stroke)));
    for(const {s,arm,wrist,leg} of limbs){
      arm.rotation.x=-s*up;
      wrist.rotation.x=-s*flex;
      wrist.rotation.y=-s*(.06+.19*Math.abs(flex));
      leg.rotation.z=-1.43+pitch+.027*effort*sin(stroke+.2*s);
    }
    paper.emissive.setHex(night?0x838b9b:0x382e27);
    mirror.pose(a,night);
  }
  return {root,period,pose,dispose(){mirror.dispose();bird.dispose()}};
}

export function sightWildlife(placeId:string,low=false){
  const model=placeId==='dicuiting'?pair(low):placeId==='aojingxiguan'?crane(low):null;
  model?.pose(0);
  return model;
}
