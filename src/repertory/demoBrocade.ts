import {Color,DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,Mesh,
  type BufferGeometry,type MeshStandardMaterial} from 'three';
import {ease} from './staging';

type Surface=Mesh<BufferGeometry,MeshStandardMaterial>;
const width=512,height=192;
const dyes:Record<string,string[]>={
  // Dark and light stem, split leaf, petal edge and centre, silk, pollen.
  daiyu:  ['#294946','#A7B59C','#466866','#A0B4A4','#995F5A','#D9A395','#FBE7CE','#D59F68'],
  qingwen:['#542635','#C48176','#824451','#BC876C','#9B484C','#DD9182','#F2CCB0','#CE9062'],
  baoyu:  ['#651D2B','#BF7355','#752634','#B7563E','#852938','#C4574A','#DF9061','#D38C54'],
  baochai:['#81553A','#E1A866','#62725B','#99A271','#A25B43','#D18A58','#FFF3D7','#D09245'],
  wangxifeng:['#724026','#C28546','#98594D','#DA9365','#A43F34','#EB855B','#FFE3A0','#E8B553'],
};

// A single small transparent embroidery, painted in pattern millimetres.
// RGB is linear and already weighted by coverage. Mip levels thus retain
// the colour of a single pale silk stitch even against a dark ground.
function plum(id:string){
  const pixels=new Uint8Array(width*height*4);
  const [bark,silk,leaf,vein,rim,pink,ivory,gold]=dyes[id].map(hex=>new Color(hex));
  function dab(x:number,y:number,a:number,b:number,angle:number,dye:Color,opacity=1){
    const c=Math.cos(angle),s=Math.sin(angle),size=width/384;
    const u=width*.5+size*x,v=height*.5+size*y;
    const w=Math.ceil(size*(Math.abs(c*a)+Math.abs(s*b))+.7);
    const h=Math.ceil(size*(Math.abs(s*a)+Math.abs(c*b))+.7);
    for(let j=Math.max(0,Math.floor(v-h));j<Math.min(height,v+h);j++){
      for(let i=Math.max(0,Math.floor(u-w));i<Math.min(width,u+w);i++){
        const dx=i+.5-u,dy=j+.5-v;
        const p=(c*dx+s*dy)/(a*size),q=(c*dy-s*dx)/(b*size);
        const d=p*p+q*q;
        const alpha=opacity*Math.min(1,.5+.57*size*Math.min(a,b)*(1-d));
        if(alpha<=0)continue;
        const shade=1+.095*p+.055*Math.cos(5*(dy*c-dx*s));
        const k=(j*width+i)*4;
        pixels[k]=Math.min(255,pixels[k]*(1-alpha)+255*alpha*dye.r*shade);
        pixels[k+1]=Math.min(255,pixels[k+1]*(1-alpha)+255*alpha*dye.g*shade);
        pixels[k+2]=Math.min(255,pixels[k+2]*(1-alpha)+255*alpha*dye.b*shade);
        pixels[k+3]=Math.round(pixels[k+3]*(1-alpha)+255*alpha);
      }
    }
  }
  function twig(weight:number,...path:number[]){
    for(let i=2;i<path.length;i+=2){
      const x=path[i-2],y=path[i-1],dx=path[i]-x,dy=path[i+1]-y;
      const angle=Math.atan2(dy,dx),span=Math.hypot(dx,dy);
      const r=weight*(1-.54*i/path.length);
      for(let j=0;j<=span;j+=1.5){
        const u=x+dx*j/span,v=y+dy*j/span;
        const size=r*(i===2?.38+.62*ease(j,0,8):1);
        dab(u,v,1.74,size,angle,bark);
        dab(u,v+size*.49,1.13,size*.33,angle,silk,.69);
      }
    }
  }
  function blade(x:number,y:number,length:number,angle:number){
    const u=Math.cos(angle),v=Math.sin(angle),b=length*.157;
    for(const sign of [-1,1]){
      const t=b*.45*sign;
      dab(x-t*v,y+t*u,length*.5,b*.76,angle-.13*sign,sign>0?vein:leaf);
    }
    dab(x,y,length*.52,.39,angle,bark,.9);
  }
  function bloom(x:number,y:number,r:number,angle:number){
    dab(x,y-.8,r*.64,r*.59,angle,rim);
    const petals=id==='qingwen'?7:5;
    for(let i=0;i<petals;i++){
      const t=angle+i*2*Math.PI/petals,u=Math.cos(t),v=Math.sin(t);
      const a=r*(.56+.05*Math.sin(i*8+angle)),b=r*(.43+.045*Math.cos(i*3+angle));
      const px=x+.54*r*u,py=y+.54*r*v;
      dab(px,py,a+.68,b+.62,t,rim);
      dab(px,py,a,b,t,pink);
      dab(px+u*.16*r,py+v*.16*r,a*.71,b*.87,t,ivory,.86);
      for(const d of [-.44,0,.44]){
        dab(px-b*v*d,py+b*u*d,a*.67,.32,t+.34*d,rim,.51);
      }
    }
    dab(x,y,r*.22,r*.19,0,rim);
    for(let j=0;j<8;j++){
      const t=.7854*j+angle,u=Math.cos(t)*r,v=Math.sin(t)*r;
      dab(x+.24*u,y+.24*v,r*.18,.38,t,gold);
      dab(x+.42*u,y+.42*v,.89,.81,t,ivory);
    }
    dab(x,y,r*.12,r*.12,0,gold);
  }
  function butterfly(){
    // Two different pairs of wing lobes in vermilion and faded ochre.
    for(const side of [-1,1]){
      const a=side*.89;
      dab(12,side*13,15,8,a,bark);
      dab(12,side*13,14.2,7.25,a,pink);
      dab(-3,side*11,11,7,-a,leaf);
      dab(-3,side*11,10,6,-a,gold,.72);
      for(const tilt of [.61,.83,1.07]){
        dab(10,side*11,12,.58,side*tilt,ivory);
      }
      dab(19,side*19,3.5,2.8,a,rim);
      dab(19,side*19,2.3,1.9,a,ivory);
      dab(-7,side*14,2,2,0,rim);
      twig(.75,8,0,15,side*2,19,side*5);
    }
    dab(0,0,11,2.5,0,bark);
    dab(2,0,9,.91,0,silk);
  }
  function wings(){
    // Fan the paired wings up from the central pearl on the ivory collar.
    for(const side of [-1,1]){
      const a=side*.73;
      dab(12*side,7,14,7.2,a,bark);
      dab(12*side,7.4,13,6.1,a,pink);
      dab(10*side,-6,9,6.5,-a,leaf);
      dab(10*side,-6,8.3,5.8,-a,vein);
      for(const angle of [.46,.72,.98])dab(11*side,7,10,.48,angle*side,ivory);
      dab(17*side,12,2.6,2.1,a,rim);
      dab(17*side,12,1.8,1.5,a,ivory);
      dab(11*side,-7,2.3,1.6,-a,ivory);
      twig(.84,0,6,3*side,12,7*side,14);
    }
    dab(0,1,1.91,9,0,bark);
    dab(0,1,.83,8,0,gold);
  }
  function chrysanthemum(){
    // A dense double row on Fengjie's dark, eight-lobed shoulder cape.
    for(const radius of [15,9]){
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8+(radius===9?.19:0);
        const u=Math.cos(a),v=Math.sin(a);
        const x=radius*u,y=radius*v;
        dab(x,y,8,2.8,a,rim);
        dab(x,y,7.4,2.3,a,radius===9?pink:gold);
        dab(x+u,y+v,5.7,.72,a-.14,ivory);
      }
    }
    dab(0,0,4.8,4.8,0,gold);
  }
  twig(2.13,-150,-26,-129,-18,-114,-11,-84,-14,-73,-11,-47,4,-28,7,-9,0,8,-1,22,11,39,13,55,26,70,30);
  twig(1.48,-113,-11,-127,-4,-131,7,-142,13);
  twig(1.34,-74,-11,-78,6,-91,14,-92,24);
  twig(1.26,-43,4,-31,-11,-16,-16,-12,-30);
  twig(1.2,18,8,24,23,34,34,34,44);
  twig(1.32,33,13,52,3,74,4);
  twig(1.92,152,-26,140,-13,127,1,103,4,91,14);
  twig(1.05,140,-14,123,-17,113,-14);
  for(const [x,y,l,a] of [[-109,-5,15,.74],[-101,-18,13,2.97],[-83,4,15,-.13],[-67,-2,18,1.25],
    [-48,12,19,1.87],[-43,-7,17,.58],[-22,-21,11,1.12],[-22,9,17,2.13],[17,17,14,2.35],
    [26,33,12,1.84],[46,8,15,-.63],[61,18,15,-.2],[103,11,13,1.91],[121,-9,14,-1.83],
    [141,-4,15,1.38],[110,-17,10,-2.06]])blade(x,y,l,a);
  for(const [x,y] of [[-142,13],[-93,24],[-12,-30],[34,44],[70,30],[74,4],[91,14],[109,-14]]){
    dab(x,y,3.3,2.35,1,rim);
    dab(x+1,y+.6,2.35,1.82,.93,pink);
    dab(x+1.1,y+1.5,1.16,.74,.83,ivory);
  }
  bloom(-129,0,14.6,.9);bloom(-58,-8,7.7,1.7);bloom(-30,8,9.6,.46);
  if(id==='baoyu')butterfly();
  else if(id==='baochai')wings();
  else if(id==='wangxifeng')chrysanthemum();
  else bloom(0,0,id==='daiyu'?16.2:18.5,.26);
  bloom(42,19,8.5,-.47);bloom(129,0,14.1,-.31);
  // A separate line of running stitch in the upper margin. Its thread
  // darkens the cream bindings slightly, with a catch of light at entry.
  for(let i=0;i<144;i++){
    const x=384*((i+.5)/144-.5);
    dab(x,62,.91,2.4,.25,bark,.71);
    dab(x+.64,62,.47,1.75,.25,ivory,.74);
  }
  return pixels;
}

