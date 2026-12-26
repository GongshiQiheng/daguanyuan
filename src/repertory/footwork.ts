import {Quaternion,Vector3,type Object3D} from 'three';
import {bedSeat,inSedan,lyingDown} from './blocking';
import type {RepertoryActor} from './data';
import {actorMark,type Performance} from './director';
import {floorPose} from './floorPose';
import {indoorStep} from './indoorPose';
import {foldedLegs,sits} from './movement';
import type {Rig} from './rig';
import {isSaved} from './sceneSource';
import {clamp,mix,type PoseMark} from './staging';
import {attachGaiter,bendGaiter} from './walkingCloth';

type Place=Pick<PoseMark,'x'|'z'|'yaw'>;
type Plant=Place & {width:number};
type Walk={start:number;end:number;distance:number[];plants:Plant[];lead:number};
const routes=new WeakMap<Performance,Map<string,Walk[]>>();
const rest=new WeakMap<Object3D,Vector3>();
const samples=144;
const scripted:Walk[]=[];
const support=.041;

function between(a:Place,b:Place,u:number):Place {
  return {x:mix(a.x,b.x,u),z:mix(a.z,b.z,u),yaw:mix(a.yaw,b.yaw,u)};
}

function lateral(a:Place,b:Place){
  const heading=(a.yaw+b.yaw)*.5;
  return (b.x-a.x)*Math.cos(heading)-(b.z-a.z)*Math.sin(heading);
}

// A step covers less ground sideways or during a pivot. Pick alternating
// contacts in stage space, starting and finishing with both feet down.
function segment(path:Place[],arc:number[],start:number,end:number,size:number):Walk {
  const length=arc[end]-arc[start],count=Math.ceil(length);
  const distance=arc.slice(start,end+1).map(d=>(d-arc[start])*count/length);
  const plants:Plant[]=[];
  for(let i=0,j=1;i<=count;i++){
    while(j<distance.length-1&&distance[j]<i)j++;
    const u=(i-distance[j-1])/(distance[j]-distance[j-1]);
    plants.push({...between(path[start+j-1],path[start+j],u),width:.08*size});
  }
  const lead=lateral(plants[0],plants[1])+.12*size*(plants[1].yaw-plants[0].yaw)<0?-1:1;
  // Give the trailing foot room to close without treading on the leading
  // shoe. Only widen intermediate contacts, never the two rest poses.
  for(let i=1;i<=count;i++){
    const a=plants[i-1],b=plants[i],side=i%2?lead:-lead;
    const turn=(b.yaw-a.yaw)*.5;
    const gap=(a.width+b.width)*Math.cos(turn)+side*(lateral(a,b)+.12*size*Math.sin(turn));
    const needed=.098*size+.166*size*Math.abs(Math.sin(turn))-gap;
    if(needed<=0)continue;
    const extra=needed/(i>1&&i<count?2:1);
    if(i>1)a.width=Math.min(.14*size,a.width+extra);
    if(i<count)b.width=Math.min(.14*size,b.width+extra);
  }
  return {start,end,distance,plants,lead};
}

