import {Group,Mesh,type Material,type Object3D} from 'three';
import {petal} from './keepsakes.ts';
import {Surface,clamp,line,paint,pebble,seeds,smooth,stem,tau,vec,wash,type Paint,type Side,type V} from './surface.ts';

type Species='balsam'|'red';
export type HillEvidence={
  beat?:string;
  gathered?:readonly string[];
  focus?:string;
  placed?:boolean;
};

const mark=vec(1.03,0,-1.02);
const balsam=vec(-.83,0,.58),scarlet=vec(-.29,0,.74);

/** Balsam is asymmetric: a hood, two larger side petals and a curved spur.
 * The deeper pomegranate cup has a ring of slender golden stamens. */
function flower(dst:Surface,at:V,spin:number,r:number,species:Species,random:()=>number,full:boolean){
  const red=species==='red';
  const col=red?wash(0xca311c,0xf45924,random()):wash(0xb94273,0xffc1d6,random());
  const center=at.clone().add(vec(0,.29*r,0));
  const count=red?7:5;
  for(let i=0;i<count;i++){
    const a=spin+tau*i/count;
    const scale=red?.73+.46*random():[1.16,1.06,.89,.89,1.06][i];
    const radius=r*scale;
    const origin=center.clone().add(vec(.51*radius*Math.cos(a),.037*r,.51*radius*Math.sin(a)));
    const shade=red?col.clone().multiplyScalar(.84+.35*random()):col.clone().lerp(paint(0xfff2e1),i===0?.55:.067+.21*random());
    petal(dst,origin,a,radius,shade,red?.84+.41*random():[.97,.57,.29,.24,.61][i]);
    if(!red||i%2===0)petal(dst,origin,a-.35,radius*.75,shade.clone().multiplyScalar(1.22),.88+random()*.42);
  }
  const color=paint(red?0xffac3d:0xffefd2);
  const h=center.clone().add(vec(0,.27*r,0));
  pebble(dst,h,r*.34,r*.29,r*.34,color,.067,6,3);
  if(red&&full){
    for(let i=0;i<12;i++){
      const a=spin+tau*i/12;
      const tip=h.clone().add(vec(r*.72*Math.cos(a),r*(.31+random()*.22),r*.72*Math.sin(a)));
      line(dst,h,tip,.00066,0xf1bc58,3,.00038);
      pebble(dst,tip,.00134,.00197,.00134,color,.11,4,2);
    }
  }
  if(!red){
    const tail=at.clone().add(vec(-Math.cos(spin)*r*1.82,r*.054,-Math.sin(spin)*r*1.82));
    stem(dst,[[center,r*.13],[tail,r*.099],[tail.clone().add(vec(-r*.38,r*.31,0)),r*.038]],col,5);
  }
}

// Each leaf has a creased midrib and five pairs of veins. Use the same
// anchors when the player comes back so the empty imprint stays recognisable.
function newLeaf(dst:Surface,base:V,a:number,w:number,c:Paint){
  const pos=(f:number,u:number)=>{
    const d=(2*f-1)*w;
    const v=(.496*u+.055*Math.sin(3*f))*w*Math.max(.018,Math.sin(f*Math.PI))**.86;
    const h=w*(.034*Math.sin(5*f)+.048*u*u)+w*(.063*f**6+.013);
    return vec(base.x+d*Math.cos(a)-v*Math.sin(a),base.y+h,base.z+d*Math.sin(a)+v*Math.cos(a));
  };
  for(let i=0;i<=28;i++){
    const t=i/28;
    let row=0;
    for(let k=0;k<=8;k++){
      const v=k/4-1;
      const color=c.clone().multiplyScalar(.91+.16*Math.abs(v)+.084*Math.cos(42*t-6.5*Math.abs(v)));
      const j=dst.attr(pos(t,v),color);if(!k)row=j;
    }
    if(i)dst.band(row,9);
  }
  const highlight=paint(0xc0c680);
  stem(dst,Array.from({length:17},(_,i)=>[pos(i/16,0).add(vec(0,.001,0)),.002-.000083*i]),highlight,4);
  for(let b=0;b<5;b++)for(const sign of [-1,1]){
    const f=.038+.149*b;
    stem(dst,Array.from({length:6},(_,i)=>{
      const u=i/5;
      return [pos(f+u*.219,u*.906*sign).add(vec(0,.00094,0)),.00083-.000092*i];
    }),highlight,3);
  }
}
function bunch(batch:Surface,species:Species,full:boolean,compact:boolean){
  const random=seeds(species==='red'?139:523);
  const red=species==='red';
  const spread=compact?.079:.187;
  for(let j=0;j<(full?49:28);j++){
    const a=random()*tau,rad=spread*random()**.57;
    const p=vec(rad*Math.cos(a),.007+random()*.009,.763*rad*Math.sin(a));
    const pigment=red?wash(0xe34123,0xff7563,random()):wash(0xdb4884,0xffcfdf,random());
    petal(batch,p,random()*tau,.013+random()*.018,pigment,.31+random()*.38);
  }
  for(let i=0;i<(full?13:8);i++){
    const a=(i+.2)*2.399,rad=spread*Math.sqrt(i/(full?13:8))*.87;
    const p=vec(rad*Math.cos(a),.009+.011*(1-rad/spread),rad*.78*Math.sin(a));
    flower(batch,p,a,.014+.014*random(),species,random,full);
  }
}
function hem(dst:Surface){
  for(let j=0;j<=16;j++){
    const v=j/8-1;let row=0;
    for(let i=0;i<=20;i++){
      const u=i/10-1;
      const waves=.008*Math.cos(13*u)+.004*Math.cos(v*24-5*u);
      const point=vec(u*.243*(1-.12*v*v),-.014+.036*(u*u+v*v)+waves,.188*v);
      const border=i===0||i===20||j===0||j===16;
      const col=paint(border?0xd6a059:0xa12e36).multiplyScalar(.92+waves*7);
      const n=dst.attr(point,col);if(i===0)row=n;
    }
    if(j)dst.band(row,21);
  }
}

