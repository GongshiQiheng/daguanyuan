/// <reference types="node" />
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import corpus from '../data/canon/corpus/manifest.json';
import garden from '../data/canon/garden-shots.json';
import repertory from '../data/canon/repertory.json';
import variations from '../data/canon/repertory-variations.json';
import play from '../data/canon/garden-replies.json';
import {splitChapter} from '../src/repertory/reading';

const {anchors,routes}=play;
const scenes=anchors.map(a=>repertory.scenes.find(s=>s.id===a.sceneId)!);
const beats=anchors.map((a,i)=>scenes[i].beats.find(b=>b.id===a.beatId)!);
const fork=(index:number)=>variations.variations.find(v=>v.sceneId===anchors[index].sceneId)!;
const [door,delivery]=[fork(0),fork(2)];

function shortLine(line:string,max:number){
  expect(line).toMatch(/^\S+$/u);
  expect(Array.from(line).length,line).toBeLessThanOrEqual(max);
}

describe('回话 · 虚构串演',()=>{
  it('keeps the entire play fictional and binds each borrowed action to its exact reviewed passage',()=>{
    expect(play).toMatchObject({version:1,kind:'fiction',reviewStatus:'staging_checked',title:'回话'});
    expect(anchors.map(a=>[a.sceneId,a.beatId])).toEqual([
      ['original80.026.closed-door','call-2'],
      ['original80.034.railing','moment'],
      ['original80.034.revisit','deliver']
    ]);
    for(const [i,{sceneId,beatId,chapterSha256,paragraphId,start,end}] of anchors.entries()){
      const {chapter,placeId}=scenes[i];
      expect(garden.shots.find(s=>s.sceneId===sceneId&&s.beatId===beatId)).toMatchObject({chapter,placeId});
      const source=corpus.chapters.find(c=>c.chapter===chapter)!;
      const bytes=readFileSync('data/canon/corpus/'+source.path);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(chapterSha256);
      expect(source.sha256).toBe(chapterSha256);
      expect(scenes[i].chapterSha256).toBe(chapterSha256);
      expect(beats[i].highlight).toEqual({paragraphId,start,end});
      const paragraphs=splitChapter(chapter,bytes.toString('utf8')).paragraphs;
      expect(paragraphs[paragraphId].slice(start,end)).toContain(['是我，還不開么','睡下了','家常舊的'][i]);
      if(i===0)expect(paragraphs[paragraphId].slice(0,start)).toContain('都睡下了，明兒再來罷');
      if(i===2)expect(paragraphs['collated-034-p0007']).toContain('寶玉想了一想，便伸手拿了兩條手帕子撂與晴雯');
      if(i!==1)expect(fork(i)).toMatchObject({after:beatId,chapterSha256,anchor:{paragraphId,start,end}});
    }
  });

  it('uses only the staged cast, with Chunxian giving the warning and Qingwen stopping before the indoor cut',()=>{
    expect(beats.map(b=>b.actors.map(a=>[a.id,a.cue]))).toEqual([
      [['qingwen','listen']],
      [['chunxian','gesture'],['qingwen','walk']],
      [['qingwen','talk'],['daiyu','listen']]
    ]);
    expect(beats.map(b=>b.voices)).toEqual([['daiyu'],[],[]]);
    for(const r of routes){
      expect(r.arrival).toMatch(/^春纤.*摆手.*“睡下了。”[^“”]*晴雯[^“”]*$/u);
      expect(r.delivery).toMatch(/^晴雯.*放下.*旧帕.*想起.*黛玉.*叫住/u);
      expect(r.delivery).not.toContain('春纤');
      const memory=r.origin==='ask'?/隔门/u:/门槛/u;
      expect(r.memory).toMatch(memory);
      expect(r.delivery).toMatch(memory);
      shortLine(r.memory,18);
      shortLine(r.arrival,beats[1].durationMs/200);
      shortLine(r.delivery,beats[2].durationMs/200);
      shortLine(r.question,22);
      expect(r.question.endsWith('？')).toBe(true);
    }
  });

  it('carries both door decisions through both replies, with four endings and new lines fitted to the original blocking',()=>{
    expect(routes.map(r=>r.origin)).toEqual(['ask','open']);
    const lines=new Set<string>(),endings=new Set<string>();
    for(const r of routes){
      const first=door.options.find(o=>o.id===r.origin)!;
      expect(first.beats.map(b=>b.id)).toEqual(r.origin==='ask'
        ?['if-voice','if-stay','if-own']:['if-listen','if-unbolt','if-face']);
      expect(r.choices.map(c=>c.id)).toEqual(['return-message','whose-hand']);
      for(const choice of r.choices){
        const reply=delivery.options.find(o=>o.id===choice.id)!;
        expect(choice.beats).toHaveLength(3);
        expect(choice.beats.map(b=>b.id)).toEqual(reply.beats.map(b=>b.id));
        shortLine(choice.title,8);
        shortLine(choice.result,22);
        endings.add(choice.result);
        for(const [i,b] of choice.beats.entries()){
          const model=reply.beats[i];
          expect(Object.keys(b).sort()).toEqual(['id','text']);
          expect(model.voices).toEqual([]);
          expect(model.actors.map(a=>[a.id,a.cue])).toEqual(i===1
            ?[['daiyu','talk'],['qingwen','listen']]:[['qingwen','talk'],['daiyu','listen']]);
          expect(b.text.startsWith(i===1?'黛玉':'晴雯')).toBe(true);
          expect(b.text).toMatch(/^[^“”]+“[^“”]+”$/u);
          expect(b.text).not.toBe(model.text);
          shortLine(b.text,model.durationMs/200);
          lines.add(b.text);
        }
      }
    }
    expect(lines.size).toBe(12);
    expect(endings.size).toBe(4);
  });
});