// Sample the actual blocking once per beat, not per frame. A WeakMap keeps
// the tables scoped to the shot and holds no scene graph or geometry.
function plan(p:Performance,a:RepertoryActor,size:number) {
  const mode=floorPose(p,a.id);
  if(!indoorStep(mode)&&(isSaved(p.scene)||mode||sits(p,a)||foldedLegs(p,a)||lyingDown(p,a.id)||
    bedSeat(p,a.id)||inSedan(p)||p.set==='crossing'&&a.id==='xuepan'||
    ['slip','protest','laugh'].includes(p.beat.id)||p.scene.id.endsWith('.116.revisit')&&a.id==='yuanyang'))return scripted;
  const path:Place[]=[actorMark(p,a,0)],arc=[0];
  let travel=0,turn=0;
  for(let i=1;i<=samples;i++){
    const prev=path[i-1],next=actorMark(p,a,i/samples);
    const d=next.yaw-prev.yaw,angle=Math.atan2(Math.sin(d),Math.cos(d));
    const point={x:next.x,z:next.z,yaw:prev.yaw+angle};
    const step=Math.hypot(point.x-prev.x,point.z-prev.z);
    // A cut to a different mark (e.g. the sword insert) is not a stride.
    if(step>.14||Math.abs(angle)>.45)return scripted;
    // Xiren sidesteps with both hands carrying the lid. Let the trailing
    // foot close under her skirt before she opens the next step.
    const cost=Math.max(step/.27,Math.abs(lateral(prev,point))/(mode==='liftLid'?.18:.10))/size+Math.abs(angle)/.8;
    arc.push(arc[i-1]+cost);
    path.push(point);
    travel+=step;turn+=Math.abs(angle);
  }
  if(travel<.09*size&&turn<1.3)return [];
  const walks:Walk[]=[];
  for(let i=0;i<samples;){
    if(arc[i]===arc[i+1]){i++;continue}
    const start=i;
    while(i<samples&&arc[i]!==arc[i+1])i++;
    if(arc[i]-arc[start]>.035)walks.push(segment(path,arc,start,i,size));
  }
  return walks;
}

function route(p:Performance,a:RepertoryActor,rig:Rig){
  let byActor=routes.get(p);
  if(!byActor){byActor=new Map();routes.set(p,byActor)}
  let walks=byActor.get(a.id);
  if(!walks){
    const size=(rest.get(rig.leftLeg)??rig.leftLeg.position).y*(rig.body.parent?.scale.y??1)/.66;
    walks=plan(p,a,size);
    byActor.set(a.id,walks);
  }
  return walks;
}

export function prepareFootwork(rig:Rig,p:Performance,a:RepertoryActor) {
  if(!rig.leftLeg||!rig.rightLeg||!route(p,a,rig).length)return;
  const legs=[rig.leftLeg,rig.rightLeg];
  if(!legs.some(leg=>leg.children.some(child=>'isMesh' in child)))return;
  const detach=legs.map(leg=>attachGaiter(leg,(rest.get(leg)??leg.position).y));
  return ()=>{for(const release of detach)release()};
}

function footAt(p:Place,offset:number):Place {
  return {x:p.x+offset*Math.cos(p.yaw),z:p.z-offset*Math.sin(p.yaw),yaw:p.yaw};
}

// Short double-support interval on either side of each handover. Ease
// into a constant swing speed rather than snapping the toe at mid-stride.
function swingAt(u:number,k:number,last:number) {
  const start=Math.max(0,k-.5),end=Math.min(last,k+.5);
  const progress=clamp((u-start-support)/(end-start-2*support));
  const ramp=.23,x=Math.min(progress,1-progress);
  const f=(x<ramp?.5*x*x/ramp:x-.5*ramp)/(1-ramp);
  return progress<.5?f:1-f;
}

type Footfall={at:number;x:number;z:number;side:number;distance:number;pivot:boolean};
const landings=new WeakMap<Walk[],readonly Footfall[]>();

/** Invert the sampled arc at the end of each swing, including the short
 * closing step. Only consult routes already prepared for this exact shot.
 * An empty result means stationary. Undefined leaves a scripted gait or
 * an actor without a rig to the sound director's fallback. */
export function footfalls(p:Performance,id:string):readonly Footfall[]|undefined {
  const walks=routes.get(p)?.get(id);
  if(!walks||walks===scripted)return;
  const cached=landings.get(walks);
  if(cached)return cached;
  const events:Footfall[]=[];
  for(const {plants,lead,distance,start} of walks){
    const last=plants.length-1;
    for(let k=0,j=1;k<=last;k++){
      const finish=Math.min(last,k+.5)-support;
      while(j<distance.length-1&&distance[j]<finish)j++;
      const f=(finish-distance[j-1])/(distance[j]-distance[j-1]);
      const side=k%2?-lead:lead;
      const prev=plants[Math.max(0,k-1)],next=plants[Math.min(last,k+1)];
      const from=footAt(prev,side*prev.width),to=footAt(next,side*next.width);
      events.push({at:(start+j-1+f)/samples,x:to.x,z:to.z,side,
        distance:Math.hypot(to.x-from.x,to.z-from.z),
        pivot:Math.hypot(next.x-prev.x,next.z-prev.z)<.048});
    }
  }
  landings.set(walks,events);
  return events;
}

