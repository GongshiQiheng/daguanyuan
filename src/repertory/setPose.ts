import {hasVisitObjects} from './visitObjects';
import * as THREE from 'three';
import {pulseCurtain} from './pulse';
import {boltAt} from './alternateDoor';
import {householdRoom} from './householdProps';
import {propState,type Performance} from './director';
import {chestTipping,chestLid,incenseLeft} from './movement';

// Bend only the free edge. The embroidered thread follows exactly the
// same displacement as its backing and the folded rim cannot leave the rail.
export function dryingCloths(group?:THREE.Object3D){
  const mesh=group?.getObjectByName('dried-cloth-silk');
  if(!(mesh instanceof THREE.Mesh))return;
  const g=mesh.geometry as THREE.BufferGeometry;
  const source=g.getAttribute('position');
  const out=source.clone() as THREE.BufferAttribute;
  out.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',out);
  const amp=new Float32Array(out.count),angle=new Float32Array(out.count);
  for(let i=0;i<out.count;i++){
    const depth=Math.max(0,1.267-source.getY(i));
    amp[i]=depth*depth*(source.getZ(i)>.269?.869:.48);
    angle[i]=source.getX(i)*3.91+depth*5.16;
  }
  let previous=-1;
  return (t:number)=>{
    if(t===previous)return;
    previous=t;
    for(let i=0;i<amp.length;i++){
      if(!amp[i])continue;
      const flow=.59+.348*Math.sin(18.03*t-angle[i])+.181*Math.sin(26.66*t+angle[i]);
      const sail=amp[i]*flow;
      out.setXYZ(i,source.getX(i)+sail*.212,source.getY(i)+sail*flow*.124,source.getZ(i)+sail);
    }
    out.needsUpdate=true;
  };
}

// Use one set of absolute transforms for live playback and sight-line checks.
// No action is reversed in time when a reader scrubs across the gate or chest.
export function prepareSetPose(model:THREE.Object3D){
  const parts = Object.fromEntries(['bolt','gate_left','gate_right','shutter','chest_lid','lockbox','folds','supper','incense','desk','paperwork','brush_rest','timer','poetry','case','divider','palanquin','blind','screen','gauze','pillow','dried-cloth'].map(id=>[id,model.getObjectByName(id)]));
  const liftHem=pulseCurtain(parts.gauze);
  const breeze=dryingCloths(parts['dried-cloth']);
  const deskZ=parts.desk?.position.z??0;
  return (score:Performance,t:number)=>{
    const state = propState(score,t);
    if(parts.bolt){
      const motion=score.id==='original80.026.closed-door/if-unbolt'?boltAt(t):undefined;
      parts.bolt.visible=motion?motion.visible:state.gate===0;
      parts.bolt.position.set(0,motion?.y??0,motion?.z??0);
    }
    if(parts.gate_left)parts.gate_left.rotation.y=state.gate*1.41;
    if(parts.gate_right)parts.gate_right.rotation.y=-state.gate*1.41;
    if(parts.shutter)parts.shutter.rotation.x=-state.window*1.30;
    const search = score.scene.id.includes('search-') || score.scene.id.includes('107.revisit');
    const tilt=score.beat.id==='empty'?chestTipping(t):{angle:0,depth:0,lift:0};
    const pivot=new THREE.Vector3(0,.37,.712);
    const axis=new THREE.Vector3(1,0,0);
    const placeCase=(o:THREE.Object3D,start:THREE.Vector3)=>{
      o.visible=search;
      o.position.copy(start).sub(pivot).applyAxisAngle(axis,tilt.angle).add(pivot);
      o.position.y+=tilt.lift;o.position.z+=tilt.depth;
      o.rotation.x=tilt.angle;
    };
    if(parts.chest_lid){
      const cover=parts.chest_lid;
      const pose=chestLid(score.beat.id==='open'?t:state.chest);
      cover.visible=search;
      cover.rotation.set(0,0,pose.tilt);
      cover.position.set(0,-.059,-.282).applyQuaternion(cover.quaternion);
      cover.position.x+=pose.x;cover.position.y+=pose.y;cover.position.z+=pose.z;
    }
    if(parts.lockbox)placeCase(parts.lockbox,new THREE.Vector3());
    if(parts.folds)parts.folds.visible=search&&score.scene.id!=='original80.074.search-chest';
    if(parts.supper)parts.supper.visible=/banquet|feast|flower-lots|105\.revisit|054\.revisit|075\.rice/.test(score.scene.id);
    const code=score.scene.id.split('.').slice(1).join('.');
    if(parts.pillow)parts.pillow.position.set(code==='113.entrust'?.19:0,code==='113.entrust'?.044:0,code==='113.entrust'?.084:0);
    if(parts['dried-cloth']){
      parts['dried-cloth'].visible=code==='034.railing';
      if(code==='034.railing')breeze?.(t);
    }
    if(parts.gauze){
      parts.gauze.visible=code==='051.revisit';
      if(parts.gauze.visible)liftHem?.(t);
    }
    if(parts.screen)parts.screen.visible=code==='051.revisit';
    if(parts.blind)parts.blind.visible=code!=='003.arrival';
    if(parts.palanquin){
      const y=code==='003.arrival'?.036*Math.sin(t*19):0;
      parts.palanquin.position.set(code==='065.ceremony'?-1.52:code==='104.revisit'?.847:code==='015.revisit'?-1.674:0,y,code==='003.arrival'?0:code==='065.ceremony'?-1.4:-1.118);
      if(parts.blind)parts.blind.position.copy(parts.palanquin.position);
    }
    const openFloor=hasVisitObjects(score)||[
      '048.picture','050.urge','075.round','076.flute',
      '016.revisit','053.revisit','081.revisit','115.revisit',
      '001.revisit','006.into-town','006.revisit','039.harvest','074.confirmation','023.moving-in','039.revisit','066.revisit','078.flower-spirit',
      '079.match','003.revisit','003.first-meeting','006.gift','007.revisit','007.forgotten',
      '032.confidant','033.summons','067.questioning','074.pouch','096.switch','008.revisit',
      '066.swords','066.return-gift','095.revisit','103.revisit','036.revisit','040.painting',
      '025.lamp','040.window-gauze','045.swallows','045.revisit','045.delivery','049.revisit',
      '049.snow-gathering','049.invitation','050.plum','050.brazier','050.snow-poem','050.snow-hill'].includes(code);
    const room=householdRoom(score);
    const desk=(!room||room==='chair')&&(score.set!=='boat'||score.beat.id==='letter')&&!openFloor&&!search&&!parts.supper?.visible&&!['tanchun-protest','031.revisit','114.revisit','065.revisit'].some(end=>score.scene.id.endsWith(end));
    const writing=score.visible.some(a=>a.cue==='write');
    if(parts.desk){
      parts.desk.visible=desk;
      parts.desk.position.z=deskZ-(room==='chair'?1.70:0);
    }
    if(parts.paperwork)parts.paperwork.visible=desk&&!writing&&!room;
    if(parts.brush_rest)parts.brush_rest.visible=desk&&!writing&&!room;
    if(parts.timer){
      parts.timer.visible=score.scene.id.endsWith('poetry-club')&&score.scene.beats.indexOf(score.beat)>2;
      parts.timer.scale.y=incenseLeft(score,t);
    }
    if(parts.poetry)parts.poetry.visible=score.scene.id.endsWith('poetry-club');
  };
}
