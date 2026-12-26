import {clamp,paint,smooth,vec,wash,type Surface} from './surface.ts';
import type {Site} from './terrain.ts';

const sq=(n:number)=>n*n;
const min=(a:number,b:number,k:number)=>{
  const f=Math.max(0,k-Math.abs(a-b));
  return Math.min(a,b)-f*f/(4*k);
};
// A water-worn porous outcrop modelled by one closed surface. Subtracting
// channels from the breast of the rock allows light to pass right through.
function reef(x:number,y:number,z:number){
  const u=x+.127*Math.sin(3.52*y+z)+.055*Math.sin(9*y+3*z);
  const v=z+.128*Math.sin(x*2.4-y*3.8);
  const p=y+.097*Math.sin(5.3*x+3.87*z)+.058*Math.sin(8.2*x-4*z);
  const base=sq((u+.1)/1.09)+sq((y-.43)/.84)+sq(v/.71)-1;
  const right=sq((u-.35-.086*y)/.52)+sq((p-1.05)/1.38)+sq((v+.17)/.45)-1;
  const left=sq((u+.55+.09*y)/.46)+sq((p-1.22)/.85)+sq(v/.51)-1;
  const cross=sq((u+.13)/.87)+sq((p-1.6+.25*u)/.29)+sq((v+.04)/.41)-1;
  const upper=sq((u-.29)/.53)+sq((p-2.33+.22*u)/.23)+sq((v+.08)/.37)-1;
  let volume=min(min(base,right,.32),min(left,min(cross,upper,.37),.29),.29);
  // Fluted edge and a tilted eye in the same casting.
  const hole=sq((u+.045+.29*z)/.244)+sq((p-1.26+.16*z)/.264)-1;
  const eye=sq((u-.512-.09*z)/.117)+sq((p-2.02)/.15)-1;
  const niche=sq((u+.57)/.24)+sq((p-.62)/.26)+sq((v-.46)/.31)-1;
  volume=-min(-volume,Math.min(hole,eye,niche),.24);
  return volume+.093*Math.sin(13*x+6*y+9*z)+.08*Math.sin(18*x-14*y+15*z)+.074*Math.cos(16*y-13*x-19*z);
}

export function limestone(dst:Surface,site:Site,full:boolean){
  const {rockX,rockZ,sign}=site;
  // Surface nets: one vertex per cell crossed by the isosurface. Shared
  // edges and indexed quads keep both overhangs and narrow apertures cheap.
  const n=full?33:25,m=full?24:18;
  const axis=[1,n,n*n];
  const samples=new Float32Array(n*n*m);
  const map=new Int32Array(samples.length);map.fill(-1);
  const dx=3.12/(n-1),dy=3.32/(n-1),dz=2.54/(m-1);
  const cell=(i:number,j:number,k:number)=>i+j*n+k*n*n;
  for(let k=0;k<m;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    samples[cell(i,j,k)]=reef(i*dx-1.56,j*dy-.53,k*dz-1.27);
  }
  for(let k=0;k<m-1;k++)for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
    const a=cell(i,j,k);
    let count=0,sx=0,sy=0,sz=0;
    for(let c=0;c<8;c++){
      const x=c&1,y=c>>1&1,z=c>>2&1,id=a+cell(x,y,z);
      for(let d=0;d<3;d++){
        if(c&(1<<d))continue;
        const v=samples[id],u=samples[id+axis[d]];
        if((v<0)===(u<0))continue;
        const f=v/(v-u);
        sx+=x+(d===0?f:0);sy+=y+(d===1?f:0);sz+=z+(d===2?f:0);count++;
      }
    }
    if(count===0)continue;
    const x=(i+sx/count)*dx-1.56,y=(j+sy/count)*dy-.53,z=(k+sz/count)*dz-1.27;
    const high=clamp((reef(x,y+.04,z)-reef(x,y-.04,z))*2.4);
    const veins=.42+.22*Math.cos(14*y+16*x)+.17*Math.sin(29*z-11*y)+.145*Math.sin(y*56-x*17);
    const moss=smooth(.28,.91,high*.89+veins*.5+.19*(1-y));
    const tone=wash(0x556b67,0x939485,veins).lerp(paint(0x778343),moss);
    tone.multiplyScalar((.8+high*.29)*(.73+.29*smooth(0,.99,y))*(.53+.47*smooth(-.25,.29,z)));
    const position=vec(rockX+sign*(x+.33*y),y+.11,rockZ+z-.22*y);
    map[a]=dst.attr(position,tone,(x+.36*z)*.92,(y+.64*z)*.86);
    for(let d=0;d<3;d++){
      if((samples[a]<0)===(samples[a+axis[d]]<0))continue;
      const u=axis[(d+1)%3],v=axis[(d+2)%3];
      const q=map[a],r=map[a-u],s=map[a-u-v],t=map[a-v];
      if(i===0||j===0||k===0||Math.min(q,r,s,t)<0)continue;
      if((samples[a]<0)===(sign>0))dst.quad(q,r,s,t);else dst.quad(q,t,s,r);
    }
  }
}
