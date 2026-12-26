import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {allowedRepertory} from '../src/repertory/reading';
import {courtProgram} from '../src/repertory/courtProgram';
import {answerShot,laterVisit} from '../src/repertory/replies';
import {shotKey,siteShots} from '../src/repertory/court';
import {placementFor} from '../src/scene/sitePlacements';
import {fictionCue} from '../src/repertory/fictionCue';
import lines from '../data/canon/garden-replies.json';

const book:Repertory=JSON.parse(readFileSync('public/data/repertory.json','utf8'));
const [door,,delivery]=lines.anchors;
const first=book.fiction!.variations.find(f=>f.sceneId===door.sceneId)!;
const next=book.fiction!.variations.find(f=>f.sceneId===delivery.sceneId)!;
const original=JSON.stringify(book),publicShots=JSON.stringify(siteShots);
it('hides the whole continuation until the reader has reached the second scene',()=>{
  for(const option of first.options){
    expect(laterVisit(first,option.id,33)).toBeUndefined();
    expect(laterVisit(first,option.id,34)).toBeDefined();
    const entry=laterVisit(first,option.id,null)!;
    expect(()=>courtProgram(allowedRepertory(book,33),entry)).toThrow();
    expect(()=>courtProgram(allowedRepertory(book,34),entry)).not.toThrow();
    expect(laterVisit({...first,chapterSha256:'stale'},option.id,null)).toBeUndefined();
  }
  expect(laterVisit(first,'missing',null)).toBeUndefined();
  expect(laterVisit(next,first.options[0].id,null)).toBeUndefined();
});
it.each(lines.routes)('remembers only the door choice $origin through two scenes and a second decision',route=>{
  const entrance=laterVisit(first,route.origin,null)!;
  const bridge=courtProgram(book,entrance);
  expect(bridge.reply?.route).toEqual(route);
  expect(bridge.fiction).toBeUndefined();
  expect(bridge.shots.map(shotKey)).toEqual(lines.anchors.slice(1).map(shotKey));
  expect(bridge.scores.map(s=>s.beat.text)).toEqual([route.arrival,route.delivery]);
  expect(bridge.reply?.resume).toMatchObject({sceneId:delivery.sceneId,beatId:'inscribe'});
  expect(bridge.reply?.resume.fiction).toBeUndefined();
  expect(answerShot(bridge.reply!,'unknown')).toBeUndefined();
  for(const choice of route.choices){
    const cue=answerShot(bridge.reply!,choice.id)!;
    const result=courtProgram(book,cue);
    expect(result.reply?.choice).toEqual(choice);
    expect(result.reply?.route.memory).toBe(route.memory);
    expect(result.scores.map(s=>s.beat.text)).toEqual(choice.beats.map(b=>b.text));
    const baseline=courtProgram(book,fictionCue(next,next.options.find(o=>o.id===choice.id)!)!);
    expect(result.scores.map(s=>s.beat.text)).not.toEqual(baseline.scores.map(s=>s.beat.text));
    expect(baseline.reply).toBeUndefined();
    for(const program of [bridge,result])for(const [i,shot] of program.shots.entries()){
      const score=program.scores[i];
      expect(shot.fiction?.reply?.origin).toBe(route.origin);
      expect(score).toMatchObject({siteFiction:true});
      expect(score.beat.highlight).toBeUndefined();
      expect(score.beat.paragraphIds).toEqual([]);
      expect(score.beat.observations).toEqual([]);
      expect(score.id).toBe(shotKey(shot));
      expect(score.visible.length).toBe(score.beat.actors.length);
      expect(score.night).toBe(placementFor(shot).night);
    }
    const stale=structuredClone(cue);
    stale.fiction!.reply!.origin='forged';
    expect(()=>courtProgram(book,stale)).toThrow();
    const mismatch=structuredClone(cue);
    mismatch.fiction!.optionId=route.choices.find(c=>c!==choice)!.id;
    expect(()=>courtProgram(book,mismatch)).toThrow();
  }
  expect(JSON.stringify(book)).toBe(original);
  expect(JSON.stringify(siteShots)).toBe(publicShots);
});
