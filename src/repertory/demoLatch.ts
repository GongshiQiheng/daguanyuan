import {Float32BufferAttribute,Quaternion,Vector3,type Mesh} from 'three';
import {boltAt} from './alternateDoor';
import {morph,type Rig} from './rig';
import {ease} from './staging';
import {placeWrist} from './visitBambooHands';

// Lower rear corner of bolt-cedar in gate.glb. Each hand bears the
// crossbar on the opposed thumb and steadies its back with four fingers.
const rear=-.156,bottom=1.0845;
const pitch=.205,below=.047,behind=.038;

export function prepareLatchGrip(hand:Mesh,wrist:number,side:string){
  const geo=hand.geometry,targets=geo.morphAttributes.position;
  if(!targets||!geo.morphTargetsRelative)return;
  const sign=side==='left'?-1:1;
  const p=geo.attributes.position;
  const lift=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  const c=Math.cos(pitch),s=Math.sin(pitch);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),d=wrist-p.getY(i);
    const thumb=ease(-sign*x,.01,.027)*ease(d,.017,.057)*(1-ease(z,-.017,-.005))*(1-ease(d,.103,.108));
    const distal=ease(d,.069,.134)*(1-thumb);
    // Splay about the centreline of each digit. Uniform scaling here
    // also widened the fingertips and hid the gaps in the oblique shot.
    const u=sign*x;
    const ray=-.025+.019*ease(u,-.018,-.012)+.017*ease(u,.001,.005)+.015*ease(u,.017,.021);
    const spread=sign*((.351*ray-.087*(u-ray))*distal-.013*thumb);
    // Project into the corner's y/z plane, turning the thumb under
    // the edge. Spread the shorter outer fingers a little further in.
    const y=c*d+s*z-below,depth=s*d-c*z-behind;
    const rot=1.067*thumb,cos=Math.cos(rot),sin=Math.sin(rot);
    const rise=(cos-1)*(y+.008)-sin*(depth+.014);
    const seat=(cos-1)*(depth+.014)+sin*(y+.008);
    let yy=y+rise;
    let zz=depth+seat+distal*(.002+.011*ease(sign*x,.009,.025));
    if(zz>-.009&&thumb>.45)yy=Math.min(yy,-.001-.008*(1-ease(zz,.005,.019)));
    else if(yy>-.01)zz=Math.min(zz,-.001-.012*(1-ease(yy,.011,.026)));
    const dy=yy-y,dz=zz-depth;
    lift.setXYZ(i,spread,-c*dy-s*dz,s*dy-c*dz);
  }
  lift.name='lift';
  geo.morphAttributes.position=[...targets,lift];
  hand.morphTargetDictionary={...hand.morphTargetDictionary,lift:targets.length};
  hand.morphTargetInfluences=[...(hand.morphTargetInfluences??[]),0];
}

export function playLatch(rig:Rig,unbolting:boolean,t:number){
  const hold=unbolting?1-ease(t,.422,.509):0;
  morph(rig.leftHand,'lift',hold);
  morph(rig.rightHand,'lift',hold);
  if(!hold)return;
  const bar=boltAt(t);
  // Bend slightly as the beam drops so neither arm has to stretch.
  // The legs and hem have already been planted for the current frame.
  const bend=ease(t,.273,.401)*hold;
  const drop=.239*bend;
  rig.body.position.y-=drop;
  rig.body.position.z-=.164*bend;
  rig.skirt.position.y+=drop;
  rig.skirt.scale.y-=drop/.922;
  const orientation=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI+pitch);
  for(const side of ['left','right'] as const){
    const sign=side==='left'?-1:1;
    rig[side+'Leg'].position.y+=drop;
    const approach=1-ease(t,.002,side==='left'?.104:.087);
    const wrist=new Vector3(sign*(.236-.026*approach),bottom+bar.y-below-.076*approach,rear+bar.z-behind-.058*approach);
    const pole=new Vector3(sign*.41,-1,-.25-.55*bend);
    placeWrist(rig,side,wrist,pole,orientation,hold);
    morph(rig[side+'Hand'],'grasp',(1-hold)*(bar.visible?.235:.384));
  }
}
