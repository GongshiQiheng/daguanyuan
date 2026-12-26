import {describe,expect,it} from 'vitest';
import {first,gardenOf,locationOf,move,names,steps,story,type Run} from '../src/demo/journey';
import {pairFor,caption} from '../src/demo/counterpoint';

function run(choices:Record<string,string>){
  let r:Run=first();
  const checkpoints:Run[]=[];
  while(r.current){
    const b=r.current;
    if(story.proofs.some(q=>q.available===b.id)&&checkpoints.at(-1)?.current!==b)checkpoints.push(r);
    const action=b.choice?choices[b.id]:b.inspect?.[r.opened.length]?.key??
      (b.deduce&&!r.reply?b.deduce.find(t=>t.right)!.key:'next');
    const next=move(r,action);
    if(next===r)throw Error(b.id);
    r=next;
  }
  return [...checkpoints,r];
}
describe('一刻两面与归路',()=>{
  it('only shows a view after both sides can be known and never writes history on seeking',()=>{
    expect(pairFor(first())).toBeUndefined();
    for(const [answer,window,hillside] of [['open','back','speak'],['ask','name','wait'],['shut','hail','flowers']]){
      const results=run({answer,window,hillside,return:'visit'});
      expect(results).toHaveLength(4);
      for(const [index,r] of results.entries()){
        const before=JSON.stringify(r);
        for(const [i,q] of story.proofs.entries()){
          const pair=pairFor(r,q.key);
          if(i>index){expect(pair).toBeUndefined();continue;}
          const {duet:d}=q;
          expect(pair?.parts.map(n=>n.id)).toEqual(d.beats);
          expect(new Set(pair?.parts.map(gardenOf)).size).toBe(1);
          expect(pair?.parts.every(n=>!!n&&n.speaker===names(d.voice))).toBe(true);
          expect(d.lines[0][0]).toBe(0);
          for(const [j,line] of d.lines.entries()){
            if(j)expect(line[0]).toBeGreaterThan(d.lines[j-1][0]);
            expect(line[0]).toBeLessThan(d.duration);
            expect(caption(pair!,line[0])).toEqual(line);
          }
          pair!.cue(d.duration+80);pair!.pan(-150);
          expect(pair!.snapshot()).toEqual({frame:d.duration,divide:34,ready:false});
          pair!.ready();pair!.cue(-2);pair!.pan(200);
          expect(pair!.snapshot()).toEqual({frame:0,divide:66,ready:true});
        }
        expect(JSON.stringify(r)).toBe(before);
      }
    }
  });
  it('matches the written location and the soundscape on every return',()=>{
    expect(locationOf(steps.find(b=>b.id==='delivered')!)).toBe('怡红院 · 门内');
    for(const b of steps.filter(b=>b.section==='visit')){
      expect(b.place).toBeDefined();
      expect(locationOf(b)).toContain(story.rambles[gardenOf(b)].name);
    }
    const home=steps.filter(b=>b.road);
    expect(home[0].id).toBe('pledge');
    expect(home.every(b=>b.section==='dawn'&&locationOf(b).includes('路上')&&gardenOf(b)==='peach')).toBe(true);
  });
  it('a paused or hidden mirror does not notify listeners repeatedly',()=>{
    const pair=pairFor(run({answer:'shut',window:'name',hillside:'wait',return:'finish'})[0])!;
    let hits=0;
    const off=pair.subscribe(()=>hits++);
    pair.ready();pair.ready();pair.cue(30);pair.cue(NaN);pair.pan(Infinity);
    off();pair.cue(31);
    expect(hits).toBe(2);
  });
});
