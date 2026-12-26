import {MathUtils,Matrix4,Quaternion,Vector3} from 'three';
import {manner} from './actorDelivery';
import {morph,type Rig} from './rig';
import type {XYZ} from './staging';
import {placeWrist} from './visitBambooHands';

// Distances from the shoulder line to the wrist, before the actor's own
// height scale. Reserve these poses for empty hands on a standing actor.
type Sleeves={lower:XYZ;upper:XYZ;raised:XYZ;direction:XYZ};
const close:Sleeves={
  lower:[-.084,-.311,.197],upper:[.086,-.221,.263],
  raised:[.123,-.139,.232],direction:[-.69,.68,.22],
};
const quiet:Sleeves={
  lower:[-.115,-.339,.211],upper:[.096,-.264,.291],
  raised:[.154,-.209,.311],direction:[-.79,.27,.59],
};
const open:Sleeves={
  lower:[-.136,-.376,.201],upper:[.116,-.278,.288],
  raised:[.205,-.18,.338],direction:[-.42,.23,.87],
};
const command:Sleeves={
  lower:[-.094,-.294,.196],upper:[.093,-.208,.269],
  raised:[.219,-.121,.315],direction:[-.55,.41,.73],
};
const parts:Record<string,Sleeves>={
  daiyu:close,baochai:quiet,baoyu:open,wangxifeng:command,
  tanchun:command,xiangyun:open,xiren:quiet,qingwen:command,pinger:quiet,
  xiaohong:close,zijuan:close,xueyan:quiet,liwan:quiet,yingchun:close,
  yuanyang:close,yinger:close,jiamu:quiet,wangfuren:quiet,
};

// No held papers, props or hand contacts in these standing replies.
export const speakingGestures=new Set([
  'original80.027.messenger/moment','original80.032.confidant/advice',
  'original80.037.poetry-club/gather','original80.040.granny-banquet/plan',
  'original80.055.allowance/moment','original80.074.search-bamboo/search',
  'cheng120.092.revisit/moment','cheng120.096.switch/idea','cheng120.100.revisit/moment',
]);

export function freeHands(rig:Rig,id:string,accent:number,breath:number,weight=1,lower=0){
  const part=parts[id];
  if(!part||weight<=0)return false;
  const note=manner(id);
  const shape=rig.body.getWorldQuaternion(new Quaternion());
  const lift=MathUtils.clamp(accent,0,1);
  for(const side of ['left','right'] as const){
    const left=side==='left',sign=left?-1:1;
    const slide=left?0:lift;
    const point=new Vector3(...(left?part.lower:part.upper));
    point.lerp(new Vector3(...part.raised),slide);
    if(!left&&lower)point.lerp(new Vector3(.214,-.463,.119),lower);
    // Swing out past the opposite fingers before coming back across.
    point.x+=.31*note.tilt+sign*(.048*Math.sin(Math.PI*slide)+.042*Math.sin(Math.PI*weight));
    point.y+=rig[side+'Arm'].position.y+.004*breath;
    const tip=left?new Vector3(.94,-.19,.32):new Vector3(-.93,-.27,.22);
    tip.lerp(new Vector3(...part.direction),slide);
    const palm=left?new Vector3(.26,.16,-1):new Vector3(-.23,-.48,-1);
    palm.lerp(part===close?new Vector3(-.43,.23,-1):new Vector3(-.61,.82,-.25),slide);
    if(!left&&lower){
      tip.lerp(new Vector3(-.115,-.976,.195),lower);
      palm.lerp(new Vector3(-1,.084,.26),lower);
    }
    // The GLB hand's origin is the elbow. Solve its actual wrist pivot
    // before aiming the fingers (-Y) and the palm (-Z) independently.
    const y=tip.normalize().negate(),z=palm.projectOnPlane(y).normalize().negate();
    const x=new Vector3().crossVectors(y,z);
    const pose=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).premultiply(shape);
    placeWrist(rig,side,rig.body.localToWorld(point),new Vector3(sign*.37,-1,-.27),pose,weight);
    morph(rig[side+'Hand'],'grasp',MathUtils.lerp(.25,(left?.336:.313)-.155*slide,weight));
  }
  return true;
}
