import {describe,expect,it,vi} from 'vitest';
import {steps} from '../src/demo/journey';
import {leaves,locate} from '../src/demo/Folio';

vi.mock('virtual:demo-book',async()=>{
  const {demoBook}=await vi.importActual<{demoBook:()=>unknown}>('../scripts/demo/book.mjs');
  return {default:demoBook()};
});

describe('原著对读',()=>{
  it('keeps all three chapters in source order and reaches their boundary paragraphs',()=>{
    expect(leaves).toHaveLength(77);
    for(const [n,count] of [[26,25],[27,19],[28,33]]){
      const chapter=leaves.filter(p=>p.chapter.number===n);
      expect(chapter.map(x=>x.n)).toEqual(Array.from({length:count},(_,i)=>i+1));
      expect(chapter.every(x=>x.text.trim()!==''&&x.chapter.revision)).toBe(true);
      if(n!==28)expect(leaves[locate([n,count]).index+1]).toMatchObject({n:1,chapter:{number:n+1}});
    }
  });
  it('only marks exact unique lines from the book and never attaches an invented line to a branch',()=>{
    const choices=Object.fromEntries(steps.filter(n=>n.choice).map(n=>[n.id,n.choice!.find(a=>a.canon)!.key]));
    const original=steps.filter(n=>Object.entries(n.when??{}).every(([k,v])=>v.includes(choices[k])));
    expect(original).toHaveLength(64);
    expect(original.filter(b=>!locate(b.source).quote).map(b=>b.id)).toEqual(['hush','answer','hollow','hillside','return']);
    for(const beat of steps){
      const {index,quote,before}=locate(beat.source);
      const p=leaves[index];
      expect([p.chapter.number,p.n]).toEqual(beat.source.slice(0,2));
      if(!original.includes(beat))expect(quote).toBeUndefined();
      if(!quote){expect(before).toBe(-1);continue;}
      expect(p.text.slice(before,before+quote.length)).toEqual(quote);
      expect(before).toBe(p.text.lastIndexOf(quote));
    }
    expect(()=>locate([26,26])).toThrow();
    expect(()=>locate([28,1,'虚构的演出'])).toThrow();
  });
});