// Reuse CPU paint between performances. Only the view owns its WebGL
// texture, shared by both sleeves and the jacket and retired with them.
const samples=new Map<string,Uint8Array>();
function silkMap(id:string){
  let pixels=samples.get(id);
  if(!pixels){pixels=plum(id);samples.set(id,pixels)}
  const map=new DataTexture(pixels,width,height);
  map.generateMipmaps=true;
  map.minFilter=LinearMipmapLinearFilter;
  map.magFilter=LinearFilter;
  map.needsUpdate=true;
  return map;
}

// Blender joins the robe, lapels, binding and old outline stitches into
// one primitive. Find the connected cloth panels without relying on vertex
// order. Yoke pearls live in a separate enamel or gold mesh. These are
// their centres in millimetres in the corresponding silk panel's frame.
// The two resolutions have the same landmarks but different topology.
const yokes:Record<string,readonly number[]>={
  // centre and sides, front then back, side X and Z, number of stitches
  daiyu:      [1225,1243,1248,1255,129,40,24],
  baochai:    [1305,1313,1306,1315,128,38,24],
  wangxifeng: [1279,1298,1294,1314,108,56,32],
};

function cutPanel(mesh:Surface,id:string,web:boolean){
  const geo=mesh.geometry,index=geo.index;
  if(!index||!geo.attributes.color)return false;
  const p=geo.attributes.position;
  const labels=Int32Array.from({length:p.count},(_,i)=>i);
  const root=(i:number)=>{
    while(labels[i]!==i){labels[i]=labels[labels[i]];i=labels[i]}
    return i;
  };
  for(let i=0;i<index.count;i+=3){
    const a=root(index.getX(i));
    labels[root(index.getX(i+1))]=a;
    labels[root(index.getX(i+2))]=a;
  }
  const sizes=new Int32Array(p.count);
  for(let i=0;i<p.count;i++)sizes[labels[i]=root(i)]++;
  // Verify a known panel and seam count before replacing any stitches.
  const yoke=yokes[id];
  const dense=yoke?1568:720;
  const panel=web&&!sizes.includes(dense)?(yoke?648:432):dense;
  const [trim,copies]=yoke?[36,yoke[6]]:id==='qingwen'?[30,9]:[46,81];
  if(!sizes.includes(panel)||sizes.filter(n=>n===trim).length!==copies)return false;
  // Under the cloud collars, the plain lining intersects
  // the printed front in triangular patches. Recess just its upper front.
  // Both streamed cuts have the same 200-vertex lining.
  const top=geo.boundingBox?.max.y;
  if(web&&yoke&&top!==undefined&&sizes.filter(n=>n===200).length===1){
    const lining=new Float32BufferAttribute(new Float32Array(p.count*3),3);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const inset=sizes[labels[i]]===200?.58*ease(z,.003,.024)*(1-ease(top-y,.152,.231)):0;
      lining.setXYZ(i,x,y,z*(1-inset));
    }
    geo.setAttribute('position',lining);
  }
  const kept:number[]=[];
  for(let i=0;i<index.count;i+=3){
    if(sizes[labels[index.getX(i)]]!==trim)kept.push(index.getX(i),index.getX(i+1),index.getX(i+2));
  }
  const uv=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    const count=sizes[labels[i]];
    const x=1000*p.getX(i),y=1000*p.getY(i),z=1000*p.getZ(i);
    if(count!==panel){
      const piping=yoke?count===(panel===648?144:224)&&y<yoke[0]+19:[66,98,114,147].includes(count);
      if(piping&&geo.attributes.color.getX(i)>.52){
        const course=yoke?Math.atan2(x*.49,z)/(2*Math.PI):(y-1216+.38*x)/568;
        uv.setXYZ(i,.5+course,.5+62/144,-.45);
      }
      continue;
    }
    const front=z>0;
    if(yoke){
      const [top,back,shoulder,rear,span,depth]=yoke;
      const edge=ease(Math.abs(x),52,span-6);
      const dx=Math.abs(x)-span,dz=Math.abs(z)-depth;
      // At the side seams turn the cutting plane onto the shoulder
      // slope, keeping a round flower from stretching down the sleeve.
      const u=x*(1-edge)+Math.sign(x)*(129+.75*dx-.67*dz)*edge;
      const centre=front?top:back,side=front?shoulder:rear;
      const slope=id==='daiyu'?(front?.00134:.0007):(side-centre)/(span*span);
      const frontRise=y-centre-slope*x*x;
      const rise=frontRise*(1-edge)+edge*(.82*(y-side)-.64*(.67*dx+.75*dz));
      uv.setXYZ(i,.5+u/384,.5+rise*(id==='baochai'?1.27:1.06)/144,.91*ease(Math.abs(z),3,18));
    }else{
      // One diagonal spray beside the lapel. Reverse the direction on
      // the back and leave the crossing, pendant and sash unobstructed.
      const boy=id==='baoyu';
      const dx=x-(boy?82:65),dy=y-(boy?1237:panel===432?1089:1143);
      const lean=boy?.39:.21,zoom=boy?1.24:1.45;
      const u=(dy+lean*dx)*zoom*(front?1:-1),v=(dx-lean*dy)*zoom;
      uv.setXYZ(i,.5+u/384,.5+v/144,(boy?.64:.78)*ease(Math.abs(z),18,57));
    }
  }
  geo.setIndex(kept);
  geo.setAttribute('samplerSprig',uv);
  return true;
}

