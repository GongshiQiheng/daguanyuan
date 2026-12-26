import {tile} from '../hill/atlas.ts';
import {spray} from '../hill/grove.ts';
import {line,seeds,smooth,stem,tau,vec,wash,type Knot,type Surface,type V} from '../hill/surface.ts';

/** The banks and islands are stage interpretation. The near ridge changes
 * direction independently from the gallery so the waterline has parallax. */
export function bankRadius(a:number){
  const x=Math.sin(a),z=Math.cos(a);
  const shell=((x/5.97)**4+(z/9.91)**4)**(-.25);
  return shell+.45*Math.sin(7*a-.8)+.247*Math.sin(13*a+1.4)+.104*Math.sin(19*a);
}
function shoreline(a:number,r:number,y:number){
  const length=bankRadius(a)+r;
  return vec(length*Math.sin(a),y,length*Math.cos(a));
}
function outcrop(dst:Surface,p:V,size:number,full:boolean){
  const n=full?11:7,angle=p.x+p.z;
  const wet=wash(0x263931,0x3e4943,.5+.42*Math.cos(angle));
  const dry=wash(0x565a4d,0x898677,.44+.34*Math.sin(angle*7));
  const moss=wash(0x48532d,0x959352,.5+.27*Math.sin(3*angle));
  const height=1+.46*Math.sin(p.z*7.21-p.x*3.53);
  const shape=full?[[-.42,.82],[-.12,1],[.1,.96],[.37,.91],[.58,.69],[.62,.023]]:
    [[-.42,.91],[.06,1],[.51,.81],[.61,.023]];
  for(const [h,r] of shape){
    let row=0;
    for(let i=0;i<=n;i++){
      const a=i*tau/n;
      const rough=.155*Math.cos(3*a+angle)+.109*Math.sin(5*a-1.47*angle+h);
      const x=(r+rough*r)*Math.cos(a)+.21*h,z=(r+rough*r)*Math.sin(a);
      const v=p.clone().add(vec(x*size,height*size*(h+rough*.22*r+x*.117),.758*z*size));
      const c=wet.clone().lerp(dry,smooth(-.27,.047,v.y)).lerp(moss,smooth(.3,.68,h)*(.56+.39*Math.sin(angle)));
      const id=dst.attr(v,c.multiplyScalar(.83+.218*h+.45*rough));
      if(i===0)row=id;
    }
    if(h>-.42)dst.band(row,n+1,true);
  }
}

