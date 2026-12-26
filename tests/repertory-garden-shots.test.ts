import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {siteShots,siteTitles,shotKey,atSite,forCourt} from '../src/repertory/court';
import {courtProgram} from '../src/repertory/courtProgram';
import {allowedRepertory,buildTimeline,momentAt} from '../src/repertory/reading';
import type {Repertory} from '../src/repertory/data';
import {placementFor,siteFrame,sitePoint} from '../src/scene/sitePlacements';
import manifest from '../public/scene-manifest.json';
import type {ScenePlace} from '../src/data/types';

const file=(p:string)=>readFileSync(p,'utf8');
const book:Repertory=JSON.parse(file('data/canon/repertory.json'));
const report=file('reports/acceptance/repertory/SOURCE_REVIEW.md');
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const keys=new Set(siteShots.map(shotKey));

describe('in-garden performances',()=>{
  it('only maps unique public actions with reviewed sources to the garden',()=>{
    expect(keys.size).toBe(siteShots.length);
    const located=book.scenes.filter(scene=>scene.certainty==='explicit');
    expect(keys).toEqual(new Set(located.flatMap(s=>s.beats.map(b=>s.id+'/'+b.id))));
    const summary=report.split('## 园中看戏与原文对照')[1].split('## 复算')[0];
    for(const f of ['data/canon/garden-shots.json','src/scene/sitePlacements.ts','src/scene/bambooCourtShots.ts','src/scene/pavilionShots.ts',
    'src/scene/towerShots.ts','src/scene/pictureShots.ts','src/scene/festivalShots.ts','src/repertory/festival.ts',
    'src/repertory/pictureCamera.ts','src/repertory/studyVisitsCamera.ts','src/repertory/studyVisitsActions.ts','src/repertory/studyVisitsPen.ts',
    'src/repertory/creekArrival.ts','src/repertory/manuscript.ts',
    'src/scene/CourtCast.tsx','src/scene/courtAssets.ts','src/scene/interiorSets.ts','src/scene/studyScale.ts','src/scene/studyObjects.ts',
    'src/repertory/courtProgram.ts'])
      expect(report).toContain('| '+f+' | '+hash(file(f))+' |');
    expect(summary).toContain('、'+siteShots.length+' 镜');
    for(const shot of siteShots){
      const line=summary.split('\n').filter(l=>l.includes('`'+shotKey(shot)+'`'));
      expect(line).toHaveLength(1);
      expect(line[0]).toContain('| '+shot.label+' |');
      expect(atSite(shot,shot.placeId)).toBe(shot);
      expect(atSite(shot,'not-a-place')).toBeUndefined();
      expect(atSite({...shot,beatId:'if-face'},shot.placeId)).toBeUndefined();
    }
  });

  it('maps a continuous range in the same chapter, with no missing on-screen actors',()=>{
    for(const sid of new Set(siteShots.map(s=>s.sceneId))){
      const scene=book.scenes.find(s=>s.id===sid)!;
      expect(scene.certainty).toBe('explicit');
      const group=siteShots.filter(s=>s.sceneId===sid);
      expect(!!siteTitles[sid]).toBe(group.length>1);
      const first=scene.beats.findIndex(b=>b.id===group[0].beatId);
      const subset=allowedRepertory(book,scene.chapter);
      const local=buildTimeline(group.map((_,i)=>scene.beats[first+i]));
      const full=buildTimeline(scene.beats);
      const hidden=allowedRepertory(book,scene.chapter-1);
      for(const [j,shot] of group.entries()){
        expect(forCourt(shot.placeId,scene.chapter-1)).not.toContain(shot);
        expect(forCourt(shot.placeId,scene.chapter)).toContain(shot);
        expect(()=>courtProgram(hidden,shot)).toThrow();
        const {start,scores,shots}=courtProgram(subset,shot);
        expect(shots).toEqual(group);
        expect(start).toBe(j);
        expect(scores[j].beat.highlight).toBeDefined();
        expect(scores[j].visible.map(a=>a.id)).toEqual(scene.beats[first+j].actors.map(a=>a.id));
        expect(scores[j].away).toEqual([]);
        for(const ms of [0,1,Math.floor(scores[j].beat.durationMs/2),scores[j].beat.durationMs-1]){
          const a=momentAt(scene.beats,full.starts[first+j]+ms);
          const b=momentAt(scores.map(s=>s.beat),local.starts[j]+ms);
          expect(a.beat.id).toBe(shot.beatId);
          expect(b.beat.id).toBe(a.beat.id);
          expect(b.fraction).toBe(a.fraction);
        }
      }
    }
  });

  it('keeps authored camera frames finite across the screen sizes and centred on the same place',()=>{
    for(const shot of siteShots){
      const place=manifest.places.find(p=>p.id===shot.placeId) as unknown as ScenePlace;
      const placement=placementFor(shot);
      expect(placement).toBeDefined();
      const base=sitePoint(place,shot,[0,0,0]);
      expect(base[1]).toBeGreaterThanOrEqual(0);
      for(const [w,h]of [[1470,753],[390,844],[320,650],[844,390]]){
        const {position,target,vertical}=siteFrame(place,shot,w,h);
        expect([...position,...target,vertical].every(Number.isFinite)).toBe(true);
        expect(vertical).toBeLessThan(90);
        expect(vertical).toBeGreaterThan(18);
        expect(Math.hypot(...target.map((v,i)=>v-base[i]))).toBeLessThan(4);
        expect(Math.hypot(...position.map((v,i)=>v-target[i]))).toBeGreaterThan(1.76);
      }
    }
  });
});
