import {CatmullRomCurve3} from 'three';
import {tile} from './atlas.ts';
import {clamp,line,paint,pebble,seeds,smooth,stem,tau,vec,wash,type Knot,type Paint,type Surface,type V} from './surface.ts';
import type {Site} from './terrain.ts';

/** A slightly cupped spray. Different planes and a curved profile keep
 * the sprays volumetric at the ends of the director's camera move. */
export function spray(dst:Surface,p:V,size:number,yaw:number,lean:number,id:number,c:Paint,flex=1){
  const a=Math.cos(yaw),b=Math.sin(yaw);
  const top=id===tile.willow;
  const dir=top?-1:1;
  const length=size*(top?2.2:id===tile.weed?.74:1);
  const base=(id%3)/3,vt=Math.floor(id/3)/3;
  let row=0;
  for(let j=0;j<2;j++){
    for(let k=0;k<3;k++){
      const xx=(k-1)*size*.52;
      const zz=.073*k*(2-k)*size+Math.abs(lean)*.12*size*j;
      const pos=vec(p.x+a*xx+b*zz+size*lean*j,p.y+dir*j*length+(1-k)*lean*.18*size,p.z-b*xx+a*zz);
      const mark=dst.attr(pos,c.clone().multiplyScalar(j?1.08:.72),base+k/6,vt+(top?1-j:j)/3,flex*j);
      if(!k)row=mark;
    }
    if(j)dst.band(row,3,top);
  }
}

