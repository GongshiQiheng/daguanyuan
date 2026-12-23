import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {PerspectiveCamera,Vector3} from 'three';
import type {Repertory} from '../src/repertory/data';
import {actorMark,stagePlan,viewAt,type Performance,type XYZ} from '../src/repertory/director';
import {business} from '../src/repertory/stageActions';
import {cutAt,flowerFold,kiteAction,kiteThread,petalsAt,poetryContacts,poetryScene} from '../src/repertory/poetryActions';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cast=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(code:string,beatId='moment',compact=false){
  const scene=data.scenes.find(s=>s.id.endsWith('.'+code))!;
  const beat=scene.beats.find(b=>b.id===beatId)!;
  return stagePlan(scene,beat,cast,compact)!;
}
const kite=shot('070.revisit');
const carry=shot('027.burial','carry'),stop=shot('027.burial','stop'),verse=shot('027.burial','verse');
const scatter=shot('028.revisit'),water=shot('023.read-west','petals'),tools=shot('023.read-west','arrive');

function project(p:Performance,t:number,aspect:number,point:XYZ){
  const frame=viewAt(p,t,aspect,'director');
  const camera=new PerspectiveCamera(frame.fov,aspect,.04,125);
  camera.position.fromArray(frame.eye);
  camera.lookAt(...frame.aim);
  camera.updateMatrixWorld();
  const {x,y,z}=new Vector3(...point).project(camera);
  expect(z).toBeGreaterThan(-1);
  expect(z).toBeLessThan(1);
  return Math.max(Math.abs(x),Math.abs(y));
}

