import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,viewAt,type Performance,type XYZ} from '../src/repertory/director';
import {altarAt,brothAt,candleAt,caseRelease,chamberContacts,heldInk,purseAt,schoolAt} from '../src/repertory/chamberActions';
import {business} from '../src/repertory/stageActions';
import {poseActor} from '../src/repertory/poseActor';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cast=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(code:string,compact=false){
  const scene=data.scenes.find(s=>s.id==='original80.'+code)!;
  return stagePlan(scene,scene.beats[0],cast,compact)!;
}
const school=shot('009.revisit'),lamp=shot('025.lamp'),soup=shot('035.revisit'),altar=shot('043.revisit'),pouch=shot('074.pouch');
const full=(p:Performance,id:string,t:number)=>chamberContacts(p,id,t).filter(c=>c.weight>=.999);
const dist=(a:XYZ,b:XYZ)=>new Vector3(...a).distanceTo(new Vector3(...b));

describe('chapter props, timing and physical hand anchors',()=>{
  it('separates the incoming stone from the restrained one and releases the case after a two-handed lift',()=>{
    expect(schoolAt(.277).stone[0]).toBeCloseTo(-.072);
    expect(schoolAt(.277).stone[2]).toBeCloseTo(.817);
    expect(schoolAt(.277).scatter).toBe(0);
    expect(schoolAt(.374).scatter).toBeGreaterThan(0);
    expect(dist(full(school,'jiajun',.391)[0].point,heldInk)).toBeLessThan(.081);
    const press=full(school,'jialan',.471).find(c=>c.side==='left')!;
    expect(dist(press.point,heldInk)).toBeLessThan(.05);
    expect(dist(press.point,schoolAt(.471).stone)).toBeGreaterThan(.23);
    for(const t of [.59,.649,caseRelease]){
      const {left,right}=schoolAt(t);
      expect(full(school,'jiajun',t).map(c=>c.point)).toEqual([left,right]);
      expect(dist(left,right)).toBeCloseTo(.296);
    }
    expect(schoolAt(.64).casePoint[1]).toBeGreaterThan(schoolAt(.565).casePoint[1]);
    expect(full(school,'jiajun',.75)).toEqual([]);
    expect(schoolAt(.924).casePoint[0]).toBeLessThan(-1.9);
    expect(schoolAt(.924).casePoint[1]).toBeCloseTo(.75,2);
  });

  it('pushes the brass rim and lets go before the light drops',()=>{
    for(const t of [.242,.271,.34,.384])expect(full(lamp,'jiahuan',t)[0].point).toEqual(candleAt(t).rim);
    expect(candleAt(.384).rim[0]).toBeGreaterThan(candleAt(.271).rim[0]+.319);
    expect(candleAt(.428).tilt).toBeLessThan(-.32);
    expect(candleAt(.465).light).toBe(0);
    expect(full(lamp,'jiahuan',.41)).toEqual([]);
  });

  it('brings the hand up to the bowl before any spill and rotates both grips with the rim',()=>{
    const early=brothAt(.25),strike=brothAt(.379);
    expect(dist(early.lip,early.hand)).toBeGreaterThan(.19);
    expect(dist(strike.lip,strike.hand)).toBeLessThan(.016);
    expect(strike.tip).toBe(0);
    expect(brothAt(.438).tip).toBeGreaterThan(.5);
    for(const t of [.0,.379,.483,.57,.681,.865,1]){
      const m=brothAt(t);
      expect(full(soup,'yuchuan',t).map(c=>c.point)).toEqual([m.right,m.left]);
      expect(dist(m.left,m.right)).toBeCloseTo(.168);
      expect(dist(m.left,m.bowl)).toBeCloseTo(.0877,3);
    }
    expect(brothAt(.52).lip[1]).toBeLessThan(strike.lip[1]);
    expect(brothAt(.864).tip).toBe(0);
  });

  it('sets the incense in the burner before the bow and leaves it in place',()=>{
    for(const t of [0,.095,.207]){
      const m=altarAt(t);
      expect(full(altar,'baoyu',t)[0].point).toEqual(m.hand);
      expect(dist(m.hand,m.tip)).toBeCloseTo(.151);
    }
    expect(altarAt(.207).tip).toEqual(altarAt(.995).tip);
    expect(altarAt(.207).tilt).toBeCloseTo(0);
    expect(chamberContacts(altar,'baoyu',.362)).toEqual([]);
  });

  it('keeps the pouch free between leaving the sleeve, landing and being picked up',()=>{
    expect(full(pouch,'wangfuren',.255)[0].point).toEqual(purseAt(.255).point);
    for(const t of [.312,.413,.488]){
      expect(full(pouch,'wangfuren',t)).toEqual([]);
      expect(full(pouch,'wangxifeng',t)).toEqual([]);
    }
    expect(purseAt(.413).point[1]).toBeCloseTo(.049);
    expect(dist(purseAt(.413).point,purseAt(.601).point)).toBeLessThan(.00001);
    for(const t of [.568,.691,.818])expect(full(pouch,'wangxifeng',t)[0].point).toEqual(purseAt(t).point);
    expect(purseAt(.83).point[1]).toBeGreaterThan(1.1);
  });

  it.each([school,lamp,soup,altar,pouch])('reaches the actual targets on the transformed GLB skeleton at $id',p=>{
    const worst=new Map<string,number>();
    const samples=[...Array.from({length:241},(_,i)=>i/240),.207,.255,.379,.384,.413,.602,caseRelease];
    for(const actor of p.visible){
      const {root,rig}=readActor(actor.id);
      const variation=[...actor.id].reduce((n,c)=>n+c.charCodeAt(0),0)%7;
      for(const t of samples){
        const contacts=full(p,actor.id,t);
        if(!contacts.length)continue;
        expect(business(p,actor.id,t)).toEqual(expect.arrayContaining(contacts));
        for(const phase of new Set([variation,2])){
          poseActor(rig,root,p,actor,t,false,phase,null,null);
          for(const c of contacts){
            const key=actor.id+'/'+c.side;
            const error=palm(rig,c.side).distanceTo(new Vector3(...c.point));
            worst.set(key,Math.max(error,worst.get(key)??0));
          }
        }
      }
    }
    expect(worst.size).toBeGreaterThan(0);
    for(const [key,max] of worst)expect(max,key).toBeLessThan(.003);
  });

  it.each([16/9,9/16])('frames each prop at the point of contact at aspect %s',aspect=>{
    function check(p:Performance,t:number,point:XYZ){
      const plan=stagePlan(p.scene,p.beat,cast,aspect<1)!;
      const view=viewAt(plan,t,aspect,'director');
      const camera=new PerspectiveCamera(view.fov,aspect,.04,125);
      camera.position.fromArray(view.eye);camera.lookAt(...view.aim);camera.updateMatrixWorld();
      const v=new Vector3(...point).project(camera);
      expect(Math.max(Math.abs(v.x),Math.abs(v.y)),p.id+' '+t).toBeLessThan(.94);
    }
    check(school,.277,schoolAt(.277).stone);
    check(school,.463,heldInk);
    for(const t of [caseRelease,.772,.837,.915,.985])check(school,t,schoolAt(t).casePoint);
    check(lamp,.384,candleAt(.384).rim);
    check(soup,.379,brothAt(.379).lip);
    check(altar,.207,altarAt(.207).hand);
    for(const t of [.255,.413,.609,.837])check(pouch,t,purseAt(t).point);
  });
});