function attach(parent:Object3D,name:string,batch:Surface,material:Material,full:boolean){
  const m=new Mesh(batch.geometry(name),material);
  m.name=name;
  m.castShadow=full;
  m.receiveShadow=full;
  parent.add(m);
  return m;
}

export function handProps(root:Group,mat:Material,side:Side,full:boolean){
  if(side==='bend')return;
  const back=side==='back';
  if(back){
    const leaves=new Surface();
    newLeaf(leaves,vec(-.047,.012,.019),.55,.196,paint(0x688445));
    newLeaf(leaves,vec(.049,.02,.014),-.51,.201,paint(0x83a644));
    const m=attach(root,'leaf-pair',leaves,mat,full);
    m.position.copy(mark);
    for(let i=0;i<2;i++){
      const part=new Surface();
      petal(part,vec(0,0,0),i+.51,.027,paint(i?0xef4822:0xf86837),.56);
      const flutter=attach(root,'lifted-'+i,part,mat,false);
      flutter.visible=false;
    }
  }
  for(const species of ['balsam','red'] as const){
    const group=new Group();
    group.name='bouquet-'+species;
    root.add(group);
    const flowers=new Surface();
    bunch(flowers,species,full,back);
    attach(group,'picked-'+species,flowers,mat,full);
    if(!back){
      const silk=new Surface();
      hem(silk);
      attach(group,'fold',silk,mat,false).visible=false;
    }
  }
}

export function pickups(){
  return {balsam:0,red:0};
}
export function evidenceAt(root:Group,side:Side,scene:HillEvidence,t:number,dt:number,pick:ReturnType<typeof pickups>,still:boolean){
  if(side==='bend')return;
  const {beat,focus,gathered,placed}=scene;
  const onGround=beat===undefined||['lost','passed','peace','late','petals'].includes(beat);
  const later=beat==='return-flowers';
  const given=!!placed||['scatter','rest','found-hill','gift-hill','return-flowers'].includes(beat??'');
  const back=side==='back';
  if(back){
    root.getObjectByName('leaf-pair')!.visible=given;
    for(let i=0;i<2;i++){
      const lift=root.getObjectByName('lifted-'+i)!;
      lift.visible=beat==='rest';
      if(!lift.visible)continue;
      const u=still?.43:smooth(.077+i*.14,.733+i*.17,t);
      const drift=Math.sin(u*Math.PI);
      lift.position.set(mark.x+.051-.26*u+.046*Math.sin(10*u+i),
        .061*(1-u)+.014+drift*(.241+i*.076),mark.z+.012+.121*u+.061*i);
      lift.rotation.set(drift*(4+u*9),i+u*13.2,drift*5.23);
    }
  }
  for(const species of ['balsam','red'] as const){
    const group=root.getObjectByName('bouquet-'+species)!;
    const red=species==='red',dir=red?1:-1;
    if(back){
      group.visible=given&&!later;
      const fall=beat==='scatter'&&!still;
      const u=fall?smooth(red?.21:.09,red?.65:.51,t):1;
      const h=1-u*u;
      group.position.set(mark.x+.058*dir-.342*(1-u),
        .031+.018*(1-u)+.52*h+.032*Math.sin(u*Math.PI),
        mark.z+.025*dir+.346*(1-u));
      group.rotation.set(-.23*(1-u),.58*dir*h,.27*h*dir);
      continue;
    }
    const raised=gathered?.includes(species)&&focus!==species&&!(red&&focus==='pomegranate');
    const u=still?Number(!!raised):raised?clamp(pick[species]+Math.min(dt,.079)/.89):0;
    pick[species]=u;
    const lifting=smooth(.09,.98,u),gather=smooth(0,.54,u);
    const center=red?scarlet:balsam;
    group.visible=onGround&&u<1;
    group.position.set(center.x-dir*.13*gather-.1*lifting,center.y+1.38*lifting,center.z+.38*lifting);
    group.rotation.set(-.19*lifting,.16*dir*lifting,.12*dir*Math.sin(Math.PI*u));
    group.scale.set(1-.31*gather,1,1-.28*gather);
    const fold=group.getObjectByName('fold')!;
    fold.visible=u>0&&u<1;
    fold.position.y=-.042*(1-gather);
    fold.scale.y=.68+gather;
  }
}
