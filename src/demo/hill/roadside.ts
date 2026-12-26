import {tile} from './atlas.ts';
import {spray} from './grove.ts';
import {line,paint,pebble,seeds,smooth,stem,tau,vec,wash,type Knot,type Surface,type V} from './surface.ts';

/** Folded blades with their own midribs turn out towards the light.
 * The broad plantain and red crabapple recur in the courtyard scenes. */
function plantain(dst:Surface,p:V,size:number,full:boolean){
  const random=seeds(Math.round(Math.abs(p.x)*376));
  const heart=p.clone().add(vec(0,.43*size,0));
  line(dst,p,heart,.053*size,0x70804a,7,.041*size);
  for(let j=0;j<(full?10:7);j++){
    const a=j*2.4+random()*.3,u=vec(Math.cos(a),0,Math.sin(a)),v=vec(-u.z,0,u.x);
    const height=(1.42-.067*j)*size,r=(.42+.058*j)*size;
    const c=wash(0x4d7641,0x97ae4c,random());
    const segments=full?14:8,twist=(random()-.5)*.71;
    for(let k=0;k<=segments;k++){
      const t=k/segments;
      const ridge=heart.clone().addScaledVector(u,r*t).add(vec(0,t*height*(1.86-1.31*t+.047*k/segments),0));
      const w=(.014+.216*Math.sin(Math.PI*t)**.78)*size;
      const split=(k%5===3&&t>.43)?.74:1;
      const left=ridge.clone().addScaledVector(v,-w*split);
      const right=ridge.clone().addScaledVector(v,w);
      left.y+=w*(.547-t+twist*t);
      right.y+=w*(.531-t-twist*t)+Math.sin(t*18)*.013;
      const start=dst.attr(left,c.clone().multiplyScalar(.71+.22*t));
      dst.attr(ridge,c.clone().multiplyScalar(1.18));
      dst.attr(right,c.clone().multiplyScalar(.61+.31*t));
      if(k)dst.band(start,3);
    }
  }
}

function tree(wood:Surface,leaves:Surface,willow:boolean,full:boolean){
  const random=seeds(willow?4821:339);
  const side=willow?-1:1,root=willow?vec(-3.54,-.12,.04):vec(3.21,-.12,-.39);
  const at=(x:number,y:number,z:number)=>root.clone().add(vec(-side*x,y,z));
  const bark=willow?0x594c39:0x5a3728;
  const shaft:Knot[]=[[at(0,0,0),.29],[at(.05,.41,.05),.197],[at(.21,1.02,.143),.156],
    [at(.16,1.47,.06),.123],[at(-.01,1.9,-.074),.108],[at(.08,2.24,-.112),.086],
    [at(.42,2.66,-.14),.058],[at(.53,3.35,-.11),.041],[at(.92,3.87,-.28),.017]];
  stem(wood,shaft,paint(bark),full?13:9,.086);
  for(let i=0;i<7;i++){
    const a=i*2.4,x=Math.sin(a),z=Math.cos(a);
    stem(wood,[[at(.036,.58,.074),.115],[at(x*.25,.24,z*.21),.086],[at(x*.61,.12,z*.54),.052],
      [at(x*.84,.041,z*.79),.017]],paint(bark),6,.071);
  }
  // Branch tips point in screen-safe directions, leaving an arch of
  // sunlight in the opening and clear headroom above the acting marks.
  const limbs=[
    [4,1.18,3.19,-2.09],[6,2.62,3.71,-1.35],[6,2.31,3.29,.93],
    [5,-.78,3.21,-1.74],[7,-.67,4.09,.87],[4,.23,2.82,2.27],
    [3,-.146,2.46,-2.26],[7,1.18,4.43,1.39],[5,.74,3.63,-2.72],
  ];
  for(const [start,x,y,z] of limbs){
    const base=shaft[start][0],tip=at(x,y,z);
    const elbow=base.clone().lerp(tip,.36).add(vec(.053,.229,-.09));
    const wrist=elbow.clone().lerp(tip,.51).add(vec(-.11,.081,.069));
    const path:Knot[]=[[base,.073],[elbow,.051],[wrist,.029],[tip,.009]];
    stem(wood,path,wash(bark,0x776047,random()*.5),full?8:6,.076);
    const count=full?13:8;
    for(let i=0;i<count;i++){
      const t=(i+.35)/count;
      const knot=t>.52?wrist.clone().lerp(tip,(t-.52)/.48):elbow.clone().lerp(wrist,t/.52);
      const a=2.409*i+z,length=.27+random()*.43;
      const end=knot.clone().add(vec(Math.sin(a)*length,.025+random()*.43,Math.cos(a)*length));
      const mid=knot.clone().lerp(end,.48).add(vec(.023,.142,.028));
      const tint=wash(0x564533,0x8c7554,random());
      stem(wood,[[knot,.014],[mid,.01],[end,.004]],tint,full?5:4,.041);
      const qty=full?5:3;
      for(let j=0;j<qty;j++){
        const q=mid.clone().lerp(end,(j+.42)/qty);
        const angle=random()*tau;
        const tone=wash(0xc6e2ae,0xfff5cc,random());
        if(willow){
          const low=Math.abs(q.x)<2.56?2.31:.68;
          const extent=Math.min((q.y-low)/2.26,.427+random()*.692);
          if(extent>.206)spray(leaves,q,extent,angle,(random()-.5)*.365,tile.willow,tone,1.24);
          if(j%2===0)spray(leaves,q,.36+random()*.47,angle+.52,(random()-.5)*.76,tile.tint,tone);
        }else{
          const pink=random()<.57;
          const color=pink?wash(0xff8b9c,0xffe4df,random()):tone;
          const branch=pink?tile.bloom:tile.leaf;
          spray(leaves,q,.203+random()*.344,angle,(random()-.5)*.933,branch,color,.89);
          if(pink&&j===1&&full)pebble(wood,q,.027,.03,.026,paint(0xc74242),.046,6,4);
        }
      }
    }
  }
}

