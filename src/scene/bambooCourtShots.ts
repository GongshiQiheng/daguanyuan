import type {Placement} from './sitePlacements';
import type {Vec3} from '../data/types';
import {between,ease} from '../repertory/staging';

// Stage coordinates in metres relative to the local GLB, with the front
// facing +Z. The west window is seen first at night and then again empty.
const threshold:Pick<Placement,'base'|'yaw'|'season'|'night'>={
  base:[0,.587,-3.82],yaw:0,season:'autumn',night:false,
};
export const bambooCourtShots:Record<string,Placement>={
  'original80.034.railing/moment':{
    base:[-4.103,.08,-2.965],yaw:0,season:'summer',night:true,
    eye:[-2.532,1.769,1.572],aim:[-3.691,1.092,-2.141],spread:.352,
  },
  'original80.048.rhyme/window':{
    ...threshold,eye:[-1.347,2.221,-.412],aim:[.066,1.78,-3.386],spread:.349,
  },
  'original80.048.rhyme/mishear':{
    ...threshold,eye:[-.696,2.116,-4.611],aim:[.496,1.789,-2.881],spread:.289,
  },
  'cheng120.087.revisit/moment':{
    base:[3.36,.08,-2.36],yaw:.412,season:'autumn',night:true,
    eye:[1.948,1.815,1.884],aim:[3.857,1.015,-1.177],spread:.327,
  },
  'cheng120.108.revisit/moment':{
    base:[-3.84,.08,-2.536],yaw:0,season:'autumn',night:true,
    eye:[-3.886,1.973,2.813],aim:[-3.443,1.131,-1.222],spread:.367,
  },
};

// Echo the stage cut: empty bamboo window, then the listeners' faces as
// the string breaks, then the path. The player remains out of sight.
export function listenFrame(phase:number,aspect:number){
  const frame=(eye:Vec3,aim:Vec3,spread:number)=>({eye,aim,
    vertical:Math.min(78,Math.max(43,2*Math.atan(spread/aspect)*180/Math.PI))});
  if(phase<.208){
    const open=bambooCourtShots['cheng120.087.revisit/moment'];
    return frame(open.eye,open.aim,open.spread!);
  }
  if(phase<.596){
    const listen=ease(phase,.246,.495);
    return frame([4.12-.064*listen,1.414,-3.291],[4.027-.087*listen,1.056,-1.21],.364);
  }
  const follow=between(phase,.609,.887,.122),remain=ease(phase,.766,.95);
  return frame([2.326,1.733,2.129],[3.876-.604*follow+.524*remain,1.08,-1.177],.355);
}
