import {describe,expect,it} from 'vitest';
import corpus from '../data/canon/corpus/manifest.json';
import garden from '../data/canon/garden-shots.json';
import repertory from '../data/canon/repertory.json';
import {titleAt,volumes} from '../src/journey/volumes';

const steps=volumes.flatMap(v=>v.steps);

describe('循迹入戏 · 题面与线索',()=>{
  it('keeps both choices out of the question, hint and unopened programme title',()=>{
    expect(new Set(steps.map(s=>s.hint)).size).toBe(steps.length);
    for(const step of steps){
      const {sceneId,question,hint,answer,other,curtain}=step;
      expect(question,sceneId).toMatch(/？$/);
      expect(hint.trim(),sceneId).not.toBe('');
      expect(hint.length,sceneId).toBeLessThanOrEqual(32);
      if(curtain!==undefined)expect(curtain,sceneId).toMatch(/^[\p{Script=Han}]{2,8}$/u);
      for(const choice of [answer,other]){
        for(const line of [question,hint,titleAt(step,false)])expect(line,sceneId).not.toContain(choice);
      }
    }
  });
  it('covers revealing individual shots and restores the reviewed title after solving',()=>{
    for(const step of steps){
      const shots=garden.shots.filter(s=>s.sceneId===step.sceneId);
      const title=(garden.programs as Record<string,string>)[step.sceneId]??shots[0].label;
      expect(titleAt(step,true),step.sceneId).toBe(title);
      expect(titleAt(step,false),step.sceneId).toBe(step.curtain??title);
      for(const shot of shots)expect(step.curtain??shot.label,step.sceneId).not.toContain(step.answer);
    }
  });
  it('keeps words quoted in a hint within the highlighted extract of the corresponding edition',()=>{
    for(const step of steps){
      const scene=repertory.scenes.find(s=>s.id===step.sceneId)!;
      const edition=scene.chapter<=80?'original80':'cheng120';
      expect(step.sceneId.split('.').slice(0,2)).toEqual([edition,String(scene.chapter).padStart(3,'0')]);
      const focus=scene.beats.find(b=>b.id===step.beatId)!.highlight!;
      const chapter=corpus.chapters.find(c=>c.chapter===scene.chapter)!;
      const paragraph=chapter.paragraphs.find(p=>p.id===focus.paragraphId)!;
      // Split at the original offsets before comparing simplified 我们姑娘 with 我們姑娘.
      const excerpt=paragraph.text.slice(focus.start,focus.end).replaceAll('們','们');
      for(const [,word] of step.hint.matchAll(/“([^”]+)”/gu))expect(excerpt,step.sceneId).toContain(word);
    }
  });
});
