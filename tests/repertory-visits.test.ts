import {readFileSync} from 'node:fs';
import {Mesh,Vector3} from 'three';
import {describe,it,expect} from 'vitest';
import {palm,readActor} from './performerFixture';
import {readSet} from './setFixture';
import {actorMark,propState,stagePlan,viewAt,type Performance} from '../src/repertory/director';
import type {Repertory} from '../src/repertory/data';
import {poseActor,actorPhase} from '../src/repertory/poseActor';
import {stageCues} from '../src/repertory/sound';
import {knocks} from '../src/repertory/courtVisits';
import {splash,splashAt,landsAt,brick,tackle} from '../src/repertory/fishing';
import {fishingProps} from '../src/repertory/FishingScene';
import {stillPhase} from '../src/repertory/stagePhase';
import {costume} from '../src/repertory/staging';
import {wardrobe} from '../src/repertory/wardrobe';
import {allowedRepertory} from '../src/repertory/reading';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
function shot(code:string,b='moment',compact=false){
  const s=data.scenes.find(s=>s.id.endsWith('.'+code))!;
  return stagePlan(s,s.beats.find(q=>q.id===b)!,available,compact)!;
}
function perform(p:Performance,id:string){
  const a=p.visible.find(v=>v.id===id)!;
  const {root,rig}=readActor(id,costume(p.scene,p.beat.id,id));
  return (t:number)=>{
    poseActor(rig,root,p,a,t,false,actorPhase(id),null,null);
    return {root,rig,left:palm(rig,'left'),right:palm(rig,'right')};
  };
}

describe('the added witnesses and acting order',()=>{
  it('keeps participants at the important action in the three-person cut',()=>{
    for(const [code,expected] of [
      ['053.revisit',['jiazhen','jiacong','jiajing']],
      ['074.search-siqi',['siqi','zhouruijia','wangxifeng']],
      ['081.revisit',['tanchun','baoyu','xingxiuyan']],
      ['115.revisit',['baoyu','zhenbaoyu','jiahuan']],
    ] as const){
      const p=shot(code,'moment',true),all=shot(code);
      expect(p.visible.map(a=>a.id)).toEqual(expected);
      expect(p.away).toEqual(all.visible.slice(3).map(a=>a.id));
      expect(all.away).toEqual([]);
    }
    const knows=(c:number,id:string)=>wardrobe(allowedRepertory(data,c),id).map(look=>look.key);
    for(const id of ['jialian','youerjie']){
      expect(knows(64,id)).not.toContain(id+'-ceremony');
      expect(knows(65,id)).toContain(id+'-ceremony');
    }
  });
  it('brings the two maids into view after the stumble and Qiuwen after the tears, including reverse seeks',()=>{
    for(const [code,id,at] of [['101.revisit','fenger',.486],['101.revisit','xiaohong',.486],
      ['108.revisit','qiuwen',.594],['090.revisit','pinger',.4],['081.revisit','baoyu',.381]] as const){
      const pose=perform(shot(code),id);
      for(const t of [1,0,at+.01,at-.012])expect(pose(t).root.visible).toBe(t>=at);
    }
    const p=shot('108.revisit');
    for(let i=59;i<=100;i++){
      const [a,b,c]=p.visible.map(v=>actorMark(p,v,i/100));
      expect(Math.min(Math.hypot(a.x-b.x,a.z-b.z),Math.hypot(c.x-b.x,c.z-b.z))).toBeGreaterThan(.68);
    }
    expect(p.visible.some(a=>a.id==='daiyu')).toBe(false);
  });
  it('reveals the arriving maids with a reverse cut rather than materialising in a steady view',()=>{
    for(const [id,cut] of [['101.revisit',.486],['108.revisit',.594]] as const){
      const p=shot(id);
      for(const aspect of [1.32,1.78])for(const lens of ['director','wide'] as const){
        const at=(t:number)=>new Vector3(...viewAt(p,t,aspect,lens).eye);
        expect(at(cut).distanceTo(at(cut-.001))).toBeGreaterThan(.77);
        expect(at(cut).distanceTo(at(cut+.001))).toBeLessThan(.015);
        expect(at(cut-.001).distanceTo(at(cut-.002))).toBeLessThan(.015);
      }
    }
  });

  it('aligns the blows, sounds, and actual closed ring before the woman inside can open the door',()=>{
    const p=shot('111.revisit'),pose=perform(p,'daopo');
    expect(p.set).toBe('gate');
    expect(stageCues(p).filter(c=>c.sound==='knock').map(c=>c.at)).toEqual(knocks);
    for(const t of knocks){
      expect(propState(p,t).gate).toBe(0);
      expect(pose(t).left.distanceTo(new Vector3(.205,1.149,.154))).toBeLessThan(.003);
    }
    expect(propState(p,.841).gate).toBe(1);
    expect(propState(shot('026.closed-door','call-1'),.841).gate).toBe(0);
    expect(propState(p,.402).gate).toBe(0);
  });
  it('fixes the cloth over its rail, lets only the loose edge lift and clears the later deserted window',async()=>{
    const p=shot('034.railing'),set=await readSet('bamboo');
    try{
      const cloth=set.root.getObjectByName('dried-cloth-silk') as Mesh;
      const read=(t:number)=>{
        set.pose(p,t);
        return new Float32Array(cloth.geometry.attributes.position.array);
      };
      const a=read(.141),b=read(.364);
      let moved=0,fixed=0;
      for(let i=0;i<a.length;i+=3){
        if(a[i+1]>1.268){fixed++;expect(b[i+2]).toBe(a[i+2]);}
        if(Math.abs(a[i+2]-b[i+2])>.015)moved++;
      }
      expect(moved).toBeGreaterThan(20);
      expect(fixed).toBeGreaterThan(50);
      expect(read(.141)).toEqual(a);
      const first=perform(p,'chunxian')(.026);
      expect(first.right.distanceTo(new Vector3(-.658,1.278,.315))).toBeLessThan(.003);
      set.pose(shot('108.revisit'),.141);
      expect(set.root.getObjectByName('dried-cloth')?.visible).toBe(false);
    }finally{set.dispose()}
  });
});

