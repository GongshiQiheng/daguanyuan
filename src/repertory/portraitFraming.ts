import type {Object3D} from 'three';
import type {Performance} from './director';
import {bedSeat} from './blocking';
import {floorPose,kneeFrame} from './floorPose';
import {compose,costume,ease,eyeHeight,type Frame,type PoseMark,type XYZ} from './staging';

export type PortraitAnchor={x:number;y:number;z:number};

// R3F poses the actor at priority -2, before the camera at -1. Read that
// pose directly, without retaining a GLB or smoothing across a time seek.
export function portraitJoint(scene:Object3D,id:string){
  return scene.children.find(child=>child.name==='player-'+id)?.getObjectByName(id+'_head');
}

/** Some shots have an independent portrait composition (e.g. a witness,
 * a lying patient or the pair exchanging money). Preserve those choices.
 * Reframe shots that would otherwise use the director's wide or prop view. */
export function tracksPortrait(p:Performance,authored:Frame|undefined){
  if(!authored)return true;
  return p.id==='original80.078.revisit/libation';
}

// A deterministic stand-in for the first frame before the rig is present.
// Use the same hinge, drop and forward travel as the robe and torso.
function beforePose(p:Performance,t:number,mark:PoseMark):PortraitAnchor{
  const actor=p.visible[0],id=actor.id;
  const y=eyeHeight(costume(p.scene,p.beat.id,id));
  const mode=floorPose(p,id);
  if(mode){
    const k=kneeFrame(mode,p.beat.id,t);
    const ahead=k.depth+y*Math.sin(k.lean);
    return {x:mark.x+Math.sin(mark.yaw)*ahead,z:mark.z+Math.cos(mark.yaw)*ahead,
      y:k.height+y*Math.cos(k.lean)-k.drop};
  }
  const seated=actor.cue==='sit'||bedSeat(p,id)||p.set==='peach'&&p.beat.id==='read';
  const drop=seated?.305:p.beat.id==='empty'?.312:p.beat.id==='open'?.22:0;
  return {x:mark.x,y:y-drop,z:mark.z};
}

function angleForCloseUp(p:Performance,t:number,mark:PoseMark){
  switch(p.id){
    case 'original80.001.revisit/moment':
    case 'original80.001.revisit/no-news':return 1.417;
    // See both halves of Daiyu's turn without placing the camera
    // behind Grandmother Jia, who is seated to her right.
    case 'original80.003.revisit/laughter':return 1.812;
    // Follow the street side of the door. At the cut Liu turns to the
    // porter, still clear of the return of the right leaf.
    case 'original80.006.into-town/moment':return .851;
    case 'original80.039.harvest/moment':
    case 'original80.006.into-town/dust':
    case 'original80.006.into-town/corner':return .855*mark.yaw;
    case 'original80.023.read-west/petals':return 2.08;
    // Cut on the passing rider rather than racing round Liu Xianglian,
    // keeping the lens on the near bank of the crossing.
    case 'original80.047.revisit/moment':return t<.542?1.822:4.417;
    // The two women turn to the water. Stay lake-side, outside their
    // shared sight line and clear of the other performer's silhouette.
    case 'original80.076.moon-poem/crane':return -2.012;
    case 'original80.076.moon-poem/water':return 2.012;
    // In the portrait lens stay inside the gate looking back at Baoyu.
    // His sister and the decorated door leaves are outside that axis.
    case 'original80.018.guide/lead':return .97;
    case 'original80.018.guide/lights':return 2.887;
    // Keep a clear diagonal between the two women as Daiyu turns.
    // The second angle looks along the path, then over Miaoyu's sleeve.
    case 'original80.076.miaoyu-arrives/voice':return 2.439;
    case 'original80.076.miaoyu-arrives/appear':return 1.733-1.372*ease(t,.245,.636);
    // Follow Jia Zheng in profile. Cut to the far side of the threshold
    // on Tanchun’s turn so the camera never swings through a door leaf.
    case 'cheng120.099.trust/moment':return .538-.776*ease(t,.563,.887);
    case 'cheng120.102.departure/moment':return t<.647?.891:2.612;
    case 'cheng120.112.revisit/moment':return 1.592;
    case 'cheng120.120.snowfield/moment':return 1.412;
    default:return Math.max(-1.12,Math.min(1.12,.602*mark.yaw));
  }
}

// Absorb small breathing and gait offsets without a history-dependent
// low-pass filter. Scrubbing backwards lands on the same composition.
function follow(guide:number,actual:number){
  const delta=actual-guide;
  return guide+Math.sign(delta)*Math.max(0,Math.abs(delta)-.035);
}

export function trackedPortrait(p:Performance,t:number,mark:PoseMark,head?:PortraitAnchor):Frame{
  const guide=beforePose(p,t,mark);
  const x=head?follow(guide.x,head.x):guide.x;
  const y=head?follow(guide.y,head.y):guide.y;
  const z=head?follow(guide.z,head.z):guide.z;
  // At the trellis Lingguan is looking down at her hairpin. Come down
  // to the soil on her side of the fence, then rise with her response.
  if(p.set==='roses'&&p.visible[0].id==='lingguan'){
    const rain=p.beat.id==='rain';
    const lift=rain?ease(t,.369,.756):0;
    const angle=.182+(rain?1.038*ease(t,.453,.834):0);
    const radius=1.143+.377*lift;
    return compose([x+Math.sin(angle)*radius,.109+.729*lift,z+Math.cos(angle)*radius],
      [x,y-.055-.027*lift,z],32);
  }
  if(p.id==='original80.074.search-chest/empty'){
    // Stay above the rising lid and on Qingwen’s side of the search
    // party. As the clothes hit the floor, lower the lens to her gaze.
    const release=ease(t,.311,.913);
    const angle=1.027-.604*release;
    return compose([x+Math.sin(angle)*1.943,y+1.295-1.113*release,z+Math.cos(angle)*1.943],
      [x,y-.059-.046*release,z],26);
  }
  if(p.id==='original80.066.revisit/salute'){
    // The clasped hands lead the bow. Move off their axis as the head
    // drops, without pointing the camera up through the ground.
    const bow=ease(1.373-y,.063,.772);
    const angle=1.157+.428*bow,radius=1.916-.951*bow;
    return compose([x+Math.sin(angle)*radius,Math.max(.083,y+.042-.574*bow),z+Math.cos(angle)*radius],
      [x,y-.087+.046*bow,z],28+6*bow);
  }
  const low=Math.min(1,Math.max(0,(1.29-y)*2.2));
  const angle=angleForCloseUp(p,t,mark);
  const radius=1.987+.188*low;
  const eye:XYZ=[x+Math.sin(angle)*radius,y+.063+.261*low,z+Math.cos(angle)*radius];
  return compose(eye,[x,y-.103+.019*low,z],27);
}