// The GLBs have one rigid shoe and gaiter per side. Rotate around the sole,
// not the high origin of the leg, then undo torso bob, yaw and lean locally.
function plant(leg:Object3D,base:Vector3,scale:number,inverse:Quaternion,rootY:number,
  mark:PoseMark,at:Place,lift:number,pitch:number){
  const c=Math.cos(mark.yaw),s=Math.sin(mark.yaw),dx=at.x-mark.x,dz=at.z-mark.z;
  leg.position.set((c*dx-s*dz)/scale,(lift-rootY)/scale,(s*dx+c*dz)/scale).applyQuaternion(inverse);
  leg.rotation.set(pitch,at.yaw-mark.yaw,0,'YXZ');
  leg.quaternion.premultiply(inverse);
  leg.position.add(new Vector3(0,base.y,0).applyQuaternion(leg.quaternion));
}

/** Fully reconstruct the leg transforms on seek, including after a walking
 * actor changes to a folded, mounted, or other independently directed pose. */
export function footwork(rig:Rig,p:Performance,a:RepertoryActor,t:number,mark:PoseMark,
  rootY:number,still:boolean){
  const {leftLeg,rightLeg,body,skirt}=rig;
  if(!leftLeg||!rightLeg)return;
  const freeHem=!!skirt?.children.length;
  if(freeHem){skirt.position.y=0;skirt.scale.y=1}
  for(const leg of [leftLeg,rightLeg]){
    const initial=rest.get(leg);
    if(initial)leg.position.copy(initial);
    else rest.set(leg,leg.position.clone());
    leg.rotation.set(0,0,0,'XYZ');
  }
  const walks=route(p,a,rig);
  if(!walks.length)return;
  const scale=body.parent?.scale.y??1;
  const size=leftLeg.position.y*scale/.66;
  const time=clamp(t)*samples;
  const walk=!still&&walks.find(w=>time>w.start&&time<w.end);
  const inverse=body.quaternion.clone().invert();
  const pivot=body.position.clone().applyQuaternion(inverse);
  let k=0,swing=0;
  if(walk){
    const frame=time-walk.start,i=Math.floor(frame);
    const u=mix(walk.distance[i],walk.distance[i+1],frame-i);
    k=Math.round(u);
    swing=swingAt(u,k,walk.plants.length-1);
  }
  for(const leg of [leftLeg,rightLeg]){
    const base=rest.get(leg)!,side=Math.sign(base.x);
    let at:Place,lift=0,pitch=0;
    if(walk){
      const {plants,lead}=walk;
      if((k%2?lead:-lead)===side)at=footAt(plants[k],side*plants[k].width);
      else{
        const prev=plants[Math.max(0,k-1)],next=plants[Math.min(plants.length-1,k+1)];
        const from=footAt(prev,side*prev.width),to=footAt(next,side*next.width);
        at=between(from,to,swing);
        const envelope=4*swing*(1-swing);
        const length=Math.hypot(to.x-from.x,to.z-from.z)/size;
        // The fitted multi-panel dresses have a much lower hem sewn
        // into the upper garment. They take shallow, gliding steps.
        lift=size*envelope*Math.min(freeHem?.024:.012,.095*length);
        pitch=lift/size*(1-2*swing)*5;
        // Raise only a separate skirt. Keep its waist at the exported
        // 59% of stature, with no effect on the coat or hand anchors.
        if(freeHem){
          skirt.position.y=lift/scale;
          skirt.scale.y=1-lift/(size*1.70*.59);
        }
      }
    }else at=footAt(mark,base.x*scale);
    plant(leg,base,scale,inverse,rootY,mark,at,lift,pitch);
    bendGaiter(leg,base);
    leg.position.sub(pivot);
  }
  return true;
}
