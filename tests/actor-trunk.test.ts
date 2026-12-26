import {Mesh,Vector3} from 'three';
import {expect,it} from 'vitest';
import {actor,shot} from './actorActionFixture';
import {readSet} from './setFixture';
import {surface} from './siteActorFixture';

it('grips both corners of the turning case, then opens and withdraws both arms',async()=>{
  const p=shot('empty','074.search-chest'),q=await actor('qingwen',false),set=await readSet(p.set);
  const trunk=set.root.getObjectByName('lockbox')!;
  const wood=surface(trunk.getObjectByName('cedar') as Mesh);
  const metal=surface(trunk.getObjectByName('metal') as Mesh);
  const sweep=Array.from({length:131},(_,i)=>i/130);
  try{
    for(const t of [...sweep,.055,.366,.431,.495,.673,.958,.228]){
      set.pose(p,t);set.root.updateMatrixWorld(true);
      wood.pose();metal.pose();
      q.sample(p,t);
      for(const part of q.hands){
        expect(part.touches(wood.g),'cedar '+t).toBe(false);
        expect(part.touches(metal.g),'fitting '+t).toBe(false);
      }
      for(const hand of [q.left,q.right]){
        if(t>=.055&&t<=.495)expect(hand.distance(wood.g)).toBeLessThan(.0045);
      }
      if(t>=.655){
        const l=q.left.g.boundingBox!.getCenter(new Vector3());
        const r=q.right.g.boundingBox!.getCenter(new Vector3());
        expect(r.x-l.x).toBeGreaterThan(.43);
        if(t>.93)expect(r.y-l.y).toBeGreaterThan(.04);
      }
    }
  }finally{set.dispose();q.dispose()}
});
