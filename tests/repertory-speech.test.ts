import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Repertory,Variation} from '../src/repertory/data';
import {stagePlan,type Performance} from '../src/repertory/director';
import {fromSide} from '../src/repertory/viewpoint';
import {speechAt} from '../src/repertory/speech';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {costume} from '../src/repertory/staging';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const {variations}:{variations:Variation[]}=JSON.parse(readFileSync('data/canon/repertory-variations.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));

function shot(code:string,beat:string,compact=false){
  const scene=data.scenes.find(s=>s.id.endsWith('.'+code))!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,available,compact)!;
}

function mouth(score:Performance,id:string){
  const actor=score.visible.find(a=>a.id===id)!;
  const {rig,root}=readActor(id,costume(score.scene,score.beat.id,id));
  // The rigid fixture reads the actual GLB transforms but omits vertex data.
  // Attach the mouth channel to verify the final morph, not just the schedule.
  const face=Object.assign(rig.face,{morphTargetDictionary:{speak:0},morphTargetInfluences:[0]});
  return (t:number,still=false)=>{
    poseActor(rig,root,score,actor,t,still,actorPhase(id),null,null);
    return {speak:face.morphTargetInfluences[0],hand:palm(rig,'right'),head:rig.head.quaternion.clone()};
  };
}

describe('timed turns in repertory performances',()=>{
  it('preserves all talk cues and separates speakers in the source shots, reverse angles and variations',()=>{
    const scenes=data.scenes.flatMap(scene=>{
      const choices=variations.filter(v=>v.sceneId===scene.id).flatMap(v=>v.options.flatMap(o=>o.beats));
      return [...scene.beats,...choices].flatMap(beat=>{
        const p=stagePlan(scene,beat,available,false);
        if(!p)return [];
        return beat.sides?[p,fromSide(p,'outer',available)!,fromSide(p,'inner',available)!]:[p];
      });
    });
    for(const p of scenes){
      const heard=new Set<string>();
      for(let i=0;i<=200;i++){
        const speaking=p.visible.filter(a=>speechAt(p,a,i/200).voice>0);
        if(speaking.length>1)throw new Error(p.id+' overlap at '+i/200);
        speaking.forEach(a=>heard.add(a.id));
      }
      for(const a of p.visible)if(a.cue==='talk')expect(heard.has(a.id),p.id+' '+a.id).toBe(true);
    }
  });

  it('keeps the six poetry turns on one timeline even with three models on screen',()=>{
    const full=shot('037.poetry-club','gather'),phone=shot('037.poetry-club','gather',true);
    const moments:[number,string][]=[[.14,'tanchun'],[.31,'baoyu'],[.41,'daiyu'],
      [.514,'yingchun'],[.62,'baochai'],[.87,'liwan']];
    expect(full.visible).toHaveLength(7);
    expect(phone.visible).toHaveLength(3);
    for(const p of [full,phone]){
      for(const actor of p.visible){
        const pose=mouth(p,actor.id);
        for(const [t,id] of moments)expect(pose(t).speak>0,actor.id+' at '+t).toBe(id===actor.id);
      }
    }
  });

  it.each([
    ['001.revisit','moment','zhenshiyin',.26,.68],
    ['006.into-town','moment','liulaolao',.39,.79],
    ['079.match','moment','jiamu',.412,.51],
    ['092.school-leave','tease','xiren',.18,.6],
    ['092.school-leave','tease','sheyue',.54,.16],
    ['113.entrust','bracelet','wangxifeng',.2,.65],
    ['003.first-meeting','ask-jade','daiyu',.67,.23],
    ['032.confidant','advice','xiangyun',.22,.48],
    ['032.well-news','tidings','xiren',.394,.554],
    ['032.well-news','tidings','baochai',.56,.396],
    ['032.consolation','account','wangfuren',.262,.733],
    ['032.consolation','offer-clothes','baochai',.545,.42],
    ['033.accusation','halt','jiahuan',.627,.328],
    ['111.loss','arrangements','jialian',.644,.376],
  ] as const)('opens and closes %s / %s / %s on cue, stills and seeks',(code,b,id,inside,outside)=>{
    const pose=mouth(shot(code,b),id);
    const speaking=pose(inside);
    expect(speaking.speak).toBeGreaterThan(0);
    expect(pose(outside).speak).toBe(0);
    expect(pose(inside,true).speak).toBe(0);
    expect(pose(inside)).toEqual(speaking);
  });

  it('keeps the knock and the reply on opposite sides of the same closed door',()=>{
    const p=shot('026.closed-door','call-1');
    const call=mouth(fromSide(p,'outer',available)!,'daiyu');
    const reply=mouth(fromSide(p,'inner',available)!,'qingwen');
    expect(call(.303).speak).toBeGreaterThan(0);
    expect(reply(.303).speak).toBe(0);
    expect(call(.65).speak).toBe(0);
    expect(reply(.65).speak).toBeGreaterThan(0);
    const again=shot('026.closed-door','call-2');
    expect(mouth(again,'qingwen')(.37).speak).toBe(0);
    expect(mouth(fromSide(again,'outer',available)!,'daiyu')(.37).speak).toBeGreaterThan(0);
  });

  it('lets a speaker resume and eases the folded hands in and out of a turn',()=>{
    const verse=mouth(shot('050.quick-verse','moment'),'xiangyun');
    for(const t of [.119,.279,.883])expect(verse(t).speak).toBeGreaterThan(0);
    for(const t of [.207,.424,.697])expect(verse(t).speak).toBe(0);
    const pose=mouth(shot('037.poetry-club','gather'),'baochai');
    for(const edge of [.578,.71]){
      const before=pose(edge-.0001),after=pose(edge+.0001);
      expect(before.hand.distanceTo(after.hand)).toBeLessThan(.001);
      expect(before.head.angleTo(after.head)).toBeLessThan(.001);
      expect(Math.abs(before.speak-after.speak)).toBeLessThan(.001);
    }
  });

  it('does not mute independent laughter or reuse the last speaker in a saved cue',()=>{
    const laugh=mouth(shot('040.granny-banquet','laugh'),'daiyu');
    expect(laugh(.419).speak).toBeGreaterThan(0);
    expect(laugh(.419,true).speak).toBe(0);
    const p=shot('037.poetry-club','gather');
    const replay={...p,id:'saved.original80.main.2/cue-1'};
    const talk=p.visible.find(a=>a.id==='baochai')!;
    expect(speechAt(replay,talk,.29).voice).toBe(1);
    expect(speechAt(replay,{...talk,cue:'listen'},.29).voice).toBe(0);
  });
});
