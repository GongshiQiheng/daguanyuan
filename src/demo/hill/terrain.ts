import {clamp,paint,pebble,seeds,smooth,tau,vec,wash,type Side,type Surface} from './surface.ts';

export type Site=ReturnType<typeof hillSite>;
const square=(x:number)=>x*x;
function gaussian(x:number,z:number){return Math.exp(-(x*x+z*z));}

// The novel gives the order of arrival, not a survey. These are matching
// stage wings: a single limestone outcrop occludes the other playing side.
// In each shot the actor patch remains on the original y=0 floor.
export function hillSite(side:Side){
  const sign=side==='front'?1:-1;
  const bend=side==='bend';
  const rockX=sign*(bend?3.12:2.35),rockZ=bend?-2.06:-1.92;
  const treeX=-sign*2.75,treeZ=side==='back'?-2.65:-1.78;
  function path(x:number,z:number){
    const turn=smooth(-1,-6,z);
    const mid=sign*(.39*Math.sin(1.13*z)-turn*1.56)+.22*Math.sin(x*4+z*1.34);
    return 1-smooth(.42,1.92,Math.abs(x-mid));
  }
  function grave(x:number,z:number){
    if(side!=='back')return 0;
    return Math.exp(-1.31*(square((x-1.11+.32*(z+1.77))/.56)+square((z+1.77)/.43)));
  }
  function height(x:number,z:number){
    const edge=smooth(1.9,3.1,Math.abs(x)),rear=smooth(-1.15,-2.44,z);
    if(edge===0&&rear===0)return 0;
    const scale=1-(1-edge)*(1-rear);
    const root=gaussian((x-treeX)/1.6,(z-treeZ)/1.4);
    const ridge=gaussian((x-rockX-.21*(z-rockZ))/1.69,(z-rockZ+.45)/1.4);
    const horizon=smooth(-2.5,-8,z);
    const bump=.11+.085*Math.sin(x*1.8+z)+.073*Math.cos(z*1.2)+.057*Math.sin(2*x+3*z)+.022*Math.sin(7*x+2*z);
    const bank=smooth(3.15,8.45,Math.abs(x))*(1.34+.41*Math.sin(x+.81*z)+.27*Math.cos(1.6*z-.52*x));
    return scale*(bump*(1-.84*path(x,z))+.46*root+1.07*ridge+
      horizon*(.65+.34*Math.sin(x*.78+z*.73)+.23*Math.sin(z))+.37*edge+bank)+.23*grave(x,z)*smooth(-1.15,-1.53,z);
  }
  function at(x:number,z:number,delta=0){return vec(x,height(x,z)+delta,z);}
  return {side,sign,rockX,rockZ,treeX,treeZ,path,height,grave,at};
}

export function earth(land:Surface,site:Site,full:boolean){
  const {treeX,treeZ,rockX,rockZ,path,grave,at}=site;
  const nx=full?124:84,nz=full?100:66;
  // Concentrate vertices underfoot and widen spacing into the mist.
  for(let j=0;j<=nz;j++){
    const r=1-2*j/nz,z=4.6*r+6*r*r*r-2.4;
    let row=0;
    for(let i=0;i<=nx;i++){
      const s=2*i/nx-1,x=6*s+7*s*s*s;
      const speckle=.49+.18*Math.sin(13*x+21*z)+.18*Math.cos(9*z-15*x)+.117*Math.sin(51*x+31*z);
      const sun=.15*Math.sin(2.3*x+z)+.16*Math.sin(x*3.2-z*3.96)+.18*Math.sin(x*5.35+z*6.29)+.55*speckle;
      const deep=gaussian((x-treeX)/1.3,(z-treeZ)/.93)+gaussian((x-rockX)/1.4,(z-rockZ)/1.1);
      const leaf=wash(0x506147,0x849452,.26+sun);
      const trail=wash(0xa7815d,0xd4b987,speckle);
      const c=leaf.lerp(trail,smooth(.1,.99,path(x,z)+.5*(speckle-.5)));
      c.lerp(paint(0x986440),smooth(.17,.64,grave(x,z)));
      c.multiplyScalar((.6+sun*.51)*(1-clamp(deep)*.47));
      const point=at(x,z);
      const id=land.attr(point,c,x*.51,z*.51);
      if(!i)row=id;
    }
    if(j)land.band(row,nx+1);
  }
}

export function bank(land:Surface,site:Site,full:boolean){
  const {at,rockX,rockZ,treeX,treeZ}=site;
  const random=seeds(61293);
  for(let i=0;i<(full?55:28);i++){
    const sign=i%2?1:-1;
    const x=sign*(1.83+random()*3.25);
    const z=-1.75-random()*3.06;
    const r=.06+random()**2*.47;
    const y=r*(.5+random()*.6),tone=wash(0x536159,0x999888,random());
    if(Math.hypot(x-treeX,z-treeZ)<.6+r)continue;
    pebble(land,at(x,z,-.31*r),r,y,r*.69,tone,.19);
  }
  for(const [x,z] of [[rockX,rockZ],[treeX,treeZ]]){
    for(let j=0;j<12;j++){
      const a=tau*j/12;
      const r=random()*.29+.17;
      const px=x+1.07*Math.cos(a),pz=z+1.01*Math.sin(a);
      if(pz+r*1.22> -1.16&&Math.abs(px)-r*1.22<1.92)continue;
      pebble(land,at(px,pz,-r*.31),r,r*.84,r*.82,wash(0x596c63,0x899069,random()),.2);
    }
  }
  for(let k=0;k<(full?210:125);k++){
    const x=random()*6-3,z=random()*4-1.79;
    const r=.007+.034*random()**2;
    pebble(land,at(x,z),r,r*.48,r*.84,wash(0x74624e,0xb29c78,random()),.22,4,2);
  }
}
