import {DataTexture,LinearFilter,Mesh,PlaneGeometry,ShaderMaterial,type Texture} from 'three';
import {line,paint,seeds,smooth,tau,vec,wash,type Surface,type V} from '../hill/surface.ts';
import {walks} from './timber.ts';
import {bankRadius} from './banks.ts';

const water=-.288;
const spread=[
  [3.441,2.61,.43], [4.246,1.81,.544], [3.708,-2.86,.647], [-3.889,1.832,.672],
  [-2.544,3.61,.641], [-3.853,4.359,.461], [-3.572,-.721,.362], [-1.746,4.955,.394],
  [.43,3.594,.307], [1.46,5.791,.551], [2.57,-4.84,.51], [-.012,-4.693,.461],
  [-1.14,-5.533,.328], [2.071,-3.641,.534], [-4.323,-3.548,.554],
];
type Pad={p:V;r:number;turn:number;lift:number;light:number};

function pads(full:boolean){
  const plants:Pad[]=[];
  const random=seeds(22368);
  for(const [x,z,size] of spread){
    for(let k=0;k<14;k++){
      const angle=2.399*k+.53*random(),d=size*Math.sqrt(k/14);
      const p=vec(x+d*Math.cos(angle),water+.008,z+d*Math.sin(angle));
      const r=(.043+.097*random())*(.69+.48*size);
      const lifted=k===0||random()<.079;
      const plant={p,r,turn:random()*tau,lift:lifted?.074+.154*random():0,light:random()};
      if(!full&&k>7)continue;
      if(plants.some(q=>!q.lift&&!plant.lift&&q.p.distanceToSquared(p)<(r+q.r)**2*.874))continue;
      plants.push(plant);
    }
  }
  return plants;
}

function leaf(dst:Surface,pad:Pad,full:boolean){
  const {p,lift,r,turn,light}=pad;
  const n=full?14:9;
  const outer=wash(0x6f8b4b,0xacb966,light);
  const inner=wash(0x325841,0x799044,light);
  const center=p.clone().setY(p.y+lift);
  const origin=dst.attr(center,outer);
  if(lift)line(dst,p.clone().setY(water-.12),center,.0039,0x728242,5);
  let prev=0;
  for(let i=0;i<=n;i++){
    const t=i/n;
    const a=turn+t*(tau-.165);
    const v=vec(Math.sin(a),0,Math.cos(a));
    const h=.107*Math.sin(3*a)+.051*Math.cos(6*a);
    const tip=center.clone().addScaledVector(v,r*(1+.22*h));
    const depth=lift?.31+.348*Math.cos(a-turn)+h:.073+.411*h;
    tip.y+=r*depth;
    const mid=center.clone().lerp(tip,.612);
    mid.y-=r*(lift?.128:.026);
    const k=dst.attr(mid,inner.clone().multiplyScalar(i%2?.89:1.067));
    const edge=dst.attr(tip,outer);
    if(i){
      dst.tri(origin,prev,k);
      dst.quad(prev,prev+1,edge,k);
    }
    if(full&&i%2===0){
      const side=v.clone().cross(vec(0,1,0)).multiplyScalar(.012*r);
      const c=paint(0xb1ba6c);
      const inside=center.clone().lerp(mid,.154);
      const j=dst.attr(inside.clone().add(side).setY(inside.y+.0006),c);
      const m=dst.attr(mid.clone().setY(mid.y+.0007),c);
      dst.tri(origin,j,m);
    }
    prev=k;
  }
}
function reeds(dst:Surface,x:number,z:number,seed:number,full:boolean){
  const random=seeds(seed);
  const size=.304+random()*.474;
  for(let j=0;j<(full?28:14);j++){
    const start=vec(x+.32*(random()-.5),water-.047,z+.31*(random()-.5));
    const a=tau*random(),h=size*(.59+random()*.722),lean=.104+.573*random();
    const axis=vec(Math.sin(a),0,Math.cos(a));
    const across=vec(Math.cos(a),.478,-Math.sin(a));
    const col=wash(0x507041,0x98ae50,random());
    for(let k=0;k<=4;k++){
      const t=k/4;
      const mid=start.clone().addScaledVector(axis,t*t*lean*h);
      mid.y+=t*h*(1.31-(.238+lean*.851)*t);
      const w=(.72+.344*Math.sin(t*Math.PI)-.69*t)*.019;
      const c=col.clone().multiplyScalar(.53+t*.68);
      const row=dst.attr(mid.clone().addScaledVector(across,w),c);
      dst.attr(mid.clone().addScaledVector(across,-w),c);
      if(k)dst.band(row,2);
    }
  }
  for(let j=0;j<3;j++){
    const p=vec(x+random()*.16,water-.036,z+random()*.2);
    const tip=p.clone().add(vec(.18*(random()-.5),size*(.872+.41*random()),.19*(random()-.5)));
    line(dst,p,tip,.004,0x71813a,5,.003);
    line(dst,tip,tip.clone().add(vec(.018,.139,.001)),.011,0xb69b56,6,.003,true);
  }
}

