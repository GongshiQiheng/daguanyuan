import {Group,Matrix4,Vector3,type Mesh} from 'three';
import {expect,it} from 'vitest';
import {walkingShadow} from '../src/scene/characterShadow';
import {skySlope} from '../src/scene/gardenShelter';
import {rigOf} from '../src/repertory/rig';
import {actorShadow} from '../src/repertory/actorShadow';
import {fitPairCostume} from '../src/repertory/pairedCostume';
import {performActivity} from '../src/scene/characterActivity';
import {agentIds} from '../src/simulation/types';
import {readModel,surface} from './siteActorFixture';

it.each([false,true])('projects both feet and animated wrists in world space (night %s)',async night=>{
  const model=await readModel('baoyu-low'),rig=rigOf(model,'baoyu',false);
  const holder=new Group().add(model),garden=new Group().add(holder);
  garden.position.set(-18,1.23,54);garden.rotation.y=.72;
  const projection=walkingShadow(rig,night);
  const {slope,joints,feet,density}=projection.uniforms;
  const light=skySlope(night);
  expect(slope.value.toArray()).toEqual([light.x,light.y]);
  expect(density.value).toBeGreaterThan(0);
  for(const t of [0,1,.52,.197,.833]){
    holder.position.set(t,1.12*t,.13*t);
    holder.rotation.y=t*5.41;holder.scale.setScalar(.94+.1*t);
    rig.leftForearm.rotation.x=t*1.3;
    rig.leftLeg.position.y=.66+.079*t;
    const local=projection.update(holder);
    const world=holder.matrixWorld.clone().multiply(local);
    const centre=new Vector3().setFromMatrixPosition(world);
    const ground=holder.getWorldPosition(new Vector3());
    expect(centre.y).toBeCloseTo(ground.y+.012,8);
    const basis=new Matrix4().makeRotationX(-Math.PI/2).setPosition(centre);
    world.elements.forEach((v,i)=>expect(v).toBeCloseTo(basis.elements[i],8));
    const wrist=rig.leftForearm.localToWorld(new Vector3(0,rig.leftForearm.userData.handAnchorY,0));
    expect(joints.value[5].clone().add(centre).distanceTo(wrist)).toBeLessThan(.00001);
    expect(feet.value[0].y).toBeCloseTo(Math.max(0,.079*t*holder.scale.y-.012),6);
    expect(feet.value[1].y).toBe(0);
    for(const pt of joints.value){
      expect(Math.abs(pt.x+slope.value.x*pt.y)).toBeLessThan(2.19);
      expect(Math.abs(pt.z+slope.value.y*pt.y)).toBeLessThan(1.61);
    }
  }
});

it('limits contact on raised decks without changing the fixed level of a staged cut',async()=>{
  const model=await readModel('daiyu-low'),rig=rigOf(model,'daiyu',false);
  const holder=new Group().add(model);
  const deck=walkingShadow(rig,true,true);
  const court=actorShadow(new Matrix4().makeTranslation(0,1.004,0),false,false);
  holder.position.y=1.091;
  expect(deck.uniforms.density.value).toBe(0);
  expect(deck.uniforms.slope.value.length()).toBe(0);
  const transform=deck.update(holder);
  expect(holder.matrixWorld.clone().multiply(transform).elements[13]).toBeCloseTo(1.103);
  court.update(rig,holder);
  expect(court.middle.y).toBeCloseTo(1.01);
});

it.each(agentIds)('keeps both wrists inside the lining during the free-story poses of %s',async id=>{
  for(const suffix of ['','-low']){
    const actor=await readModel(id+suffix),rig=rigOf(actor,id,false);
    const book=new Group(),board=new Group(),brush=new Group(),cup=new Group();
    actor.add(book,board,cup);board.add(brush);
    fitPairCostume(actor,id,true);
    const get=(part:string)=>surface(actor.getObjectByName(id+'_'+part) as Mesh);
    const hands=['left','right'].map(side=>({
      side,hand:get(side+'Hand'),sleeve:get(side+'_continuousSleeve'),
    }));
    const errors:string[]=[];
    for(const pose of ['observe','listen','move','talk','read','write','rest']){
      for(const t of [.07,.32,.56,1.62,2.33]){
        performActivity(rig,{book:pose==='read'?book:null,board:pose==='write'?board:null,
          brush:pose==='write'?brush:null,cup:pose==='rest'?cup:null},pose,t,true,agentIds.indexOf(id),id);
        actor.updateMatrixWorld(true);
        for(const {hand,sleeve,side} of hands){
          hand.pose();sleeve.pose();
          if(!hand.touches(sleeve.g))errors.push(pose+' '+t+' '+side);
        }
      }
    }
    expect(errors,id+suffix).toEqual([]);
  }
});