describe('fishing by the water rail',()=>{
  it('uses the water surface at impact, before the turn and the reveal',()=>{
    const p=shot('081.revisit');
    expect(perform(p,'baoyu')(splashAt).root.visible).toBe(false);
    expect(perform(p,'baoyu')(stillPhase(p)).root.visible).toBe(true);
    expect(brick(splashAt).visible).toBe(false);
    for(const [i,n] of brick(splashAt).point.entries())expect(n).toBeCloseTo(splash[i],7);
    expect(stageCues(p).find(c=>c.sound==='splash')?.at).toBe(splashAt);
    const turn=(t:number)=>actorMark(p,p.visible[0],t).yaw;
    expect(turn(splashAt)).toBe(turn(0));
    expect(turn(.81)).toBeLessThan(turn(0)-1);
    expect(tackle('catch',.45).cork[1]).toBeLessThan(-.296);
  });
  it.each(['float','moment','repay','catch'])('keeps the pole on the palm through %s',beat=>{
    const p=shot('081.revisit',beat),pose=perform(p,'tanchun');
    const prop=fishingProps(beat);
    try{
      let drift=0;
      for(let i=0;i<=84;i++){
        const t=(i*17%85)/84;
        prop.update(t);
        const handle=prop.root.getObjectByName('bamboo-rod')!;
        drift=Math.max(drift,pose(t).right.distanceTo(handle.position));
        const tip=handle.localToWorld(new Vector3(0,0,1.67));
        expect(tip.distanceTo(new Vector3(...tackle(beat,t).tip))).toBeLessThan(.001);
      }
      expect(drift).toBeLessThan(.003);
    }finally{prop.dispose()}
  });
  it('lands the fish before Daishu cups it and reproduces the pickup on a backward seek',()=>{
    const p=shot('081.revisit','catch'),pose=perform(p,'daishu');
    expect(stageCues(p).find(c=>c.sound==='drop'&&c.at>.5)?.at).toBe(landsAt);
    const fish=(t:number)=>new Vector3(...tackle('catch',t).fish);
    expect(fish(landsAt).y).toBeCloseTo(.061);
    expect(fish(.935).y).toBeGreaterThan(.24);
    let low=1;
    for(let i=580;i<=1000;i+=2){
      const {left,right}=pose(i/1000);
      low=Math.min(low,left.y,right.y);
    }
    expect(low).toBeGreaterThan(.037);
    for(const t of [.867,.911,.961,1,.889]){
      const {left,right}=pose(t),center=left.lerp(right,.5);
      expect(center.distanceTo(fish(t))).toBeLessThan(.023);
    }
  });
});
