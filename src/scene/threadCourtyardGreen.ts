import {Vector3} from 'three';
import {gardenInk} from './gardenInk';
import {gateBlossoms} from './gateBlossom';

export const vase=[-.93,-1.54] as const;
export const bananaPots=[[-2.11,-7.74],[2.15,-8.14]] as const;

// A cut spray echoes the poem in this imagined scene. The two plants
// sent by Jia Yun in chapter 37 do not move here from Yihongyuan.
export function courtyardPlants(low:boolean){
  const {between,blade,bud,limb,stalk,bake}=gardenInk(3740);
  const bloom=gateBlossoms(low);
  const p=(x:number,y:number,z:number)=>new Vector3(x,y,z);
  const [x,z]=vase;
  const stem=p(x,.624,z),fork=p(x+.006,.841,z-.012),crook=p(-1.057,1.14,z-.074);
  limb([stem,fork,crook,p(-.833,1.36,z+.025),p(-.741,1.532,z+.051)],
    [.024,.021,.014,.009,.0015],'#5f402e',7);
  const spray=(from:Vector3,to:Vector3,n:number)=>{
    const mid=from.clone().lerp(to,.54);
    mid.y-=.059;
    limb([from,mid,to],[.01,.006,.0014],'#734936',5);
    for(let i=0;i<7;i++){
      const a=2.399*i+n,t=i/7;
      const start=t<.5?from.clone().lerp(mid,t*2):mid.clone().lerp(to,t*2-1);
      const end=start.clone().add(p(.124*Math.cos(a),between(-.056,.073),.134*Math.sin(a)));
      blade(['#537844','#749449','#47603a'][i%3],start,end,.035,.022,.748*Math.cos(2*a),.55,low?3:5);
      if(i<3)continue;
      const axis=p(Math.cos(a),between(-.296,1.104),between(.3,1)).normalize();
      const flower=start.clone().addScaledVector(axis,.065);
      stalk('#986044',start,flower,.0038,.0017,4);
      if(i===3&&n%2===1){bud('#dea99b',flower,axis,.021,.028);continue}
      const side=axis.clone().cross(p(0,1,0)).normalize();
      bloom.flower(flower,axis,side,axis.clone().cross(side),i%2?'#fff5e3':'#fffcf5',between(.039,.055),a,!low);
    }
  };
  const tips=[
    p(-.308,1.272,z+.093),p(-.48,1.041,z-.181),p(-1.515,1.157,z+.07),
    p(-1.335,1.481,z-.07),p(-.968,1.707,z-.163),p(-.561,1.622,z+.169),
  ];
  tips.forEach((tip,i)=>spray(i<3?fork:i<5?crook:p(-.833,1.36,z+.025),tip,i));

  // Broad banana leaves cut across the light court through the arch.
  // The near and far crowns are unequal to keep a view into the hall.
  for(const [bx,bz] of bananaPots){
    const root=p(bx,.38,bz),left=bx<0;
    for(let i=0;i<12;i++){
      const a=i*2.398+(left?1.52:.03),r=i<8?1.53:1.17;
      const tip=p(bx+r*Math.cos(a),.63+.184*i+(left?.245:0),bz+r*Math.sin(a));
      const knee=root.clone().lerp(tip,.314);knee.y+=.686+.015*i;
      stalk('#67824a',root,knee,.048,.018,5);
      const tint=['#517646','#7d9951','#4d7445','#789254'][i%4];
      blade(tint,knee,tip,(i%3===0?.201:.256),.47+.09*Math.sin(a),.71*Math.cos(a),.52,low?6:9);
    }
  }
  for(let i=0;i<17;i++){
    const start=p(between(-1.44,1.44),.032,between(-2.67,-.714));
    const end=start.clone().add(p(.103*Math.cos(i),.002,.097*Math.sin(i)));
    blade(i%3===1?'#b0985b':'#ac743e',start,end,.027,.012,.13,.76,3);
  }
  return bloom.join(bake());
}
