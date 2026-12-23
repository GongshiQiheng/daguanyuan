import {ease,type XYZ} from '../repertory/staging';
import {festivalView,lanternGate,roundTable,twoAirs} from '../repertory/festival';
import type {Placement} from './sitePlacements';

export const festivalShots:Record<string,Placement>={};

// The table stays entirely on the upper landing, even with the empty
// stools. The lanterns stand under the eaves, inside the gate piers.
for(const [id,beats] of [
  [lanternGate,['lead','lights']],
  [roundTable,['half','call','sprig']],
  [twoAirs,['request','listen','slower','tears']],
] as const){
  const gate=id===lanternGate,base:XYZ=gate?[0,.587,2.035]:[0,.587,-1.025];
  const local=([x,y,z]:XYZ):XYZ=>[x,y+base[1],z+base[2]];
  for(const b of beats){
    const {eye,aim}=festivalView(b,0,0,true);
    festivalShots[id+'/'+b]={base,yaw:0,eye:local(eye),aim:local(aim),season:gate?'winter':'autumn',night:true};
  }
}

export function festivalAngle(b:string,aspect:number,phase:number){
  const {eye,aim,fov}=festivalView(b,phase,1-ease(aspect,.49,1.31),true);
  const spread=b==='tears'?.186+.13*ease(phase,.531,.982):b==='sprig'||b==='call'?.261:b==='lights'?.432:.316;
  return {eye,aim,vertical:Math.min(86,Math.max(fov+3,2*Math.atan(spread/aspect)*180/Math.PI))};
}