function borders(dst:Surface,green:Surface,full:boolean){
  for(const side of [-1,1]){
    const random=seeds(6614+side);
    const margin=(z:number)=>{
      const narrow=smooth(-1.14,-3.84,z);
      return .38*narrow+side*(2.14-1.07*narrow);
    };
    const ground=(z:number,width:number)=>{
      const x=margin(z)+width*side;
      const y=Math.min(1,width*1.51)*(.146+.065*Math.sin(z*3)+.121*Math.cos(4*width+z));
      return vec(x,y-.023,z);
    };
    const segments=full?63:41;
    for(let i=0;i<=segments;i++){
      let start=0;
      for(let j=0;j<=12;j++){
        const p=ground(-3.91+i*9.26/segments,j*.23);
        const id=dst.attr(p,wash(0x606031,0x9f9f4f,random()*.67));
        if(!j)start=id;
      }
      if(i)dst.band(start,13);
    }
    const stones=full?52:26;
    for(let i=0;i<stones;i++){
      const z=-3.43+random()*8.16,w=.191+random()*1.52;
      const p=ground(z,w);
      const size=Math.min(.162+random()*.465,w*.74);
      const tone=wash(0x4f5c4d,0x989577,random());
      pebble(dst,p,size,size*(.34+random()*.547),size*.63,tone,.168,full?9:6,full?5:3);
    }
    const sprays=full?485:261;
    for(let i=0;i<sprays;i++){
      const width=.167+random()*1.76,z=-3.76+random()*8.53;
      const p=ground(z,width);
      p.y-=.038;
      const size=Math.min(width*.87+.134,.236+random()*(width>.832?.773:.48));
      const bloom=Math.cos(z*4+width*3.7)>.41;
      const color=bloom?wash(0xffc8b0,0xffffeb,random()):wash(0xb7c799,0xfaf4ac,random());
      const species=bloom?(side<0?tile.white:tile.bloom):tile.fern;
      for(let k=0;k<2;k++)spray(green,p,size,random()*tau,(random()-.5)*.53,k===1&&i%2?species:tile.weed,color,.59);
    }
  }
}

export function roadside(dst:Surface,green:Surface,full:boolean){
  tree(dst,green,true,full);
  tree(dst,green,false,full);
  borders(dst,green,full);
  plantain(dst,vec(-.83,-.047,-5.35),1.31,full);
  plantain(dst,vec(2.49,-.03,-2.84),.94,full);
  plantain(dst,vec(-3.27,.02,-2.87),.73,full);
  const random=seeds(3298);
  // Cool leaves in the smaller through-windows and beyond the roofline.
  // Sprays stand behind the openings, so they have real parallax.
  for(let i=0;i<(full?560:372);i++){
    const left=i%3===0;
    const x=left?-5.66-random()*1.27:-6.15+random()*12.3;
    const z=left?-4.91+random()*10.4:-5.25-random()*1.26;
    const y=random()*3.74-.16;
    const p=vec(x,y,z);
    if(!left&&Math.abs(x-.38)<1.91)continue;
    const c=wash(0x6e8983,0xc7cf93,random());
    spray(green,p,.74+random()*1.37,random()*tau,random()*.52-.26,i%4?tile.leaf:tile.bamboo,c,.76);
  }
}