function sleeve(mesh:Surface,id:string,side:number){
  const band=mesh.geometry.attributes.samplerBand;
  const uv=new Float32BufferAttribute(new Float32Array(band.count*3),3);
  for(let i=0;i<band.count;i++){
    // A bias cut of the same fabric. Keep clear of the embroidered cuff
    // and let the sparse end taper away before the inside wrist seam.
    const d=band.getZ(i)-(side>0?198:221);
    const v=band.getY(i)*(id==='qingwen'?49:76);
    const u=side*(d*1.83+.55*v);
    const strength=ease(side*band.getX(i),.09,.53)*ease(band.getZ(i),134,162)*(1-ease(d,74,103));
    uv.setXYZ(i,.5+u/384,.5+(1.39*v-.41*d)/144,(id==='daiyu'?.76:.62)*strength);
  }
  mesh.geometry.setAttribute('samplerSprig',uv);
}

const embroidery=(web:boolean)=>`
  {
    vec2 span=fwidth(vSprig.xy)*vec2(512.,192.);
    float nearThread=1.-smoothstep(${web?'7.,17.':'4.5,11.'},max(span.x,span.y));
    vec4 thread=texture2D(samplerPlum,vSprig.xy);
    float border=step(0.,vSprig.z)*smoothstep(.836,.89,vSprig.y);
    float ink=nearThread*abs(vSprig.z)*(1.-border);
    ${web?`
    // Preserve the pale stitch where several threads fall on one pixel.
    // Both the filtered colour and its coverage are premultiplied.
    ink*=1.+.42*(1.-thread.a)*smoothstep(2.,6.8,max(span.x,span.y));
    float relief=clamp(.86*dFdy(thread.a)-.62*dFdx(thread.a),-.29,.29);
    thread.rgb*=1.+relief*(1.-smoothstep(1.6,4.5,max(span.x,span.y)));
    `:''}
    diffuseColor.rgb=diffuseColor.rgb*(1.-ink*thread.a)+ink*thread.rgb;
    roughnessFactor=mix(roughnessFactor,.46,.65*ink*thread.a);
  }
`;

