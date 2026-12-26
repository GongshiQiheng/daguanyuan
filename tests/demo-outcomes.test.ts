import {describe,expect,it} from 'vitest';
import {soundsFor} from '../src/demo/foley';
import {caption} from '../src/demo/counterpoint';
import {projectionFor,takeAlternative} from '../src/demo/outcomes';
import {first,gardenOf,move,restore,steps,story} from '../src/demo/journey';

function travel(answers:Record<string,string>){
  let run=first();
  while(run.current){
    const node=run.current;
    const command=node.choice?answers[node.id]:node.inspect?.[run.opened.length]?.key??
      (node.deduce&&!run.reply?node.deduce.find(t=>t.right)!.key:'next');
    const next=move(run,command);
    if(run===next)throw Error('stalled at '+node.id);
    run=next;
  }
  return run;
}

describe('两路推演',()=>{
  it('moves the latch, shutter and rustling cloth to the side showing each choice',()=>{
    const a=travel({answer:'open',window:'hail',hillside:'flowers',return:'finish'});
    const b=travel({answer:'shut',window:'name',hillside:'speak',return:'finish'});
    for(const [key,track,l,r] of [['voice','bolt','open','shut'],['silk','shutter','hail','name'],['hill','cloth','flowers','speak']]){
      const left=soundsFor(projectionFor(a,key,r)!);
      const right=soundsFor(projectionFor(b,key,l)!);
      expect(left).toEqual([expect.objectContaining({track,side:0})]);
      expect(right).toEqual([{...left[0],side:1}]);
    }
  });
  it('is only available after finishing, with no inferred player choices',()=>{
    expect(projectionFor(first(),'voice')).toBeUndefined();
    const game=travel({answer:'ask',window:'back',hillside:'speak',return:'finish'});
    for(const [section,choice] of [['wrong','shut'],['voice','ask'],['voice','hail'],['silk','open'],['hill','missing']]){
      expect(projectionFor(game,section,choice)).toBeUndefined();
    }
    expect(projectionFor(game,'voice')!.projection?.paths).toEqual(['ask','shut']);
  });
  it('ties all eighteen scenes to played visits, preserves the save and forks at the right action',()=>{
    const observed=new Set<string>(),projections=new Set<string>();
    for(const answer of ['shut','ask','open'])for(const window of ['name','hail','back'])
    for(const hillside of ['wait','speak','flowers'])for(const end of ['finish','visit']){
      const answers={answer,window,hillside,return:end};
      const run=travel(answers);
      const untouched=JSON.stringify(run);
      for(const {key,decision,options} of story.comparisons){
        const fork=run.visits.find(v=>v.node.id===decision)!;
        const possible=fork.node.choice!.map(c=>c.key);
        expect(Object.keys(options)).toEqual(possible);
        for(const right of possible.filter(x=>x!==answers[decision])){
          const next=travel({...answers,[decision]:right,return:'visit'});
          const pair=projectionFor(run,key,right)!;
          const changed=takeAlternative(run,pair.projection!);
          expect(changed.log.slice(0,-1)).toEqual(run.log.slice(0,fork.at));
          expect(changed.log.at(-1)).toEqual([decision,right]);
          expect(changed.visits.map(v=>v.node.id)).toEqual(next.visits.slice(0,changed.visits.length).map(v=>v.node.id));
          expect(changed).toEqual(restore(changed.log));
          for(const nextDay of [false,true]){
            const p=projectionFor(run,key,right,nextDay)!;
            p.cue(157);p.pan(34);p.ready();
            const [a,b]=p.parts;
            expect(gardenOf(a)).toBe(gardenOf(b));
            expect(p.projection?.other).not.toBe(right);
            expect(p.projection?.other).not.toBe(answers[decision]);
            expect(caption(p,210).slice(1)).toEqual([answers[decision],right].map(k=>story.endings[nextDay?'visits':'lines'][k]));
            expect(next.visits.some(v=>v.node.id===b.id)).toBe(true);
            if(!nextDay||end==='visit')expect(run.visits.some(v=>v.node.id===a.id)).toBe(true);
            expect(a.section==='visit').toBe(nextDay);
            expect(b.section==='visit').toBe(nextDay);
            observed.add(a.id);observed.add(b.id);projections.add(p.id);
          }
        }
      }
      expect(JSON.stringify(run)).toBe(untouched);
    }
    expect(observed.size).toBe(18);
    expect(projections.size).toBe(36);
    expect(steps.filter(n=>observed.has(n.id))).toHaveLength(observed.size);
  });
});
