import {line,paint,pebble,seeds,stem,tau,vec,wash,type Knot,type Paint,type Surface,type V} from './surface.ts';
import type {Site} from './terrain.ts';

export function petal(dst:Surface,p:V,angle:number,r:number,c:Paint,curl:number){
  const u=vec(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(r);
  const w=vec(-u.z,0,u.x).multiplyScalar(.61);
  const pos=(x:number,z:number,lift:number)=>{
    const v=p.clone().addScaledVector(u,x).addScaledVector(w,z);
    v.y+=r*lift;
    return v;
  };
  const foot=dst.attr(pos(-.88,0,.026),c.clone().multiplyScalar(.52));
  const tip=c.clone().lerp(paint(0xffefd4),.145);
  const a=dst.attr(pos(-.41,-.54,.092),c),b=dst.attr(pos(.21,-.93,curl*.7),tip);
  const left=dst.attr(pos(.76,-.76,curl),tip),lip=dst.attr(pos(.91,-.24,curl+.037),tip);
  const m=dst.attr(pos(.74,0,curl*.8),tip);
  const right=dst.attr(pos(.91,.36,curl+.086),tip),d=dst.attr(pos(.65,.88,curl+.03),tip);
  const e=dst.attr(pos(.06,.93,.15),c),f=dst.attr(pos(-.49,.58,.088),c);
  const center=dst.attr(p,c);
  for(const [i,j] of [[foot,a],[a,b],[b,left],[left,lip],[lip,m],[m,right],[right,d],[d,e],[e,f],[f,foot]]){
    dst.tri(i,center,j);
  }
}
export function carpet(fine:Surface,site:Site,full:boolean){
  const {at,side}=site;
  const random=seeds(4344);
  const petals=[0xe15a4e,0xe13822,0xef8d7e,0xffc9b7,0xf99394,0xd95061,0xf0a493];
  // Balsam and pomegranate in the foreground. Softer faded tones collect
  // under the old peach and along the lip of the newly turned earth.
  for(let i=0;i<(full?906:567);i++){
    const a=random()*tau;
    let x=6*random()-3,z=4*random()-2.46;
    if(i%3===0){x+=x>0?.74:-.74;z-=.6;}
    if(i%4===0){
      const r=.17+random()**1.42;
      x=site.treeX+.94*Math.cos(a)*r;z=site.treeZ+1.2*r*Math.sin(a);
    }
    if(side==='back'&&i%5===0){
      const r=random()**.91;
      x=1.09+.46*Math.cos(a)*r;z=-1.72+.27*Math.sin(a)*r;
    }
    if(side==='back'&&Math.abs(1.03-x)<.28&&Math.abs(-1.01-z)<.23)continue;
    const col=paint(petals[Math.floor(random()*petals.length)]);
    petal(fine,at(x,z,.006+random()*.006),random()*tau,.012+.023*random(),col,.13+random()*.38);
  }
  for(let j=0;j<(full?12:7);j++){
    const x=-1.94+.53*(random()-.5),z=.57+.84*(random()-.5);
    const p=at(x,z,.015);
    const color=wash(0xde281b,0xfa7260,random());
    for(let i=0;i<7;i++){
      const a=tau*i/7+j;
      const pos=p.clone().add(vec(.012*Math.cos(a),0,.012*Math.sin(a)));
      petal(fine,pos,a,.018+random()*.011,color,.53+random()*.67);
      if(full){
        const base=p.clone().add(vec(.006*Math.cos(a),.002,.006*Math.sin(a)));
        const tip=base.clone().add(vec(.007*Math.cos(a),.013+random()*.007,.007*Math.sin(a)));
        line(fine,base,tip,.00052,0xf4a947,3,.00032);
        pebble(fine,tip,.0016,.0019,.0016,paint(0xeb9332),.058,3,2);
      }
    }
    pebble(fine,p.clone().add(vec(0,.006,0)),.007,.008,.007,paint(0xfbc44e),.15,5,3);
  }
}

function pouch(dst:Surface,p:V,size=1){
  const scarlet=paint(0xaa3731),brocade=paint(0xf4cd92);
  const pos=(x:number,y:number,z:number)=>vec(p.x+size*x,p.y+size*y,p.z+size*z);
  // Pleats drawn tight around a vermilion cord. The embroidery faces the
  // path and a few pearl stitches follow the curved lower seam.
  const bands=[
    [-.466,.008],[-.457,.043],[-.44,.089],[-.413,.118],[-.369,.135],[-.325,.134],[-.28,.115],
    [-.235,.077],[-.212,.064],[-.199,.065],[-.166,.094],[-.154,.092],
  ];
  for(let j=0;j<bands.length;j++){
    const [y,r]=bands[j];
    let row=0;
    for(let k=0;k<=40;k++){
      const a=k*tau/40;
      const ripple=Math.sin(a*9+y*7)*(.044+.103*Math.abs(y+.385)*5.5)+.042*Math.sin(16*a+.31);
      const length=r*(1+ripple);
      const bead=pos(length*Math.cos(a),y+(j===11?.0075*Math.cos(a*8):0),length*.77*Math.sin(a));
      const col=j===11?paint(0xa23835):wash(0xe5aca0,0xffecd7,(y+.43)*2.7);
      col.multiplyScalar(.84+ripple*.81+.084*Math.cos(9*a));
      const at=dst.attr(bead,col);
      if(!k)row=at;
    }
    if(j)dst.band(row,41,true);
  }
  const knot:Knot[]=[];
  for(let k=0;k<=28;k++)knot.push([pos(.077*Math.sin(k*tau/28),-.206,.064*Math.cos(k*tau/28)),.007]);
  stem(dst,knot,scarlet,6);
  for(const sign of [-1,1]){
    line(dst,pos(.011*sign,0,0),pos(.061*sign,-.204,.012),.0042,0x8c2827,6);
    const cord:Knot[]=[[pos(.053,-.207,.04),.004],[pos(.117,-.221,.067),.0035],
      [pos(.146+sign*.013,-.293,.076),.0045],[pos(.173+sign*.018,-.351+sign*.019,.061),.004]];
    stem(dst,cord,scarlet,6);
    const tail=cord[3][0];
    pebble(dst,tail,.009,.012,.009,brocade,.012,7,4);
    for(let i=0;i<4;i++)line(dst,tail,tail.clone().add(vec((i-1)*.004,-.054,(i-1)*.0015)),.0036,0xa73229,5,.0019);
  }
  // Two stems, buds and couched silk seam threads, all following the bag.
  const silk=(x:number,y:number)=>pos(x,y,.112-.244*(y+.342)**2*10-2.64*x*x);
  const wire=[[.046,-.405],[.019,-.373],[-.027,-.347],[-.049,-.319],[-.046,-.289]];
  stem(dst,wire.map(([x,y])=>[silk(x,y),.0028]),paint(0x536957),5);
  for(const [x,y] of [[.031,-.373],[-.039,-.335]]){
    pebble(dst,silk(x+.006,y+.008),.014,.008,.006,paint(0x548069),.094);
    pebble(dst,silk(x-.013,y-.008),.014,.009,.006,paint(0x42705b),.09);
  }
  for(const [x,y,r] of [[.006,-.332,.024],[-.056,-.292,.012]]){
    for(let j=0;j<5;j++){
      const a=tau*j/5;
      const at=silk(x+r*Math.sin(a),y+r*Math.cos(a));
      pebble(dst,at,r*.68,r*.68,.005,scarlet,.045);
      pebble(dst,at.clone().add(vec(-.004*Math.sin(a),-.004*Math.cos(a),.004)),r*.47,r*.47,.004,paint(0xe87165),.023);
    }
    pebble(dst,silk(x,y).add(vec(0,0,.004)),r*.47,r*.5,.007,paint(0xffca42),.035);
  }
  for(let j=-6;j<=6;j++)pebble(dst,pos(.014*j,-.423+.00043*j*j,.082-.00053*j*j),.0044,.0046,.0046,brocade,.01,5,3);
}

export function implementsAtMound(land:Surface,fine:Surface,metal:Surface,site:Site){
  if(site.side!=='back')return;
  const random=seeds(88791),{at}=site;
  // Chapter 23 gives the hoe, flower bag and broom. Their placement next
  // to the mound is staging, not the identification of a historical site.
  const boot=at(1.831,-1.219,-.016);
  const head=boot.clone().add(vec(-.358,1.34,-.484));
  const pole=(t:number)=>boot.clone().lerp(head,t);
  const boulder=at(1.721,-1.568,-.054);
  pebble(land,boulder,.308,.456,.259,paint(0x6f7762),.079,16,12);
  for(let i=0;i<7;i++){
    const a=i*tau/7;
    pebble(land,at(1.71+.29*Math.cos(a),-1.56+.209*Math.sin(a)),
      .109,.116,.081,wash(0x59734e,0x8a966a,random()),.23,8,4);
  }
  line(fine,boot,head,.022,0xb16b39,12,.018,true);
  for(const t of [.123,.43,.533,.886,.955]){
    line(fine,pole(t-.016),pole(t+.016),.024,0x73432a,10);
    line(metal,pole(t-.0145),pole(t-.0125),.025,0xd29d54,10);
    line(metal,pole(t+.0125),pole(t+.0145),.025,0xd29d54,10);
  }
  const joint=pole(.977);
  const neck=joint.clone().add(vec(-.134,-.051,.082));
  line(metal,joint.clone().add(vec(.043,.006,-.019)),neck,.028,0x665945,9,.021,true);
  // Flared, gently dished blade with a separately worn bright cutting edge.
  for(let j=0;j<=7;j++){
    let row=0;
    for(let i=0;i<=8;i++){
      const t=j/7,u=i/4-1;
      const pos=neck.clone().add(vec(-.089*t+.061*u-.009*u*u,-.143*t+.011*u*u,.048*t+.083*u));
      const col=wash(0x415151,0x989d90,.54*u*u+t*.33);
      if(j>=6)col.lerp(paint(0xcac5a5),j===6?.47:.89);
      const k=metal.attr(pos,col);if(!i)row=k;
    }
    if(j)metal.band(row,9);
  }
  const loop=pole(.791).add(vec(-.037,.008,.042));
  line(fine,pole(.795),loop,.006,0x923232,6);
  pouch(fine,loop);
  const base=at(1.971,-1.29,.011),grip=base.clone().add(vec(-.277,.96,-.24));
  const heel=base.clone().lerp(grip,.32);
  line(fine,heel,grip,.012,0x976035,8,.011,true);
  for(let i=0;i<23;i++){
    const w=(i-11)/11,tip=at(base.x+w*.109,base.z-.013*w+.022*random(),.006);
    line(fine,heel.clone().add(vec(w*.023,0,.016*random())),tip,.008,i%2?0xb28443:0xe1be7b,5,.012);
  }
  for(let j=0;j<4;j++){
    const l=.21+.029*j;
    line(fine,base.clone().lerp(grip,l),base.clone().lerp(grip,l+.013),.058-.0083*j,0xa24837,10);
  }
  for(let i=0;i<100;i++){
    const a=random()*tau;
    const r=.49+.29*random();
    const x=1.1+.95*r*Math.cos(a),z=-1.744+.58*r*Math.sin(a);
    const size=.012+.043*random()**2;
    pebble(fine,at(x,z),size,size*.63,size*.86,wash(0x654632,0xb28355,random()),.2,5,3);
  }
}
