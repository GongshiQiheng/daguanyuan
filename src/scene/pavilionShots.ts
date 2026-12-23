import type {Placement} from './sitePlacements';
import type {Vec3} from '../data/types';

// Keep a single mark for the footwork across all six cuts. Only move the
// eye. Positive Z is the approach, negative Z looks from inside the screen.
function shot(eye:Vec3,aim:Vec3,spread:number):Placement{
  return {base:[0,.6,1.1],yaw:0,eye,aim,spread,season:'spring',night:false};
}

export const pavilionShots:Record<string,Placement>={
  'original80.027.butterflies/chase':shot([3.19,2.856,1.578],[-.31,1.565,1.994],.341),
  'original80.027.butterflies/hear':shot([1.72,2.06,1.99],[-.13,1.748,1.63],.309),
  'original80.027.butterflies/open':shot([.378,2.115,-2.127],[.032,1.723,.699],.318),
  'original80.027.butterflies/pretend':shot([2.252,2.858,5.89],[.89,1.56,1.44],.38),
  'original80.027.butterflies/believe':shot([-.30,1.991,-2.085],[-.01,1.745,.374],.342),
  'original80.027.visitors/moment':shot([3.36,2.81,-7.728],[-.245,1.533,.13],.394),
};
