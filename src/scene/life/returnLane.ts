import {DoubleSide,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {gateBlossoms,orchardFinish} from '../gateBlossom';
import {gardenInk} from '../gardenInk';

// A return view from inside the threshold. Only built with the leaves ajar.
// Leave the existing stone path clear between the gate and the planting bed.
export function returnLane(low:boolean){
  const {blade,stalk,stone,limb,bake,rand,between}=gardenInk(261078);
  const buds=gateBlossoms(low),p=(x:number,y:number,z:number)=>new Vector3(x,y,z);
  const up=p(0,1,0),leaf=['#304d35','#638056','#95a151','#556d38','#456552'];
  const pick=(set:string[])=>set[Math.floor(rand()*set.length)];
  for(let i=0;i<17;i++){
    const x=i*.214-1.8,z=2.86+.34*Math.cos(i*.56)+between(-.12,.12);
    stone(pick(['#646655','#737365','#718072','#5c665f']),x,0,z,between(.14,.39),between(.25,.61),
      between(.22,.37),rand()*3.14,low?6:8);
    for(let j=0;j<(low?5:10);j++){
      const at=p(x+between(-.17,.17),-.14,z-.30+rand()*.22);
      const end=at.clone().add(p(between(-.26,.26),between(.36,.83),between(-.24,.24)));
      blade(pick(leaf),at,end,between(.016,.052),.19,between(-1,1),.35,low?3:4);
    }
  }
  const main=[p(1.42,-.31,3.67),p(1.07,.47,3.69),p(.96,.83,3.61),p(.63,1.142,3.51),
    p(.323,1.26,3.53),p(.049,1.527,3.62),p(-.476,1.748,3.548)];
  limb(main,[.176,.14,.094,.067,.041,.026,.011],'#493526',8);
  for(let i=0;i<14;i++){
    const branch=i<7?main[Math.min(5,i+1)]:p(between(-1.79,.136),-.19,3.16+rand()*.344);
    const end=i<7?branch.clone().add(p(between(-.63,.24),between(.126,.55),between(-.49,-.16))):
      branch.clone().add(p(between(-.48,.38),between(.766,1.484),between(-.37,.25)));
    const fork=branch.clone().lerp(end,.53).add(p(-.124,.05,.04));
    limb([branch,fork,end],[.018,.01,.004],'#6a4634',5);
    for(let j=0;j<6;j++){
      const base=fork.clone().lerp(end,j*.157),side=j%2?1:-1;
      const tip=base.clone().add(p(side*between(.118,.273),between(-.075,.184),between(-.16,.21)));
      blade(pick(leaf),base,tip,between(.029,.076),.047,side*.65,.53,low?3:4);
      if(j%2||low&&j===2)continue;
      const at=base.clone().add(p(side*between(-.136,.141),between(.019,.159),-.074-rand()*.134));
      stalk('#775633',base,at,.005,.003,4);
      const axis=p(between(-.7,.7),between(.12,1),-1).normalize(),a=axis.clone().cross(up).normalize();
      buds.flower(at,axis,a,axis.clone().cross(a),pick(['#faac9e','#fee4d7','#e47b83','#ffc2bd']),between(.049,.091),i+j,false);
    }
  }
  // A clump of slender canes breaks the distant horizon in the open gap.
  // Keep a band of daylight above the flowers and below the canopy.
  for(let j=0;j<14;j++){
    const start=p(between(-2,1.6),-.32,4.46+rand()*.53),lean=between(-.52,.58);
    const span=between(1.92,3.14),mid=start.clone().add(p(lean*.4,span*.46,0)),end=start.clone().add(p(lean,span,.147));
    limb([start,mid,end],[.025,.021,.009],pick(['#5d7041','#778247','#4e633b']),5);
    for(let k=0;k<3;k++){
      const tip=mid.clone().lerp(end,between(.06,.88)),s=k%2===j%2?-1:1;
      const off=tip.clone().add(p(.31*s,.193,-.12));
      stalk('#52613a',tip,off,.01,.003,4);
      for(let q=0;q<(low?5:8);q++){
        const root=tip.clone().lerp(off,q/8);
        blade(pick(leaf),root,root.clone().add(p(s*between(.15,.461),between(-.27,.17),between(-.37,.12))),
          between(.024,.057),.061,between(-.9,.9),.49,3);
      }
    }
  }
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.93});
  material.onBeforeCompile=orchardFinish;
  const mesh=new Mesh(buds.join(bake()),material);
  mesh.name='gate-flowered-path';
  return mesh;
}
