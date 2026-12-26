import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping,SRGBColorSpace} from 'three';
import {clamp,seeds,tau} from './surface.ts';

// Pairs of late-spring leaves, remnant blossoms and dappled sprays. Each
// motif is painted locally at launch, including its vein and serrated tips.
export const tile={leaf:0,tint:1,bloom:2,fern:3,bamboo:4,weed:5,white:6,scarlet:7,willow:8};
type Ink=[number,number,number];

function map(data:Uint8Array,res:number){
  const m=new DataTexture(data,res,res);
  m.colorSpace=SRGBColorSpace;
  m.generateMipmaps=true;
  m.minFilter=LinearMipmapLinearFilter;
  m.magFilter=LinearFilter;
  m.needsUpdate=true;
  return m;
}
export function sprays(){
  const random=seeds(763);
  const span=208,res=span*3;
  const bytes=new Uint8Array(res*res*4);
  let slot=0;
  function dab(x:number,y:number,u:number,v:number,r:number,c:Ink,kind:'stroke'|'leaf'|'petal'|'grass'){
    const h=Math.hypot(u-x,v-y);
    if(h<.0001)return;
    const dx=(u-x)/h,dy=(v-y)/h;
    const x0=Math.max(1,Math.floor((Math.min(x,u)-r)*span)),x1=Math.min(span-1,Math.ceil((Math.max(x,u)+r)*span));
    const y0=Math.max(1,Math.floor((Math.min(y,v)-r)*span)),y1=Math.min(span-1,Math.ceil((Math.max(y,v)+r)*span));
    const ox=slot%3*span,oy=Math.floor(slot/3)*span;
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
      const ax=(i+.5)/span-x,ay=(j+.5)/span-y;
      const t=(ax*dx+ay*dy)/h;
      if(t<0||t>1)continue;
      const cross=(ax*dy-ay*dx)/r;
      const petal=kind==='petal',leaf=kind==='leaf';
      const m=leaf?Math.sin(t*Math.PI):0;
      const s=cross+(leaf?m*.24:0);
      const width=leaf?(1.13-.32*t)*m*(.987+.023*Math.sin(77*t)):
        petal?Math.sqrt(1-(2*t-1)**2)*(.64+.53*t):
        kind==='grass'?1.03-.99*t:1;
      if(Math.abs(s)>width)continue;
      if(petal&&Math.abs(s)<.14&&t>.92+Math.abs(s)*.52)continue;
      const vein=leaf&&(Math.abs(s)<.037||(Math.sin(48*t-7*Math.abs(s))>.958));
      const value=kind==='stroke'?1:(petal?.74+.455*t:.73+.28*t)+(vein?.17:.055*(s>0?1:-1))+.1*random();
      const p=((j+oy)*res+i+ox)*4;
      for(let k=0;k<3;k++)bytes[p+k]=Math.min(255,c[k]*value);
      bytes[p+3]=255;
    }
  }
  function floret(x:number,y:number,h:number,red=false){
    const phase=tau*random();
    const col:Ink=red?[246,75,43]:slot===tile.white?[255,248,212]:[255,162+38*random(),164+38*random()];
    for(let j=0;j<5;j++){
      const a=phase+j*tau/5;
      dab(x,y,x+h*Math.cos(a),y+h*Math.sin(a),h*.412,col,'petal');
    }
    for(let j=0;j<8;j++){
      const a=phase+j*tau/8;
      dab(x,y,x+h*.41*Math.cos(a),y+h*.41*Math.sin(a),.0055,[252,189,68],'stroke');
    }
  }
  for(slot=0;slot<9;slot++){
    if(slot===tile.fern){
      for(let j=0;j<7;j++){
        const bend=.79*(j-3)/3;
        const spread=.48*bend,length=.91-.38*Math.abs(bend);
        let x=.5,y=.033;
        for(let k=1;k<=16;k++){
          const f=k/16;
          const tx=.5+spread*f,ty=.033+length*f*(1.58-.58*f);
          dab(x,y,tx,ty,.0038,[133,140,66],'stroke');
          x=tx;y=ty;
          const r=.09*Math.sin(f*Math.PI)+.014;
          for(const sign of [-1,1])dab(x,y,x+(sign+bend*.66)*r,y+r*(.65-sign*bend),r*.25,[113+29*f,149+24*f,74+13*f],'leaf');
        }
      }
      continue;
    }
    if(slot===tile.weed){
      for(let i=0;i<34;i++){
        const x=.34+.32*random(),drift=random()-.5;
        dab(x,.02,.5+drift*.88,.97-.74*Math.abs(drift)-.22*random(),.008+random()*.007,[143+63*random(),168+24*random(),91],'grass');
      }continue;
    }
    const down=slot===tile.willow,blossom=slot===tile.bloom||slot===tile.scarlet||slot===tile.white;
    for(let j=0;j<5;j++){
      const drift=.171*(j-2);
      const rise=.72+.092*random()-.66*Math.abs(drift);
      const cx=.5+drift,cy=.038+rise,y0=down?.98:.038;
      const sx=down?cx+.04:.5,sy=down?.06:cy;
      dab(sx,y0,cx,sy,.0036,[104,82,47],'stroke');
      const pairs=down?14:5;
      for(let k=0;k<pairs;k++){
        const f=(k+.7)/pairs,x=sx+(cx-sx)*f,y=y0+(sy-y0)*f;
        const spin=(k%2?1:-1);
        const g=random(),spread=down?.041:.071+.092*random();
        const direction=down?-.104:.026+.143*random();
        const leaf:Ink=slot===tile.tint?[116+45*g,147+33*g,75+27*g]:
          slot===tile.willow?[129+48*g,166+39*g,81+19*g]:[84+47*g,132+45*g,81+21*g];
        dab(x,y,x+spin*spread+drift*.092,y+direction,down?.013:slot===tile.bamboo?.021:.037,leaf,'leaf');
        if(blossom&&k>=2&&random()>.61)floret(x,y,.036+random()*.043,slot===tile.scarlet);
      }
      if(blossom)floret(cx,cy,.071+random()*.047,slot===tile.scarlet);
    }
  }
  // Extend pigment one texel behind the cutout edge, so that minification
  // never pulls black into a sunlit leaf.
  for(let j=1;j<res-1;j++)for(let i=1;i<res-1;i++){
    const p=(j*res+i)*4;
    if(bytes[p+3])continue;
    for(const q of [p-4,p+4,p+res*4,p-res*4]){
      if(!bytes[q+3])continue;
      bytes[p]=bytes[q];bytes[p+1]=bytes[q+1];bytes[p+2]=bytes[q+2];break;
    }
  }
  const m=map(bytes,res);m.name='late-spring-botany';
  return m;
}

export function grain(){
  const random=seeds(89273),res=256,bytes=new Uint8Array(res*res*4);
  const data=new Float32Array(res*res);
  for(let n=4;n<=res;n*=2){
    const v=Float32Array.from({length:n*n},()=>random()-.5);
    const amplitude=n<=16?.96:1.47;
    for(let j=0;j<res;j++)for(let i=0;i<res;i++){
      const x=i*n/res,y=j*n/res,k=x|0,l=y|0;
      const a=(k+1)%n,b=(l+1)%n;
      const u=x-k,t=y-l;
      data[j*res+i]+=amplitude*((1-t)*((1-u)*v[l*n+k]+u*v[l*n+a])+t*((1-u)*v[b*n+k]+u*v[b*n+a]));
    }
  }
  for(let p=0;p<data.length;p++){
    const g=clamp(.88+.119*data[p]+.081*random());
    bytes.set([255*g,255*g,255*g,255],4*p);
  }
  const m=map(bytes,res);m.wrapS=m.wrapT=RepeatWrapping;m.name='scholar-rock-grain';
  return m;
}
