import {existsSync} from 'node:fs';
import {BoxGeometry,DoubleSide,Euler,Group,Matrix4,Mesh,Ray,Vector3} from 'three';
import {expect,it} from 'vitest';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';
import {prepareFootwork} from '../src/repertory/footwork';
import {flowerLot} from '../src/repertory/movement';
import {fitPairCostume} from '../src/repertory/pairedCostume';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {rigOf} from '../src/repertory/rig';
import {costume} from '../src/repertory/staging';
import {variantDialogue} from '../src/repertory/variantDialogue';
import {variantFrame} from '../src/repertory/variantStage';
import {viewResources} from '../src/repertory/viewResources';
import {readModel,surface} from './siteActorFixture';
import {duets} from './variantFixture';

const rows=duets.flatMap(f=>f.shots.flatMap(p=>p.visible.map(actor=>({
  p,actor,look:costume(p.scene,p.beat.id,actor.id),
}))));
const models=[...new Set(rows.map(row=>row.look))].flatMap(look=>{
  const cuts=existsSync('public/models/characters-stream/'+look+'.glb')?[look,look+'-low']:[look+'-low'];
  return cuts.map(key=>({key,shots:rows.filter(row=>row.look===look)}));
});

it.each(models)('keeps hands clear of fitted silk and preserves the cached $key',async({key,shots})=>{
  const id=shots[0].actor.id,source=await readModel(key);
  const model=cloneActorRig(source),root=new Group().add(model),view=viewResources();
  const name=id+'_right_continuousSleeve';
  const original=(source.getObjectByName(name) as Mesh).geometry;
  const before=original.attributes.position.array.slice();
  view.prepare(model);
  fitPairCostume(model,id);
  const rig=rigOf(model,id);
  const parts=(side:'right'|'left')=>{
    const hand=rig[side+'Hand'] as Mesh;
    const wrist=rig[side+'Forearm'].userData.handAnchorY+.065;
    // The short heel of the palm belongs inside its own lining.
    const exposed=(i:number)=>hand.geometry.attributes.position.getY(i)<wrist-.042;
    const fingers=surface(hand,(a,b,c)=>exposed(a)&&exposed(b)&&exposed(c));
    const sleeve=surface(model.getObjectByName(id+'_'+side+'_continuousSleeve') as Mesh);
    return {hand:surface(hand),fingers,sleeve};
  };
  const l=parts('left'),r=parts('right');
  const surfaces=[l.hand,l.sleeve,l.fingers,r.hand,r.sleeve,r.fingers];
  const slip=new BoxGeometry(.068,.256,.009).translate(0,.066,0);
  try{
    for(const {p,actor} of shots){
      expect(variantDialogue(p,id)).toBeDefined();
      const release=prepareFootwork(rig,p,actor);
      try{
        for(const t of [0,.156,.175,.225,.37,.445,.5,.55,.7,.834,.892,1]){
          poseActor(rig,root,p,actor,t,t===.55,actorPhase(id),null,null);
          root.updateMatrixWorld(true);
          for(const part of surfaces)part.pose();
          if(!l.hand.touches(l.sleeve.g)||!r.hand.touches(r.sleeve.g))
            throw Error('Gap at wrist '+p.id+' '+t);
          if(l.fingers.touches(l.sleeve.g)||r.fingers.touches(r.sleeve.g)||
            l.hand.touches(r.sleeve.g)||r.hand.touches(l.sleeve.g)||l.sleeve.touches(r.sleeve.g))
            throw Error('Cloth crosses hand or other sleeve '+p.id+' '+t);
          if(id==='baoyu'&&p.scene.id==='original80.063.flower-lots'){
            const lot=flowerLot(p,t);
            const pose=new Matrix4().makeRotationFromEuler(new Euler(.08,lot.yaw,lot.turn)).setPosition(...lot.point);
            const placed=slip.clone().applyMatrix4(pose);
            try{
              if(!l.hand.touches(placed)||r.hand.touches(placed)||l.sleeve.touches(placed)||r.sleeve.touches(placed))
                throw Error('Peony slip leaves the hand or passes through silk '+p.id+' '+t);
              // A sleeve can still hide the flower without touching it.
              const flower=new Vector3(0,.151,.012).applyMatrix4(pose);
              for(const lens of ['director','portrait','wide'] as const){
                const eye=new Vector3(...variantFrame(p,t,lens,1.78)!.eye);
                const ray=new Ray(eye,flower.clone().sub(eye).normalize());
                for(const part of [l.hand,r.hand,l.sleeve,r.sleeve]){
                  if(part.g.boundsTree!.raycastFirst(ray,DoubleSide,0,eye.distanceTo(flower)))
                    throw Error('Peony obscured by hands or silk '+p.id+' '+lens+' '+t);
                }
              }
            }finally{placed.dispose()}
          }
        }
      }finally{release?.()}
    }
    expect((model.getObjectByName(name) as Mesh).geometry.attributes.position).not.toBe(original.attributes.position);
  }finally{
    for(const part of surfaces)part.g.dispose();
    slip.dispose();view.dispose();disposeActorRig(model);
  }
  expect(original.attributes.position.array).toEqual(before);
},15000);