// A compact world-space field stores shallows, walkways and contact shadows.
// Projecting the reflected eye ray through this field costs one surface pass
// and does not need a second render of the actors, rigs or shadow maps.
const extent=22;
function waterField(plants:Pad[]){
  const n=256;
  const bytes=new Uint8Array(n*n*4);
  const segments=walks.flatMap(path=>path.slice(1).map(([x,z],i)=>{
    const [ax,az]=path[i],dx=x-ax,dz=z-az;
    return {ax,az,dx,dz,scale:1/(dx*dx+dz*dz)};
  }));
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=((i+.5)/n-.5)*extent,z=((j+.5)/n-.5)*extent;
    let d2=100;
    for(const {ax,az,dx,dz,scale} of segments){
      const r=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)*scale));
      d2=Math.min(d2,(x-ax-r*dx)**2+(z-az-r*dz)**2);
    }
    const foot=Math.sqrt(d2)-.641;
    const platform=Math.max(Math.abs(x)-3.05,Math.abs(z)-2.8);
    const edge=Math.min(foot,platform);
    const bank=bankRadius(Math.atan2(x,z))-Math.hypot(x,z);
    const offset=(j*n+i)*4;
    bytes[offset]=255*(1-smooth(-.39,1.84,bank));
    bytes[offset+1]=255*(1-smooth(-.151,.178,edge));
    bytes[offset+2]=255*(1-smooth(-.054,.952,edge));
    bytes[offset+3]=255;
  }
  for(const {p,r} of plants){
    const x=(p.x/extent+.5)*n,y=(p.z/extent+.5)*n,pixel=r*n/extent;
    for(let j=Math.floor(y-3);j<=Math.ceil(y+3);j++)for(let i=Math.floor(x-3);i<=Math.ceil(x+3);i++){
      const s=Math.hypot(i+.5-x,j+.5-y);
      const k=(j*n+i)*4+3;
      bytes[k]=Math.min(bytes[k],255*smooth(0,pixel+1.2,s));
    }
  }
  const tex=new DataTexture(bytes,n,n);
  tex.name='dicui-depth-and-reflection';
  tex.minFilter=tex.magFilter=LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export function pond(growth:Surface,seconds:{value:number},grain:Texture,full:boolean){
  const plants=pads(full);
  for(const plant of plants)leaf(growth,plant,full);
  const edge=[[-4.52,2.04],[4.72,3.02],[-3.71,4.94],[-3.19,5.55],[-4.78,-.56],
    [-4.96,-2.484],[3.91,-5.18],[4.93,-1.57],[4.11,6.33],[5.019,.336],[4.137,-4.824]];
  for(const [i,[x,z]] of edge.entries())reeds(growth,x,z,931+i*7214,full);
  const field=waterField(plants);
  const mat=new ShaderMaterial({
    uniforms:{flow:seconds,bottom:{value:field},bedGrain:{value:grain}},
    vertexShader:`
      varying vec3 poolPos;
      void main(){
        poolPos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(poolPos,1.);
      }
    `,
    fragmentShader:`
      varying vec3 poolPos;
      uniform float flow;
      uniform sampler2D bottom,bedGrain;
      vec4 shore(vec2 p){return texture2D(bottom,p/22.+.5);}
      float wake(vec2 p,float t){
        float width=mod(t,3.21)*.271;
        float r=length(p)-width;
        return (1.-smoothstep(.26,.86,width))*smoothstep(.03,.13,width)
          *(exp(-117.*abs(r))+.38*exp(-93.*abs(r+.057)));
      }
      void main(){
        vec2 p=poolPos.xz;
        vec4 bed=shore(p);
        vec3 eye=normalize(poolPos-cameraPosition);
        float a=texture2D(bedGrain,p*vec2(.113,.346)+flow*vec2(.017,.011)).r-.724;
        float b=texture2D(bedGrain,p*vec2(.264,.113)-flow*vec2(.0038,.012)).r-.724;
        float ripple=texture2D(bedGrain,p*vec2(.33,1.042)+flow*.017).r-.714;
        vec3 reflected=reflect(eye,normalize(vec3(.078*a+.023*ripple,1.,.129*b+.048*ripple)));
        vec2 dir=reflected.xz;
        vec2 safeDir=mix(vec2(-1.),vec2(1.),step(vec2(0.),dir))*max(vec2(.0001),abs(dir));
        vec2 reach=(sign(safeDir)*vec2(5.83,8.17)-p)/safeDir;
        float travel=max(0.,min(reach.x,reach.y));
        vec2 hit=p+travel*dir;
        float h=travel*reflected.y-.288;
        float canopy=texture2D(bedGrain,vec2(hit.x+hit.y,h)*vec2(.227,.081)).r;
        float sky=smoothstep(2.32,4.24,h+.54*canopy);
        vec3 cloud=mix(vec3(.106,.194,.104),vec3(.694,.831,.74),sky);
        vec3 bounced=cloud*(.63+.42*canopy);
        if(reach.y<reach.x){
          float span=fract((hit.x+(hit.y>0.?5.357:7.91))/1.949);
          float post=1.-smoothstep(.04,.076,min(span,1.-span));
          float rail=1.-smoothstep(.025,.084,abs(h-.561));
          float roof=1.-smoothstep(.28,.51,abs(h-2.63));
          bounced=mix(bounced,vec3(.211,.07,.034),max(post,rail)*(1.-sky));
          bounced=mix(bounced,vec3(.054,.112,.121),roof);
        }
        vec2 slope=dir/max(.061,reflected.y);
        float underside=shore(p+slope*.194).g;
        float red=shore(p+slope*.92).g;
        bounced=mix(bounced,vec3(.237,.085,.043),red*(1.-red)*2.37);
        bounced=mix(bounced,vec3(.043,.046,.029),underside*.794);
        float shallow=clamp(.441+.211*a+.493*bed.r-.138*bed.b,0.,1.);
        vec3 base=mix(vec3(.037,.144,.141),vec3(.183,.33,.22),shallow);
        float fresnel=.231+.466*pow(max(0.,1.+eye.y),3.);
        vec3 pond=mix(base,bounced,fresnel);
        pond*=1.-.45*bed.b-.156*bed.r;
        float glints=smoothstep(.228,.345,.72*ripple+.49*b+.36*a);
        float shine=exp(-.53*abs(p.x-2.47+1.34*b));
        float wave=wake(p-vec2(3.42,2.46),flow+.38)+wake(p-vec2(-2.156,3.84),flow+1.78)
          +wake(p-vec2(1.652,-3.21),flow+2.57);
        pond+=vec3(1.,.914,.702)*(wave*.188+(.063+.113*glints)*shine+.119*glints);
        pond*=.58+.42*bed.a;
        gl_FragColor=vec4(pond,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const lake=new Mesh(new PlaneGeometry(extent,extent),mat);
  lake.name='dicui-pool';
  lake.rotation.x=-Math.PI/2;lake.position.y=water;
  return {lake,field};
}
