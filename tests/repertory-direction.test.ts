import {stillPhase} from '../src/repertory/stagePhase';
import {readFileSync} from 'node:fs';
import {Group,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {propState,stagePlan,type Performance} from '../src/repertory/director';
import {contacts,holdsVolume} from '../src/repertory/movement';
import {business} from '../src/repertory/stageActions';
import {actorPhase,poseActor,sharedContacts} from '../src/repertory/poseActor';
import {fromSide} from '../src/repertory/viewpoint';
import {costume} from '../src/repertory/staging';
import {burning,manuscriptContacts,oldClothAt,pagesRest,rescueAt} from '../src/repertory/manuscript';
import {stageCues} from '../src/repertory/sound';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const shot=(id:string,key:string)=>{
  const s=data.scenes.find(s=>s.id.endsWith('.'+id))!;
  return stagePlan(s,s.beats.find(b=>b.id===key)!,available,false)!;
};

describe('Hand positions on the delivered joint hierarchy',()=>{
  it.each([false,true])('keeps full grips within 3 mm, including both sides of doors and windows (compact=%s)',compact=>{
    // The recording contains no mesh buffers. Reach is solved from the real
    // hierarchy with the same costume, stride and breathing phase as the show.
    const rigs=new Map<string,ReturnType<typeof readActor>>();
    const held=new Set<string>();
    let samples=0,peak=0,worst='';
    function sample(p:Performance){
      for(const actor of p.visible){
        const id=actor.id,look=costume(p.scene,p.beat.id,id);
        if(!rigs.has(look))rigs.set(look,readActor(id,look));
        const {rig,root}=rigs.get(look)!;
        const book=holdsVolume(p,actor)?new Group():null;
        const fan=id==='baochai'&&propState(p,0).fan?new Group():null;
        if(book)root.add(book);
        if(fan)root.add(fan);
        const steps=compact?48:120;
        for(let i=-1;i<=steps;i++){
          const still=i<0,t=still?stillPhase(p):i/steps;
          const targets=[...sharedContacts(p,actor,t),...contacts(p,id,t),...business(p,id,t)];
          if(!book&&targets.every(c=>c.weight<.999))continue;
          poseActor(rig,root,p,actor,t,still,actorPhase(id),book,fan);
          if(book)for(const side of ['left','right'] as const){
            const grip=book.localToWorld(new Vector3(side==='left'?-.146:.146,-.029,.001));
            targets.push({side,point:grip.toArray(),weight:1});
          }
          for(const c of targets){
            if(c.weight<.999)continue;
            const d=palm(rig,c.side).distanceTo(new Vector3(...c.point));
            const key=[p.id,id,c.side].join('/');
            if(!Number.isFinite(d))throw Error('Invalid hand position '+key);
            if(d>peak){peak=d;worst=key+' at '+t}
            held.add(key);samples++;
          }
        }
        book?.removeFromParent();fan?.removeFromParent();
      }
    }
    for(const s of data.scenes)for(const b of s.beats){
      const p=stagePlan(s,b,available,compact);
      if(!p)continue;
      sample(p);
      if(b.sides)for(const side of ['inner','outer'] as const)sample(fromSide(p,side,available)!);
    }
    expect(samples).toBeGreaterThan(compact?6500:18000);
    expect(held.size).toBeGreaterThan(220);
    expect(peak,worst).toBeLessThan(.003);
  },30000);

  it('lets the two women inside lift the shutter, while Baochai keeps the fan outside',()=>{
    const p=shot('027.butterflies','open');
    const inside=fromSide(p,'inner',available)!,outside=fromSide(p,'outer',available)!;
    expect(outside.visible.map(a=>a.id)).toEqual(['baochai']);
    expect(propState(outside,.3).fan).toBe(true);
    expect(sharedContacts(outside,outside.visible[0],.25)).toHaveLength(0);
    expect(inside.visible).toHaveLength(2);
    for(let i=0;i<=50;i++){
      const t=i/50;
      const [left,right]=inside.visible.map(a=>sharedContacts(inside,a,t)[0]);
      expect(left.point[0]+right.point[0]).toBeCloseTo(0);
      for(const hand of [left,right]){
        const [,y,z]=hand.point;
        expect(Math.hypot(y-2.244,z)).toBeCloseTo(Math.hypot(1.2,.052),6);
        if(t>.49)expect(hand.weight).toBe(0);
      }
    }
  });

  it('ties the three audible knocks to the outside hand on the closed door',()=>{
    const score=shot('026.closed-door','call-1');
    const cues=stageCues(score).filter(c=>c.sound==='knock');
    expect(cues).toHaveLength(3);
    for(const c of cues){
      expect(propState(score,c.at).gate).toBe(0);
      const hand=sharedContacts(score,score.visible.find(a=>a.id==='daiyu')!,c.at)[0];
      expect(hand.weight).toBeGreaterThan(.55);
      expect(hand.point[2]).toBeCloseTo(.174);
    }
  });
});

describe('Chapter 97, separate props in the original order',()=>{
  const pass=shot('097.revisit','old-cloth'),cloth=shot('097.revisit','burn-cloth');
  const page=shot('097.revisit','burn-pages'),remains=shot('097.revisit','remains');
  it('leaves the plain cloth with the box and keeps the marked cloth intact',()=>{
    const still=oldClothAt(.32);
    expect(oldClothAt(1).blank).toEqual(still.blank);
    expect(new Vector3(...oldClothAt(1).point).distanceTo(new Vector3(...burning(cloth,0).point))).toBeLessThan(1e-8);
    expect(oldClothAt(.58).point[0]).toBeLessThan(.21);
    expect(manuscriptContacts(pass,'xueyan',.58)).toMatchObject([{side:'left',weight:1}]);
    expect(manuscriptContacts(pass,'daiyu',.58)).toMatchObject([{side:'right',weight:1}]);
    expect(manuscriptContacts(pass,'daiyu',.8)).toHaveLength(2);
    expect(manuscriptContacts(cloth,'zijuan',.38).filter(c=>c.weight===1)).toHaveLength(2);
  });
  it('has Daiyu put the pages back down once before the final throw',()=>{
    expect(burning(page,0).point).toEqual(pagesRest);
    expect(burning(page,.122).point[1]).toBeGreaterThan(.985);
    expect(burning(page,.235).point).toEqual(pagesRest);
    expect(burning(page,.379).point[1]).toBeGreaterThan(.95);
    expect(new Vector3(...burning(page,.556).point).distanceTo(new Vector3(.497,.423,.646))).toBeLessThan(1e-8);
  });
  it('keeps the last fragment in the coals, in the hand, then on the floor',()=>{
    expect(rescueAt(.312).point).toEqual(rescueAt(0).point);
    expect(rescueAt(.48).grasp).toBe(1);
    expect(rescueAt(.48).point[1]).toBeGreaterThan(.72);
    const stamps=stageCues(remains).filter(c=>c.sound==='step'&&c.at>.77);
    expect(stamps.map(c=>c.at)).toEqual([.812,.916]);
    for(const {at} of stamps){
      const r=rescueAt(at);
      expect(r.stamp).toBeCloseTo(0);
      expect(rescueAt(at-.046).stamp).toBeGreaterThan(.98);
      expect(r.grasp).toBe(0);
      expect(r.point[1]).toBeCloseTo(.013);
    }
    expect(rescueAt(.99).out).toBe(1);
  });
});
