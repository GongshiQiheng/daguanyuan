import {clamp,ease,type XYZ} from '../repertory/staging';
import {randomAt} from '../repertory/poetryActions';
import {fallHands} from '../repertory/demoFall';

// Keep the instant and position of each release reproducible, including
// when the player rewinds to the other side of the hill. The horizontal
// velocity damps faster than gravity, with a small tumbling drift.
export function scatter(t:number,i:number):XYZ{
  const a=randomAt(9*i),b=randomAt(9*i+1),c=randomAt(9*i+2),d=randomAt(9*i+3);
  const letGo=.418+.121*a;
  const {center,yaw,pouring}=fallHands(Math.min(letGo,t));
  const x=.31*(b-.5),z=.17*(c-.5)+.043*pouring;
  const u=clamp((t-letGo)/(.159+.139*d)),air=Math.sin(Math.PI*u);
  const drift=(1-Math.exp(-u*3.3))*.89;
  const level=center[1]-.048+.029*d+.018*a;
  const path=1.32*(b-.45)+.427*(a-.5);
  const dist=.43+.78*c;
  return [center[0]+x*Math.cos(yaw)+z*Math.sin(yaw)+path*drift+.09*air*Math.sin(15*u+i),
    level*(1-u*u)+(.012+.008*a)*u*u+(.08+.055*b)*air,
    center[2]+z*Math.cos(yaw)-x*Math.sin(yaw)+dist*drift+.061*air*Math.sin(8*u+27*c)+.079*ease(u,.81,.98)];
}