describe('flowers, the two sides of the slope and the kite',()=>{
  it('respects the view from each side and keeps the flower tools out of later scenes',()=>{
    expect(poetryScene(tools)).toBe('tools');
    for(const id of ['read','share','tease','leave'])expect(poetryScene(shot('023.read-west',id))).toBeUndefined();
    for(const p of [carry,stop,verse]){
      expect(p.visible.map(a=>a.id)).toEqual(['baoyu']);
      expect(poetryScene(p)).toBe('carry');
      expect(poetryContacts(p,'daiyu',.5)).toHaveLength(0);
      expect(poetryContacts(p,'baoyu',.5)).toHaveLength(2);
    }
    expect(stop.beat.voices).toEqual(['daiyu']);
    expect(verse.beat.voices).toEqual(['daiyu']);
    expect(scatter.visible.map(a=>a.id)).toEqual(['daiyu']);
    expect(scatter.beat.voices).toEqual(['baoyu']);
    expect(poetryScene(scatter)).toBe('scatter');
    expect(poetryContacts(scatter,'baoyu',.4)).toHaveLength(0);
    expect(poetryContacts(scatter,'daiyu',.4)).toHaveLength(0);
    expect(poetryScene({...kite,scene:{...kite.scene,id:'saved.example.070.revisit'}})).toBeUndefined();
    expect(poetryScene({...kite,visible:kite.visible.slice(0,2)})).toBeUndefined();
  });

  it('keeps a continuous fold through the three burial beats, then scatters from behind the rocks',()=>{
    for(const [before,after] of [[carry,stop],[stop,verse]]) {
      const start=new Vector3(...flowerFold(after,0).center);
      expect(start.distanceTo(new Vector3(...flowerFold(before,1).center))).toBeLessThan(1e-10);
    }
    for(let i=0;i<106;i++){
      const held=petalsAt(verse,1,i);
      expect(held[1]).toBeGreaterThan(.96);
      const from=petalsAt(scatter,0,i),to=petalsAt(scatter,1,i);
      expect(from[0]).toBeLessThan(-.84);
      expect(to[0]).toBeGreaterThan(from[0]);
      expect(to[1]).toBeLessThan(.032);
      expect(petalsAt(scatter,.73,i)).toEqual(to);
      const pool=petalsAt(water,1,i);
      expect(pool[1]).toBeGreaterThan(-.296);
      expect(pool[1]).toBeLessThan(-.26);
      expect(pool[2]).toBeLessThan(-1.63);
      expect(petalsAt(water,.83,i)[0]).toBeLessThan(pool[0]);
    }
  });

  it('passes the silver shears from Xueyan to Zijuan and cuts at the root of the thread',()=>{
    expect(kite.visible.map(a=>a.id)).toEqual(['daiyu','zijuan','xueyan']);
    expect(poetryContacts(kite,'zijuan',0)).toHaveLength(0);
    expect(poetryContacts(kite,'xueyan',0)).toHaveLength(1);
    const transfer=['xueyan','zijuan'].map(id=>poetryContacts(kite,id,.237)[0]);
    expect(new Vector3(...transfer[0].point).distanceTo(new Vector3(...transfer[1].point))).toBeLessThan(.05);
    expect(transfer.every(t=>t.weight>.9)).toBe(true);
    expect(poetryContacts(kite,'xueyan',cutAt)).toHaveLength(0);
    expect(poetryContacts(kite,'zijuan',cutAt)[0].point).toEqual(kiteAction(cutAt).grip);
    expect(poetryContacts(kite,'daiyu',1)).toHaveLength(2);
    const cut=kiteAction(cutAt);
    expect(kiteAction(.529).severed).toBe(false);
    expect(kiteAction(.529).opening).toBeGreaterThan(cut.opening);
    expect(cut.severed).toBe(true);
    expect(cut.pivot[0]-cut.anchor[0]).toBeCloseTo(.113);
    expect(cut.anchor.slice(1)).toEqual(cut.pivot.slice(1));
    expect(kiteThread(cut,0)).toEqual(cut.anchor);
    const away=kiteAction(.88);
    expect(kiteThread(away,0)[1]).toBeGreaterThan(away.reel[1]+1);
    expect(kiteThread(away,1)[1]).toBeCloseTo(away.kite[1]);
    expect(away.kite[2]).toBeLessThan(cut.kite[2]-10);
    expect(kiteAction(cutAt)).toEqual(cut);
  });

  it('keeps prop targets within the reach of the installed character rigs',()=>{
    type Joint={name:string;translation:XYZ;extras?:{handAnchorY:number}};
    const joints=new Map<string,Joint[]>();
    for(const id of ['baoyu','daiyu','zijuan','xueyan']){
      const bytes=readFileSync('public/models/characters-stream/'+id+'-low.glb');
      const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
      joints.set(id,json.nodes);
    }
    const up=new Vector3(0,1,0);
    for(const p of [kite,carry,stop,verse,water,tools])for(const actor of p.visible){
      const nodes=joints.get(actor.id)!;
      for(let i=0;i<=100;i++){
        const t=i/100,mark=actorMark(p,actor,t);
        const contacts=poetryContacts(p,actor.id,t);
        if(!contacts.length)continue;
        expect(business(p,actor.id,t)).toEqual(expect.arrayContaining(contacts));
        for(const {side,point,weight} of contacts){
          if(weight<.9)continue;
          const arm=nodes.find(n=>n.name===actor.id+'_'+side+'Arm')!;
          const fore=nodes.find(n=>n.name===actor.id+'_'+side+'Forearm')!;
          const reach=new Vector3(...fore.translation).length()+Math.abs(fore.extras!.handAnchorY);
          const shoulder=new Vector3(...arm.translation).applyAxisAngle(up,mark.yaw).add(new Vector3(mark.x,0,mark.z));
          expect(shoulder.distanceTo(new Vector3(...point)),p.id+' '+actor.id+' '+t).toBeLessThan(reach);
        }
      }
    }
  });

  it.each([16/9,9/16])('frames the shears, kite, folds and Daiyu’s whole head at aspect %s',aspect=>{
    const flying=shot('070.revisit','moment',aspect<1);
    for(const t of [.02,.085,.78,.87,.93])expect(project(flying,t,aspect,kiteAction(t).kite)).toBeLessThan(.9);
    for(const t of [.21,.49,.55,.56])expect(project(flying,t,aspect,kiteAction(t).pivot)).toBeLessThan(.7);
    for(const t of [.185,.26,.34,.45,.68,.88]){
      expect(project(scatter,t,aspect,[.535,1.742,.061])).toBeLessThan(.94);
      for(const p of [carry,stop,verse])expect(project(p,t,aspect,flowerFold(p,t).center)).toBeLessThan(.94);
    }
  });
});
