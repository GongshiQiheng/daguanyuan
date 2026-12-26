import {describe,it,expect} from 'vitest';
import {first,move,steps,restore,rewind,type Run} from '../src/demo/journey';
import {drive,gestures,resetControl} from '../src/demo/gesture';
import {readingTime,transcript,journalKey,startingProof} from '../src/demo/reading';

function until(id:string){
  let run:Run=first();
  while(run.current&&run.current.id!==id){
    const b=run.current;
    const cmd=b.choice?.find(a=>a.canon)?.key??
      (b.deduce&&!run.reply?b.deduce.find(a=>a.right)!.key:b.inspect?.[run.opened.length]?.key??'next');
    const next=move(run,cmd);
    if(next===run)throw Error(b.id);
    run=next;
  }
  expect(run.current?.id).toBe(id);
  return run;
}

describe('guided reading and transcript',()=>{
  it('changes the requested page, toggles only that page, and highlights an unlocked question',()=>{
    expect(journalKey('j')).toBe('notes');
    expect(journalKey('q','notes')).toBe('prove');
    expect(journalKey('l','prove')).toBe('lines');
    expect(journalKey('l','lines')).toBeNull();
    expect(journalKey('v','prove')).toBeUndefined();
    expect(startingProof(first(),[])).toBeUndefined();
    const run=until('return');
    expect(startingProof(run,[])).toBe('hill');
    expect(startingProof(run,['hill'])).toBe('silk');
    expect(startingProof(run,['hill','voice','silk'])).toBe('hill');
  });
  it('never automates a decision, inspection, deduction or gesture',()=>{
    for(const b of steps){
      if(b.choice||b.inspect||b.deduce||b.act)expect(readingTime(b)).toBeNull();
      else expect(readingTime(b)).toBeGreaterThanOrEqual(3400);
    }
    expect(readingTime(null)).toBeNull();
  });
  it('includes only previously inspected details and choices in the current run',()=>{
    const run=until('hush'),[a,b]=run.current!.inspect!;
    const seen=move(run,a.key);
    const row=transcript(seen).at(-1)!;
    expect(row.words.at(-1)?.text).toBe(a.detail);
    expect(row.words.map(w=>w.text)).not.toContain(b.detail);
    const choice=until('answer'),opened=move(choice,'open');
    const entries=transcript(opened);
    expect(entries.at(-1)?.fiction).toBe(true);
    expect(entries.at(-2)?.words.at(-1)?.text).toBe(choice.current!.choice!.find(a=>a.key==='open')!.name);
    expect(transcript(rewind(opened,choice.log.length))).toEqual(transcript(choice));
  });
  it('does not reveal the end of an action, or replay the hike after loading the stone inspection',()=>{
    const hill=until('hollow');
    expect(transcript(hill,true).at(-1)?.words[0].text).toBe(gestures.walk.thought);
    const save=restore(move(hill,hill.current!.inspect![0].key).log)!;
    expect(transcript(save).at(-1)?.words[0].text).toBe(hill.current!.line);
    const control=resetControl(!!save.opened.length);
    expect(control.played).toBe(true);
    for(const still of [true,false])expect(drive('walk',control,control.settled?1:0,0,still)).toBe(1);
  });
});