function peach(wood:Surface,leaves:Surface,site:Site,full:boolean,far=false){
  const {at,sign,treeX,treeZ}=site;
  const random=seeds(far?435:683);
  const start=far?at(sign*4.37,-4.73,-.15):at(treeX,treeZ,-.12);
  const size=far?.79:1;
  const pos=(x:number,y:number,z:number)=>vec(start.x+x*sign*size,start.y+y*size,start.z+z*size);
  const bark=wash(0x76553e,0x534037,far?.77:.32);
  function bough(knots:number[][],n=8){
    const path:Knot[]=knots.map(([x,y,z,w])=>[pos(x,y,z),w*size]);
    if(far)return stem(wood,path,bark,n,.088);
    const curve=new CatmullRomCurve3(path.map(k=>k[0]));
    const resolution=full?4:2;
    const sweep=curve.getPoints((path.length-1)*resolution).map((v,i):Knot=>{
      const t=i/resolution,j=Math.min(knots.length-2,Math.floor(t)),f=t-j;
      return [v,path[j][1]*(1-f)+path[j+1][1]*f];
    });
    stem(wood,sweep,bark,n,.087);
    // Long, split strips of desaturated bark catch a different highlight
    // from the central shaft, particularly behind the pouch close-up.
    if(n>10){
      for(let k=0;k<(full?21:11);k++){
        const outer:Knot[]=[];
        const span=Math.ceil(sweep.length*(.17+.57*random()));
        const first=Math.floor(random()*(sweep.length-span-1));
        for(let j=first;j<first+span;j++){
          const [p,r]=sweep[j];
          const tangent=sweep[j+1][0].clone().sub(p).normalize();
          const u=vec(0,0,1).cross(tangent).normalize();
          const v=u.clone().cross(tangent).normalize();
          const a=k*2.39+j*.037+.19*Math.sin(k+j*.34);
          const mid=p.clone().addScaledVector(u,Math.cos(a)*r).addScaledVector(v,Math.sin(a)*r);
          const taper=.24+.82*Math.sin(Math.PI*(j-first)/span);
          outer.push([mid,.068*r*taper]);
        }
        if(outer.length>1)stem(wood,outer,wash(0x553e30,0x906b48,random()),5,.077);
      }
    }
  }
  // A bent, age-darkened trunk, with radial roots and one old pollard.
  bough([[0,-.1,0,.39],[.08,.28,.05,.28],[0,.64,.14,.253],[-.18,.93,.19,.241],
    [-.06,1.26,.23,.202],[.31,1.56,.22,.189],[.55,1.8,.11,.139],[.59,2.07,.056,.126],
    [.47,2.39,.017,.105],[.52,2.71,-.17,.076],[.88,3.04,-.15,.061],[1.17,3.44,-.04,.016]],full?15:10);
  if(!far)for(let i=0;i<8;i++){
    const a=i*tau/8;
    const target=at(start.x+.96*Math.cos(a),start.z+.88*Math.sin(a),-.074);
    const mid=at(start.x+.49*Math.cos(a-.28),start.z+.47*Math.sin(a-.28),.024);
    stem(wood,[[pos(.051,.55,.07),.127],[pos(.21*sign*Math.cos(a),.27,.18*Math.sin(a)),.149],[mid,.079],[target,.018]],bark,8,.065);
  }
  bough([[-.09,1.18,.23,.138],[-.37,1.56,.16,.124],[-.83,1.79,.09,.102],[-1.05,2.04,.16,.072],[-1.42,2.29,.11,.052],[-1.53,2.79,.17,.02]]);
  bough([[.12,1.49,.21,.117],[.5,1.74,.22,.108],[.81,1.88,.29,.091],[1.22,1.85,.37,.078],
    [1.52,2.02,.36,.063],[1.92,2.13,.25,.047],[2.29,2.17,.02,.033],[2.74,2.45,-.12,.021],[3.16,2.58,.14,.007]]);
  bough([[.58,1.96,.11,.089],[.83,2.26,-.37,.065],[1.04,2.39,-.88,.039],[1.22,2.79,-1.25,.015]]);
  bough([[.5,2.58,-.135,.071],[.21,2.82,.14,.049],[.05,3.14,.31,.039],[-.38,3.54,.44,.012]]);
  bough([[-.14,.93,.17,.121],[-.36,1.07,.36,.072],[-.41,1.12,.44,.05]],9);
  pebble(wood,pos(-.41,1.12,.44),.046,.039,.041,paint(0x9c7650),.03);
  if(!far){
    bough([[.18,1.51,.19,.077],[.43,1.56,.46,.061],[.689,1.66,.77,.037],
      [.91,1.74,.83,.028],[1.12,1.66,.96,.015],[1.38,1.77,.94,.006]],8);
    for(let j=0;j<11;j++){
      const f=j/10;
      const root=pos(.552+f*.774,1.59+.124*f+.052*Math.sin(f*8),.611+.36*Math.sqrt(f));
      const reach=pos(.54+f*.77+random()*.35,1.49+.028*j+random()*.32,.96+random()*.22);
      const mid=root.clone().lerp(reach,.6).add(vec(.064,.019,.062));
      stem(wood,[[root,.012],[mid,.007],[reach,.003]],bark,5);
      spray(leaves,reach,.2+.11*random(),random()-.5,random()*.97-.32,j%3?tile.bloom:tile.tint,paint(0xfff3de));
      spray(leaves,mid,.19+.13*random(),random()*2-1,random()-.6,tile.leaf,paint(0xc9d9ad));
      if(!full||j%2)continue;
      for(let k=0;k<3;k++){
        const bloom=reach.clone().add(vec(.028*k,.027*(k%2),0));
        for(let i=0;i<5;i++){
          const a=tau*i/5+j*.71;
          const at=bloom.clone().add(vec(.018*Math.cos(a),.018*Math.sin(a),.002));
          pebble(wood,at,.015,.015,.007,wash(0xdd7981,0xffdfd6,random()),.082,6,3);
        }
        pebble(wood,bloom.clone().add(vec(0,0,.009)),.007,.007,.004,paint(0xefac60),.04,5,3);
      }
    }
  }
  const anchors=[[.42,2.48,0],[.64,2.8,0],[-.74,1.78,.09],[-1.35,2.26,.09],[1.17,1.85,.34],
    [1.54,2.01,.34],[1.92,2.13,.25],[2.35,2.2,.03],[2.88,2.48,0],[.84,2.26,-.37],[.04,3.14,.31]];
  for(const [ax,ay,az] of anchors){
    const count=far?2:full?5:3;
    for(let j=0;j<count;j++){
      const angle=tau*j/count+1.1*random();
      const w=(.48+random()*.62);
      const lift=-.26+random()*1.16;
      const x=.89*w*Math.cos(angle),z=w*Math.sin(angle);
      const base=pos(ax,ay,az),mid=pos(ax+x*.39,ay+.095+lift*.53,az+z*.56);
      const end=pos(ax+x,Math.max(ax>1?1.76:1.48,ay+lift),az+z);
      stem(wood,[[base,.025*size],[mid,.014*size],[end,.004*size]],bark,full?6:4);
      const leafSize=(.29+random()*.21)*size;
      for(let k=0;k<(far?3:6);k++){
        const weight=.06+.94*random();
        const joint=mid.clone().lerp(end,weight);
        const sprig=joint.clone().add(vec(random()*.33-.16,random()*.25-.06,random()*.44-.22));
        if(!far&&full)line(wood,joint,sprig,.006,0x614c39,4,.002);
        const id=random()<(far?.077:.264)?tile.bloom:random()<.36?tile.tint:tile.leaf;
        spray(leaves,full&&!far?sprig:joint,leafSize*(1.01-.31*weight),random()*2.51-1.25,random()*1.51-.74,id,
          paint(0xfff5db).multiplyScalar(.97+random()*.48),.63);
      }
    }
  }
}

