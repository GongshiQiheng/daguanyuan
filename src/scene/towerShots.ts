import type {Vec3} from '../data/types';
import type {Placement} from './sitePlacements';

// The last wide limestone tread is shared by both levels of detail. The
// paving below it sits at different heights in the two garden models.
function shot(eye:Vec3,aim:Vec3,spread:number):Placement{
  return {base:[0,.608,16.93],eye,aim,spread,yaw:0,night:false,season:'autumn'};
}

export const towerShots:Record<string,Placement>={
  'original80.040.tower/careful':shot([1.318,1.273,21.235],[.077,2.192,16.833],.392),
  'original80.040.tower/invite':shot([.089,1.979,20.294],[-.085,1.738,16.894],.398),
  'original80.040.tower/hand':shot([.632,1.848,19.362],[.369,1.608,16.677],.319),
};
