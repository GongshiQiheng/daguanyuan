import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {feastTable} from '../src/repertory/festivalCraft';
import {describe,it,expect} from 'vitest';
import {gateOrchard} from '../src/scene/gateOrchard';
import {placementFor} from '../src/scene/sitePlacements';
import {siteShots} from '../src/repertory/court';
import type {Repertory} from '../src/repertory/data';
import {actorMark,stagePlan} from '../src/repertory/director';
import {lanternGate,roundTable,twoAirs,passingSprig,feastZ} from '../src/repertory/festival';
import {sits} from '../src/repertory/movement';
import {poseActor,actorPhase} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {stageCues} from '../src/repertory/sound';
import {palm,readActor} from './performerFixture';

const book:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cast=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(id:string,beat:string,small=false){
  const s=book.scenes.find(s=>s.id===id)!;
  return stagePlan(s,s.beats.find(b=>b.id===beat)!,cast,small)!;
}

describe('Lantern gate and the two nights on the terrace',()=>{
  it('cuts from the order to the walk without moving either actor off their mark',()=>{
    const first=shot(lanternGate,'lead'),next=shot(lanternGate,'lights');
    expect(first.visible.map(a=>a.id).sort()).toEqual(['baoyu','yuanchun']);
    for(const a of first.visible){
      const b=next.visible.find(b=>b.id===a.id)!;
      const start=actorMark(first,a,1),middle=actorMark(next,b,0),end=actorMark(next,b,1);
      for(const k of ['x','z','yaw'] as const)expect(middle[k]).toBeCloseTo(start[k],5);
      expect(end.z).toBeLessThan(start.z-1);
    }
    const marks=siteShots.filter(s=>s.sceneId===lanternGate);
    expect(marks).toHaveLength(2);
    for(const s of marks)expect(placementFor(s)).toMatchObject({night:true,season:'winter'});
  });

  it('preserves the empty half of the table as the party changes between chapters',()=>{
    const seats=siteShots.filter(s=>s.sceneId===roundTable||s.sceneId===twoAirs);
    expect(seats).toHaveLength(7);
    const site=placementFor(seats[0]),positions=[];
    for(const s of seats){
      expect(placementFor(s)).toMatchObject({base:site.base,night:true,season:'autumn'});
      const p=shot(s.sceneId,s.beatId);
      expect(p.visible).toHaveLength(3);
      for(const t of [0,.5,1]){
        const row=p.visible.map(a=>{
          const {x,z}=actorMark(p,a,t);
          expect(sits(p,a)).toBe(true);
          expect(z).toBeLessThan(feastZ-.4);
          expect(Math.hypot(x,z-feastZ)).toBeCloseTo(.95,2);
          return [x,z];
        });
        positions.push(row);
      }
    }
    for(const row of positions)expect(row).toEqual(positions[0]);
  });

  it('leaves room above the cups for Grandmother Jia to pass the osmanthus and order wine',()=>{
    const setting=feastTable(),surface=new MeshBVH(setting);
    try{
      for(const [id,key] of [[roundTable,'sprig'],[twoAirs,'request'],[twoAirs,'slower'],[twoAirs,'tears']]){
        const p=shot(id,key);
        const actor=p.visible.find(a=>a.id==='jiamu')!;
        const {root,rig}=readActor(actor.id,costume(p.scene,key,actor.id));
        let gap=Infinity;
        for(let i=0;i<=120;i++){
          poseActor(rig,root,p,actor,i/120,false,actorPhase(actor.id),null,null);
          for(const side of ['left','right'] as const)
            gap=Math.min(gap,surface.closestPointToPoint(palm(rig,side))!.distance);
        }
        expect(gap,key).toBeGreaterThan(.047);
      }
    }finally{setting.dispose()}
  });

  it.each([false,true])('never lets the sprig float, including when scrubbing backwards (compact=%s)',compact=>{
    const p=shot(roundTable,'sprig',compact);
    const measure=(id:string,side:'left'|'right')=>{
      const a=p.visible.find(a=>a.id===id)!;
      const {rig,root}=readActor(id,costume(p.scene,p.beat.id,id));
      return (t:number)=>{
        poseActor(rig,root,p,a,t,false,actorPhase(id),null,null);
        const target=new Vector3(...passingSprig(t).point);
        target.x+=side==='left'?.047:-.047;
        return palm(rig,side).distanceTo(target);
      };
    };
    const giver=measure('jiamu','left'),recipient=measure('jiashe','right');
    for(const i of [...Array.from({length:121},(_,k)=>k),63,60,0,120,59]){
      const t=i/120,{release,grip}=passingSprig(t);
      const first=giver(t),second=recipient(t);
      expect(Math.max(release,grip)).toBe(1);
      if(release===1)expect(first,'giver at '+t).toBeLessThan(.001);
      if(grip===1)expect(second,'recipient at '+t).toBeLessThan(.001);
      if(t>=.49&&t<=.54)expect(Math.min(release,grip)).toBe(1);
    }
    expect(passingSprig(0)).toMatchObject({grip:0,release:1});
    expect(passingSprig(1)).toMatchObject({grip:1,release:0});
  });

  it('quickens the drum before the exchange and gives the second flute a lower, slower ending',()=>{
    const sprig=stageCues(shot(roundTable,'sprig'));
    const drum=sprig.filter(c=>c.sound==='drum').map(c=>c.at);
    expect(drum).toHaveLength(10);
    expect(drum[4]-drum[3]).toBeLessThan(drum[1]-drum[0]);
    const rustle=sprig.find(c=>c.sound==='silk'&&c.at>.49&&c.at<.54)!;
    expect(passingSprig(rustle.at)).toMatchObject({grip:1,release:1});
    const notes=(beat:string)=>stageCues(shot(twoAirs,beat)).filter(c=>c.sound==='dizi'||c.sound==='grace');
    const one=notes('listen'),two=notes('tears');
    expect([notes('request').length,one.length,notes('slower').length,two.length]).toEqual([0,11,0,6]);
    expect(one[0].at*9000).toBeCloseTo(331);
    expect(two[0].at*10000).toBeCloseTo(419);
    expect(two.at(-1)!.pitch*1568).toBeCloseTo(392);
    expect(two.at(-1)!.level).toBeLessThan(two[0].level);
    for(const n of [...one,...two])expect(n.pan).toBeLessThan(-.5);
  });
});

it.each([false,true])('bounds the per-visit gate mesh in one 16-bit indexed batch (compact=%s)',compact=>{
  const g=gateOrchard(compact);
  try{
    expect(g.index!.array.BYTES_PER_ELEMENT).toBe(2);
    expect(g.index!.count/3).toBeLessThan(compact?36000:54000);
    expect(g.groups.length).toBe(0);
    const attrs=Object.values(g.attributes);
    const bytes=g.index!.array.byteLength+attrs.reduce((n,a)=>n+a.array.byteLength,0);
    expect(bytes/2**20).toBeLessThan(compact?1.6:2.5);
    for(const a of attrs){
      expect(a.count).toBe(g.attributes.position.count);
      expect(a.array.every(Number.isFinite)).toBe(true);
    }
    expect(g.index!.array.every(n=>n<g.attributes.position.count)).toBe(true);
  }finally{g.dispose()}
});