function willow(wood:Surface,foliage:Surface,p:V,yaw:number,s:number,seed:number,full:boolean,byBend:boolean){
  const random=seeds(seed);
  const point=(x:number,y:number,z:number)=>p.clone().add(vec(
    (x*Math.cos(yaw)+z*Math.sin(yaw))*s,y*s,(z*Math.cos(yaw)-x*Math.sin(yaw))*s));
  const trunk=wash(0x554b35,0x58483d,random());
  const bole=[
    [0,-.17,0,.355],[-.035,.18,.043,.296],[.08,.462,.11,.233],[.247,.797,.147,.206],
    [.307,1.128,.103,.193],[.263,1.414,.073,.15],[.41,1.717,.073,.139],
    [.758,2.045,.037,.121],[.878,2.444,.089,.113],[.836,2.718,.04,.09],[.968,3.242,-.112,.06],
  ].map(([x,y,z,r]):Knot=>[point(x,y,z),r*s]);
  stem(wood,bole,trunk,full?13:9,.088);
  for(let j=0;j<6;j++){
    const a=j*tau/6,x=Math.sin(a),z=Math.cos(a);
    stem(wood,[[point(.078,.485,.102),.129*s],[point(x*.32,.108,z*.297),.097*s],
      [point(x*.77,-.07,z*.632),.042*s]],trunk,6,.102);
  }
  for(let j=0;j<8;j++){
    const a=j*2.39+random()*.64,g=1.33+random()*.85;
    const dx=g*Math.cos(a),dz=g*Math.sin(a);
    const h=2.526+j*.221+.229*random();
    const joint=4+Math.round(j*.83);
    const fork=point(.34+dx*.474,h-.42,.03+dz*.47);
    const limb=point(.49+dx*.796,h-.14,.04+dz*.68);
    const bud=point(.58+dx,h,.09+dz*.78);
    stem(wood,[[bole[joint][0],.085*s],[fork,.066*s],[limb,.043*s],[bud,.014*s]],trunk,full?8:5,.065);
    for(let k=0;k<(full?5:3);k++){
      const t=k/(full?4:2);
      const root=fork.clone().lerp(limb,t);
      const split=(k%2?1:-1)*(.22+random()*.45);
      const mid=root.clone().lerp(bud,.548).add(vec(-dz*split*.48,.254+random()*.242,dx*split*.51).multiplyScalar(s));
      const tip=mid.clone().add(vec(dx*.31-dz*split*.168,.149+random()*.27,dz*.31+dx*split*.163).multiplyScalar(s));
      stem(wood,[[root,.028*s],[mid,.0165*s],[tip,.006*s]],trunk,5);
      // Each spray has a different axis and length. Unfurling tips remain
      // spaced; the crown is open enough to see the tiled roofs through it.
      const tint=wash(0x9fb779,0xf0e6af,(h-2.43)*.32+.47*random());
      for(let l=0;l<(full?3:2);l++){
        const u=random();
        const base=mid.clone().lerp(tip,u);
        // The wide fan shot tracks under this limb along z=1.32. Shorten
        // the pendulous tips over the walkway, leaving a high green arch.
        const clear=base.x>2.21&&Math.abs(base.z-1.32)<1.32;
        const length=Math.min(clear?Math.max(.108,(base.y-2.23)/2.2):base.y*.447,s*(.27+.967*random()));
        const angle=yaw+a*.46+random()*2.08;
        spray(foliage,base,length,angle,.33*(random()-.26),tile.willow,tint,1.31);
        if(l===0)spray(foliage,base,(.56+.75*random())*s,angle+.74,.43*(random()-.5),tile.tint,tint,.52);
      }
    }
  }
  if(byBend){
    // From inside the opened window this branch conceals part of the
    // return walk. The nearer handrail stays readable under its arch.
    const head=vec(3.118,2.531,5.606);
    const branch=vec(2.487,2.596,5.679);
    const fork=vec(2.053,2.603,5.785);
    const tip=vec(1.728,2.736,5.754);
    stem(wood,[[bole[6][0],.093],[vec(4.141,2.091,6.374),.076],
      [vec(3.827,2.377,6.037),.062],[head,.053],[branch,.039],
      [fork,.026],[tip,.009]],trunk,8,.052);
    spray(foliage,tip,.964,.181,-.17,tile.willow,wash(0xc7ce86,0xeaf7ba,.39),1.43);
    spray(foliage,tip,1.102,-.34,-.24,tile.willow,wash(0x839760,0xb3d992,.48),1.79);
    for(let i=0;i<9;i++){
      const root=i<2?tip.clone().lerp(fork,i/2):i<4?fork.clone().lerp(branch,(i-2)/2):
        branch.clone().lerp(head,(i-4)/4);
      const bud=root.clone().add(vec(-.16-.202*random(),.073+random()*.232,.272*Math.cos(i*1.421)));
      const knot=root.clone().lerp(bud,.641).add(vec(0,.068,.03));
      stem(wood,[[root,.016],[knot,.009],[bud,.004]],trunk,5);
      const c=wash(0x9cb773,0xeaf7ba,random());
      spray(foliage,bud,.539+.552*random(),.123+.873*random(),-.17+random()*.23,tile.willow,c,1.53);
      spray(foliage,knot,.33+.343*random(),-.41+random()*.643,.083,tile.willow,c,1.24);
      if(full)spray(foliage,root,.54+.18*random(),.118+.293*i,-.24,tile.tint,c,.5);
    }
  }
}

function bamboo(wood:Surface,foliage:Surface,p:V,seed:number,full:boolean){
  const random=seeds(seed);
  for(let i=0;i<(full?6:4);i++){
    const start=p.clone().add(vec(random()-.5,-.09,random()-.5));
    const dx=1.29*(random()-.5),dz=1.04*(random()-.5);
    const height=2.17+2.31*random();
    const at=(t:number)=>start.clone().add(vec(dx*t*t+.382*dx*t,height*t,dz*t*t+.363*dz*t));
    const col=wash(0x536437,0x85904d,random());
    stem(wood,[[at(0),.029],[at(.37),.022],[at(.72),.019],[at(1),.008]],col,6);
    for(let j=2;j<=8;j++){
      const t=j/8;
      const a=j*2.29+i;
      const twig=at(t).add(vec(.46*Math.sin(a),.171+.17*random(),.36*Math.cos(a)));
      if(full)line(wood,at(t-.006),at(t),.029-.011*t,0x555631,6,.027-.011*t);
      if(j<4&&random()<.68)continue;
      line(wood,at(t),twig,.011,0x606635,4,.003);
      spray(foliage,twig,.69+.74*random(),a,.41*Math.sin(a),tile.bamboo,wash(0x9bae89,0xeaf1b3,random()),.84);
    }
  }
}

