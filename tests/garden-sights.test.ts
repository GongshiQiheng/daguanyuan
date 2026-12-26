/// <reference types="node" />
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import corpus from '../data/canon/corpus/manifest.json';
import repertory from '../data/canon/repertory.json';
import garden from '../data/canon/garden-shots.json';
import book from '../data/canon/garden-sights.json';
import {nextSight,readableSights} from '../src/journey/sights';
import {splitChapter} from '../src/repertory/reading';
import {walkingLines} from '../src/scene/walkingLines';

const {sights}=book;
const sha256=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');

describe('循文寻景',()=>{
  it('offers one short sight per playable walk, keeping the clue and interpretation separate from the quotation',()=>{
    expect(book).toMatchObject({version:1,reviewStatus:'staging_checked',kind:'garden_sights'});
    expect(sights).toHaveLength(15);
    expect(sights.map(s=>s.placeId).sort()).toEqual(Object.keys(walkingLines).sort());
    expect(new Set(sights.map(s=>s.title)).size).toBe(sights.length);
    for(const {placeId,title,clue,caption,quote} of sights){
      for(const [text,min,max] of [[title,4,6],[clue,14,26],[caption,20,44],[quote,8,36]] as const){
        expect(text.trim(),placeId).toBe(text);
        expect(Array.from(text).length,placeId).toBeGreaterThanOrEqual(min);
        expect(Array.from(text).length,placeId).toBeLessThanOrEqual(max);
      }
      expect(clue,placeId).not.toContain(quote);
      expect(caption,placeId).not.toContain(quote);
    }
  });

  it('points to an original staged beat at this exact location, in its own paragraph and chapter',()=>{
    for(const {placeId,sceneId,beatId,paragraphId} of sights){
      const shot=garden.shots.find(s=>s.sceneId===sceneId&&s.beatId===beatId);
      expect(shot,placeId).toMatchObject({placeId});
      expect(sceneId,placeId).toMatch(/^original80\./);
      const scene=repertory.scenes.find(s=>s.id===sceneId)!;
      expect(scene,sceneId).toMatchObject({placeId,certainty:'explicit',chapter:shot!.chapter});
      const beat=scene.beats.find(b=>b.id===beatId)!;
      // A landscape detail can precede the action highlighted by the stage.
      expect(beat.highlight?.paragraphId,sceneId).toBe(paragraphId);
      expect(beat.actors.length,sceneId).toBeGreaterThan(0);
    }
  });

  it('recovers every continuous quotation at its original JS offsets in the checked and public texts',()=>{
    for(const {sceneId,paragraphId,start,end,quote} of sights){
      const scene=repertory.scenes.find(s=>s.id===sceneId)!;
      const chapter=corpus.chapters.find(c=>c.chapter===scene.chapter)!;
      const paragraph=chapter.paragraphs.find(p=>p.id===paragraphId)!;
      expect(chapter.sha256,sceneId).toBe(scene.chapterSha256);
      expect(Number.isInteger(start)&&start>=0&&end===start+quote.length,sceneId).toBe(true);
      expect(paragraph.text.slice(start,end),sceneId).toBe(quote);
      for(const root of ['data/canon','public/data']){
        const bytes=readFileSync(root+'/corpus/'+chapter.path);
        expect(sha256(bytes),root+' '+sceneId).toBe(chapter.sha256);
        const text=splitChapter(scene.chapter,bytes.toString('utf8')).paragraphs[paragraphId];
        expect(text,sceneId).toBe(paragraph.text);
        expect(text.slice(start,end),sceneId).toBe(quote);
      }
    }
  });

  it('respects all 120 reading limits, including visits to places whose earlier scenes are already unlocked',()=>{
    const events=sights.map(s=>garden.shots.find(g=>g.sceneId===s.sceneId&&g.beatId===s.beatId)!);
    for(let limit=1;limit<=120;limit++){
      const expected=events.filter(e=>e.chapter<=limit);
      expect(readableSights(limit).map(s=>s.shot),String(limit)).toEqual(expected);
    }
    // Knocking at the door is chapter 26. The bed curtains are a different scene in chapter 41.
    expect(readableSights(40).some(s=>s.placeId==='yihongyuan')).toBe(false);
    expect(readableSights(41).some(s=>s.placeId==='yihongyuan')).toBe(true);
    expect(readableSights(null).map(s=>s.shot)).toEqual(events);
  });

  it('can finish from any unlocked stop after a detour and never suggests a hidden or previously found sight',()=>{
    for(let limit=1;limit<=120;limit++){
      const route=readableSights(limit).map(s=>s.placeId);
      const hidden=sights.map(s=>s.placeId).filter(place=>!route.includes(place));
      if(hidden.length)expect(nextSight(hidden[0],[],limit)?.placeId).toBe(route[0]);
      for(const [index,origin] of route.entries()){
        // A reader may already have walked elsewhere before lowering the spoiler limit.
        const found=[...hidden,origin,...route.filter((_,i)=>i%3===1)];
        const expected=route.filter(id=>!found.includes(id));
        const visited:string[]=[];
        let current=origin;
        for(let i=0;i<route.length;i++){
          const next=nextSight(current,found,limit);
          if(!next)break;
          current=next.placeId;
          visited.push(current);
          found.push(current);
        }
        const distance=(id:string)=>(route.indexOf(id)-index+route.length)%route.length;
        expect(visited,limit+' / '+origin).toEqual(expected.sort((a,b)=>distance(a)-distance(b)));
        expect(nextSight(current,found,limit)).toBeUndefined();
      }
    }
  });
});