function willows(wood:Surface,leaves:Surface,site:Site,full:boolean){
  const random=seeds(45707);
  for(const [x,z] of [[-6,-6.8],[3.7,-7],[-1.3,-9.9]]){
    const root=site.at(x,z,-.13);
    const crown=root.clone().add(vec(1.17,2.98,.2));
    const fork=root.clone().add(vec(.46,1.88,.24));
    stem(wood,[[root,.19],[root.clone().add(vec(-.081,.96,.21)),.17],[fork,.139],[crown,.072]],paint(0x534e3c),7,.052);
    for(let j=0;j<9;j++){
      const angle=j*2.399,drop=1.66+random()*.85;
      const tip=crown.clone().add(vec(drop*Math.cos(angle),random()*.91-.65,drop*Math.sin(angle)));
      const mid=tip.clone().lerp(fork,.67).add(vec(0,.32,0));
      stem(wood,[[fork,.072],[mid,.046],[tip,.012]],paint(0x504538),5);
      for(let k=0;k<(full?12:6);k++){
        const p=tip.clone().lerp(mid,.54*random()).add(vec(random()*.95-.47,random()*.76-.29,random()*.94-.45));
        spray(leaves,p,.76+random()*.71,random()*1.8-.87,random()*.38-.21,tile.willow,paint(0xe0f2c4),1);
        spray(leaves,p,.89+random()*.46,random()*1.8-.87,random()*.58-.28,tile.tint,paint(0xd7eac6),.66);
      }
    }
  }
}
export function grove(wood:Surface,leaves:Surface,site:Site,full:boolean){
  peach(wood,leaves,site,full);
  peach(wood,leaves,site,full,true);
  willows(wood,leaves,site,full);
  const random=seeds(674);
  for(let k=0;k<16;k++){
    const x=(k%2?1:-1)*(4.15+random()*2.97),z=-1-random()*5.73;
    const p=site.at(x,z,-.087);
    const tip=p.clone().add(vec(.67-random()*1.34,2.6+random()*3.17,.31));
    line(wood,p,tip,.057,0x707745,5,.03);
    for(let i=0;i<(full?9:5);i++){
      const stem=p.clone().lerp(tip,.19+.81*random());
      const leaf=stem.clone().add(vec((i%2?1:-1)*(.43+random()*.52),.23+random()*.48,-.2+random()*.43));
      line(wood,stem,leaf,.015,0x76683c,4,.007);
      spray(leaves,leaf,1.27,random()*2-1,(i%2?1:-1)*.51,tile.bamboo,paint(0xbfdaca));
    }
  }
  boundaries(wood,leaves,site,full);
}

/** A return of bamboo and azaleas behind each playing wing. Use crossed
 * planes by the return wall: the reverse angle looks almost along x. */