function stitch(material:MeshStandardMaterial,map:DataTexture,web:boolean){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.samplerPlum={value:map};
    const varying='varying vec3 vSprig;\n';
    shader.vertexShader=varying+'attribute vec3 samplerSprig;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSprig=samplerSprig;');
    shader.fragmentShader=varying+'uniform sampler2D samplerPlum;\n'+shader.fragmentShader
      .replace('#include <lights_physical_fragment>',embroidery(web)+'\n#include <lights_physical_fragment>');
  };
  material.customProgramCacheKey=()=>key+(web?'|plum-thread-v2':'|plum-thread-v1');
}

export function fitBrocade(id:string,coat:Surface,sleeves:Surface[],web=false){
  if(!web&&(id==='baochai'||id==='wangxifeng'))return;
  if(!Object.hasOwn(dyes,id)||!cutPanel(coat,id,web))return;
  const map=silkMap(id);
  if(web)map.anisotropy=2;
  for(const child of coat.children){
    if(child instanceof Mesh&&child.material===coat.material){
      const count=child.geometry.attributes.position.count;
      child.geometry.setAttribute('samplerSprig',new Float32BufferAttribute(new Float32Array(count*3),3));
    }
  }
  for(const panel of sleeves)sleeve(panel,id,panel.name.includes('_left_')?-1:1);
  for(const material of new Set([coat,...sleeves].map(panel=>panel.material)))stitch(material,map,web);
  return ()=>map.dispose();
}
