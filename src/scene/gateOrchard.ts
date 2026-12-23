import {CatmullRomCurve3,Vector3} from 'three';
import {gardenInk} from './gardenInk';

// The source places Daiyu in the shadow of flowers. The species, branch
// shapes and path are staging choices shared across chapters 26 and 27.
// All coordinates refer to the outer face of the same door.
export function gateOrchard(compact=false){
  const {rand,between,petal:cup,bud:berry,limb,stalk,stone,bake}=gardenInk(26471);
  const p=(x:number,y:number,z:number)=>new Vector3(x,y,z);
  const pi=Math.PI;
  const leaves=['#66843a','#8c9856','#597341','#455938','#5b833d','#678e51'];
  const twig=['#573a2d','#674a36','#4b342b'];
  const petal=['#ffe5d6','#eea490','#c36568','#ffcec3','#f2afa8'];
  const pick=(colors:string[])=>colors[Math.floor(rand()*colors.length)];
  const facing=p(0,0,1);
  const up=p(0,1,0);
  const leaf=(start:Vector3,end:Vector3,r:number,roll:number,arch=.019)=>{
    const side=up.clone().applyAxisAngle(end.clone().sub(start).normalize(),roll);
    cup(pick(leaves),start,end,side,r,arch,0);
  };
  const flower=(at:Vector3,bud:boolean,near=false)=>{
    const r=between(.033,.055)*(bud?.56:1)*(near?1.16:1);
    const h=p(between(-.81,.94),between(-.81,1.13),between(.18,1)).normalize();
    const a=h.clone().cross(facing).normalize(),b=h.clone().cross(a);
    const tone=pick(petal),turn=rand()*pi;
    if(bud){
      berry('#ca5462',at,h,r*.78,r*1.089);
      return;
    }
    for(let j=0;j<5;j++){
      const angle=turn+j*pi*.4;
      const tip=at.clone().addScaledVector(a,r*Math.sin(angle)).addScaledVector(b,r*Math.cos(angle)).addScaledVector(h,.38*r);
      cup(j===3?'#ffdcd5':tone,at,tip,h,r*.503,-r*.178,.784,.578);
    }
    const stamen=at.clone().addScaledVector(h,r*.33);
    berry('#ffc355',stamen,h,.011,.011);
    if(near)for(let i=0;i<5;i++){
      const end=stamen.clone().addScaledVector(a,.011*Math.sin(i*1.257)).addScaledVector(b,.011*Math.cos(i*1.257));
      berry('#ffe1a3',end,h,.0035,.006);
    }
  };
  const spray=(from:Vector3,d:Vector3,flowers:boolean)=>{
    const tip=from.clone().add(d);
    stalk(pick(twig),from,tip,.012,.002,5);
    for(let j=0;j<7;j++){
      if(compact&&(j===1||j===4))continue;
      const n=from.clone().lerp(tip,.13+.134*j);
      const a=2.39*j+tip.y*12,r=between(.087,.176);
      const end=n.clone().add(p(Math.cos(a)*r,between(-.071,.091),Math.sin(a)*r));
      leaf(n,end,r*between(.154,.253),between(-1.18,1.17));
      if(flowers&&j>3){
        const pos=end.clone().lerp(n,.41);pos.y+=.036;
        stalk('#895940',n,pos,.002,.0013,4);
        flower(pos,rand()<.19);
      }
    }
  };
  const branch=(base:Vector3,delta:Vector3,radius:number)=>{
    let from=base;
    const points=[base],radii=[1.128*radius];
    for(let j=1;j<=5;j++){
      const u=j/5;
      const to=base.clone().addScaledVector(delta,u);
      to.y+=.113*Math.sin(3.4*u)+between(-.056,.056);
      to.z+=between(-.066,.066);
      points.push(to);
      radii.push(radius*(1.12-u));
      for(let k=0;k<2;k++){
        const d=p(between(-.37,.37),between(-.12,.422),between(-.27,.34));
        if(to.y<2.09&&Math.abs(to.x)<2.57)d.x=Math.abs(d.x)*Math.sign(to.x);
        spray(from.clone().lerp(to,.29+k*.6),d,k===1||rand()<.449);
      }
      from=to;
    }
    limb(points,radii,pick(twig),7);
  };
  // A fork bends in from the right. Keep the path to the left free for
  // Baochai to pass through the gate and leave, and the knocker reachable.
  let tip=p(2.637,1.058,.941);
  for(const side of [-1,1]){
    const base=side>0?2.86:-3.48;
    const root=p(base,-.178,.848);
    const trunk=[root];
    for(let i=1;i<=7;i++){
      const k=i/7,to=p(base-side*(.43*k+.118*Math.sin(8.46*k)),2.84*k,.891+.336*k);
      trunk.push(to);
      if(i===4)branch(to,p(-side*.44,.63,-.34),.048);
      if(i===5)branch(to,p(-side*(side===1?1.32:.94),.52,.276),.058);
      if(i===6)branch(to,p(-side*1.69,.626,-.43),.056);
      if(i>=3)branch(to,p(side*between(.77,1.49),between(.05,.98),between(-.57,.25)),.054);
    }
    const rings=new CatmullRomCurve3(trunk).getPoints(28);
    if(side===1)tip=rings[10];
    limb(rings,rings.map((_,i)=>.129-.0032*i+.033*Math.exp(-i*.68)),'#75503b',16);
    for(const face of [1,-1]){
      for(let i=0;i<(compact?12:19);i++){
        const x=side*between(2.57,4.97),z=face*between(.67,1.88);
        stone('#66664d',x,-.078,z,between(.18,.47),between(.135,.346),.286,rand()*4,6);
      }
      for(let i=0;i<(compact?28:44);i++){
        const x=side*between(2.459,4.975),z=face*between(.57,1.848),size=between(.19,.77);
        const a=p(x,-.15,z),b=p(x+between(-.109,.133),size,z-.138);
        stalk('#455333',a,b,.008,.003,5);
        for(let k=0;k<6;k++){
          const rad=rand()*.19+.086,start=a.clone().lerp(b,.23+.12*k);
          leaf(start,start.clone().add(p(rad*Math.sin(k*2.34),.143,rad*Math.cos(k*2.34))),.052,between(-.76,.79),.052);
        }
        if(rand()>.38)flower(b,false);
      }
      for(let i=0;i<(compact?19:31);i++){
        const x=side*between(2.74,4.59),depth=face*between(.524,.925);
        spray(p(x,-.15,depth),p(between(-.433,.479),between(.83,1.97),face*between(-.034,.36)),true);
      }
    }
  }
  // A flower-heavy low bough hangs in the plane behind the crying
  // figure. Keep its tips behind her hair and clear of the lantern.
  for(let i=1;i<=8;i++){
    const next=p(2.65-i*.083,1.087+Math.sin(i*.258)*.624,.948+i*.019+.024*Math.cos(i*2));
    stalk('#654133',tip,next,.034-i*.0035,.03-i*.0035,7);
    for(const shift of [-1,1]){
      const shoot=next.clone().add(p(between(-.119,.115),between(.057,.162)*shift,between(-.119,.087)));
      stalk('#79553d',next,shoot,.009,.005,6);
      for(let j=0;j<4;j++){
        const offset=p(.066*Math.cos(i+1.71*j),.072*Math.sin(i+1.71*j),between(-.035,.062));
        const bud=shoot.clone().add(offset);
        stalk('#ab7062',shoot,bud,.003,.0017,4);
        flower(bud,j===0&&i%2===1,true);
      }
      for(let j=0;j<3;j++){
        const end=shoot.clone().add(p((j===0?-.14:.152),between(-.086,.093),between(-.072,.088)));
        leaf(shoot,end,.044,between(-1.11,1.13));
      }
    }
    tip=next;
  }
  for(let i=0;i<54;i++){
    const x=between(-1.51,2.18),z=between(.368,2.019);
    cup(pick(petal),p(x,.004,z),p(x+.05*Math.cos(i),.005,z+.05*Math.sin(i)),up,.017,.007);
  }
  return bake();
}