function boundaries(wood:Surface,leaves:Surface,site:Site,full:boolean){
  const random=seeds(6231);
  for(const side of [-1,1]){
    for(let k=0;k<(full?12:8);k++){
      const x=side*(5.45+2.65*random()),z=-5.5+k*(full?.89:1.29);
      const base=site.at(x,z,-.082);
      const y=2.76+1.64*random();
      const tip=base.clone().add(vec(-side*.82*random(),y,.72-random()*1.48));
      const c=wash(0x526442,0x80864f,random());
      stem(wood,[[base,.068],[base.clone().lerp(tip,.63),.052],[tip,.019]],c,5);
      for(let j=0;j<(full?11:7);j++){
        const f=.12+.85*j/(full?10:6);
        const joint=base.clone().lerp(tip,f);
        if(full&&j<5)stem(wood,[[joint,.073],[joint.clone().add(vec(0,.03,0)),.072]],paint(0x655735),5);
        const p=joint.clone().add(vec(random()-.62*side,.18+random()*.53,(j%2?1:-1)*(.48+random()*.72)));
        line(wood,joint,p,.018,0x536544,4,.005);
        spray(leaves,p,1.14+random()*.68,side*1.31+random()-.54,.39*side,tile.bamboo,paint(0xacc7a4),.79);
        spray(leaves,joint,.87+.58*random(),random()*1.72-.77,.46-random(),tile.leaf,paint(0x99b4a3),.56);
      }
    }
    for(let j=0;j<(full?436:271);j++){
      const x=side*(3.53+random()*4.38),z=-5.37+random()*10.43;
      const r=smooth(3.52,7,Math.abs(x));
      const y=.34+.47*random()+r*(.77+1.05*random());
      const p=site.at(x,z,-.078-r*.117);
      const yaw=side*(.39+random()*1.48);
      const id=random()<.41?tile.leaf:random()<.81?tile.tint:random()>.45?tile.white:tile.bloom;
      const pigment=wash(0xa9bfa3,0xf4e7bf,1-r+.31*random());
      const flowering=id===tile.white||id===tile.bloom;
      spray(leaves,p,flowering?Math.min(.84,y):y,yaw,random()*.67-.32,id,pigment,.54);
      if(j%9===0){
        const width=.38+random()*.42;
        pebble(wood,p,width,.33+random()*.44,width*.73,wash(0x4d6659,0x7e815a,random()),.114,full?9:7,full?5:4);
      }
    }
  }
}

export function verge(ground:Surface,leaves:Surface,site:Site,full:boolean){
  const {at,grave,path}=site;
  const random=seeds(712);
  for(let i=0;i<(full?1680:1050);i++){
    const x=random()*12-6,z=-.65-5.9*random()**1.42;
    const clear=smooth(1.81,2.27,Math.abs(x))+smooth(-1.15,-1.73,z);
    if(clear<.092||grave(x,z)>.16||path(x,z)>.93&&random()<.91)continue;
    const far=clamp((-z-1.2)/4);
    const h=clear*.079+.091+random()**2*.72*(.39+far);
    const id=random()<.21?tile.fern:random()<.41?tile.weed:random()<.154?
      (random()<.48?tile.white:tile.scarlet):random()<.34?tile.tint:tile.leaf;
    const clearance=Math.max(Math.abs(x)-1.92,-1.18-z);
    const height=Math.min(h*(id===tile.fern?1.27:1),clearance*.94);
    const tone=paint(0xffffd8).multiplyScalar(.7+random()*.55);
    const angle=random()*2.49-1.24,lean=random()*.69-.35;
    if(height>.073)spray(leaves,at(x,z,-.054),height,angle,lean,id,tone,.22+far*.29);
  }
  for(let i=0;i<(full?820:375);i++){
    const x=random()*7.75-3.875,z=-3.04+random()*4.79;
    if(grave(x,z)>.075||Math.abs(x)<1.91&&z> -1.15&&path(x,z)>.11)continue;
    const clearance=Math.max(.036,Math.abs(x)-1.91,-1.16-z);
    const length=Math.min((.08+.31*random()**2)*(1-.86*path(x,z)),clearance*.81);
    const root=at(x,z,-.013);
    for(let j=0;j<7;j++){
      const a=j*tau/7+random()*.87;
      const out=length*(.38+.73*random());
      const h=length*(1.32-.66*random());
      const t=vec(Math.sin(a),0,Math.cos(a));
      const cross=vec(t.z,0,-t.x).multiplyScalar(.006+random()*.011);
      const mid=root.clone().addScaledVector(t,out*.33);mid.y+=.72*h;
      const tip=root.clone().addScaledVector(t,out);tip.y+=h;
      const c=wash(0x687f47,0xc1bc6e,random());
      const shade=c.clone().multiplyScalar(.36);
      const r=ground.attr(root.clone().sub(cross),shade),q=ground.attr(root.clone().add(cross),shade);
      cross.multiplyScalar(.56);
      const l=ground.attr(mid.clone().sub(cross),c),m=ground.attr(mid.clone().add(cross),c);
      const w=ground.attr(tip,c.clone().multiplyScalar(1.39));
      ground.quad(r,q,m,l);ground.tri(l,m,w);
    }
  }
}