export function banks(earth:Surface,growth:Surface,full:boolean){
  const random=seeds(38103);
  const count=full?184:128;
  for(const [offset,y] of [[-.47,-.47],[-.067,-.079],[.4,.123],[1.19,.229],[2.46,.39],[5.31,1.018],[8.01,1.79]]){
    let row=0;
    for(let j=0;j<=count;j++){
      const a=j/count*tau;
      const h=y+(.265*Math.sin(6*a+offset)+.094*Math.cos(17*a)+.088*Math.sin(37*a-.71*offset))*Math.min(1,.38+offset*.44);
      const p=shoreline(a,offset,h);
      const tint=wash(0x344433,0x82814e,smooth(-.29,.54,h));
      const k=earth.attr(p,tint);
      if(!j)row=k;
    }
    if(offset>-.47)earth.band(row,count+1,true);
  }
  for(let j=0;j<(full?104:72);j++){
    const a=j*tau/(full?104:72)+.028*random();
    const p=shoreline(a,-.106-random()*.148,-.171);
    if(Math.abs(p.z)>8.12&&Math.abs(p.x)<5.69)continue;
    outcrop(earth,p,.303+random()*.556,full);
    if(full)outcrop(earth,shoreline(a+.013,-.38-.116*random(),-.235),.188+random()*.347,false);
    for(let k=0;k<(full?9:6);k++){
      const plant=shoreline(a+.06*(random()-.5),.097+random()*.361,.058+random()*.132);
      const f=random();
      const id=f>.983?tile.bloom:f>.91?tile.white:f>.76?tile.tint:f>.61?tile.fern:tile.weed;
      const tint=wash(0x9da473,0xe3efbc,random());
      spray(growth,plant,(.32+.691*random())*(id===tile.weed?.681:1),a+2*(random()-.5),.31*(random()-.5),id,tint,.34);
    }
  }
  // The outlying willow and its stone foot are visible from both sides
  // of the paper window. Leave the return of each footbridge clear.
  const sites=[
    [-4.78,5.921,.041,.973], [4.613,-5.579,3.04,1.064],
    [-5.716,-1.348,.244,.968], [5.973,1.101,3.231,1.032],
    [4.836,6.889,3.097,.846], [-4.718,-6.819,.058,.919],
  ];
  for(const [i,[x,z,yaw,s]] of sites.entries()){
    const p=vec(x,0,z);
    outcrop(earth,p.clone().setY(-.237),.851,full);
    for(let k=0;k<14;k++){
      const a=k*2.39,reach=.216+random()*.804;
      const at=p.clone().add(vec(Math.sin(a)*reach,-.21,Math.cos(a)*reach));
      outcrop(earth,at,.253+random()*.48,full&&k<6);
      for(let l=0;l<5;l++){
        const foot=at.clone().add(vec(.27*(random()-.5),.162+.16*random(),.24*(random()-.5)));
        spray(growth,foot,.338+.59*random(),random()*tau,random()-.47,l%3?tile.fern:tile.leaf,
          wash(0x829a65,0xd5e1a4,random()),.42);
      }
    }
    willow(earth,growth,p,yaw,s,31349+i*2893,full,i===4);
  }
  for(let i=0;i<17;i++){
    const a=i*tau/17+.086*random();
    bamboo(earth,growth,shoreline(a,1.111+random()*.516,.142),2348+i*318,full);
  }
  const n=full?1040:594;
  for(let j=0;j<n;j++){
    const a=j*tau/n+.028*random();
    const f=random(),size=.74+1.022*f;
    const start=shoreline(a,.77+random()*3.4,.08+random()*(1.416+f*1.17));
    spray(growth,start,size,a+.862*(random()-.5),.342*(random()-.5),
      j%3===0?tile.bamboo:j%3===1?tile.leaf:tile.tint,wash(0x788f88,0xc7dca9,random()),.27);
  }
}
