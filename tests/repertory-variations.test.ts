import {describe,expect,it} from 'vitest';
import {Vector3} from 'three';
import catalogue from '../data/canon/repertory.json';
import fiction from '../data/canon/repertory-variations.json';
import {validateVariations} from '../scripts/validate-repertory-variations.mjs';
import type {Repertory,RepertoryScene,Variation} from '../src/repertory/data';
import {allowedRepertory} from '../src/repertory/reading';
import {rememberEnding,compareEndings} from '../src/repertory/TrialEcho';
import {variationFor} from '../src/repertory/Variations';
import {stagePlan,propState,viewAt} from '../src/repertory/director';
import {answerContacts,boltAt} from '../src/repertory/alternateDoor';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {stageCues} from '../src/repertory/sound';
import {stillPhase} from '../src/repertory/stagePhase';
import {readActor,palm} from './performerFixture';

const book={...catalogue,fiction} as Repertory;
const available=new Set(book.characters.filter(x=>x.modelId).map(x=>x.id));
const v=fiction.variations as Variation[];
const scene=(i:number)=>book.scenes.find(s=>s.id===v[i].sceneId)!;

describe('separate local variations',()=>{
  it('shows the difference only after both endings from the same reviewed fork',()=>{
    for(const original of v){
      const fork=structuredClone(original);
      const [left,right]=fork.options;
      const initial=new Set<string>();
      const first=rememberEnding(initial,fork,left);
      expect(rememberEnding(first,fork,left)).toBe(first);
      expect(rememberEnding(first,fork,{...right})).toBe(first);
      expect(compareEndings(first,fork)).toBeUndefined();
      const completed=rememberEnding(first,original,original.options[1]);
      expect(compareEndings(completed,fork)).toBe(fork.contrast);
      expect(compareEndings(completed,{...fork,chapterSha256:'0'.repeat(64)})).toBeUndefined();
      expect(initial.size).toBe(0);
      for(const other of v)if(other!==original)expect(compareEndings(completed,other)).toBeUndefined();
    }
  });
  it('publishes eleven explicit forks outside the book and honours each chapter boundary',()=>{
    expect(validateVariations(fiction,catalogue)).toEqual({forks:11,alternatives:22,beats:66});
    expect(book.scenes.every(s=>s.beats.every(b=>!b.id.startsWith('if-')))).toBe(true);
    expect(allowedRepertory(book,17).fiction?.variations).toEqual([]);
    expect(allowedRepertory(book,76).fiction?.variations).toEqual(v);
    for(const [i,fork] of v.entries()){
      expect(variationFor(book,scene(i))).toBe(fork);
      const chapter=scene(i).chapter;
      const before=allowedRepertory(book,chapter-1),at=allowedRepertory(book,chapter);
      expect(variationFor(before,scene(i))).toBeUndefined();
      expect(variationFor(at,scene(i))).toBe(fork);
      const models=new Set(at.characters.filter(c=>c.modelId).map(c=>c.id));
      for(const o of fork.options)for(const b of o.beats){
        expect(stagePlan(scene(i),b,models,true)?.visible).toEqual(b.actors);
      }
      expect(variationFor(book,{...scene(i),chapterSha256:'f'.repeat(64)})).toBeUndefined();
      expect(variationFor(book,{...scene(i),id:'saved.original80.if.example.4'})).toBeUndefined();
    }
  });
  it('keeps each new exchange between the same two performers with an assigned response',()=>{
    const bad=(edit:(v:Variation)=>void)=>{
      const copy=structuredClone(fiction);
      edit(copy.variations.find(f=>f.sceneId==='original80.076.tea') as Variation);
      expect(()=>validateVariations(copy,book)).toThrow();
    };
    bad(s=>s.options[0].beats.pop());
    bad(s=>s.options[0].beats[1].actors[1].cue='talk');
    bad(s=>s.options[0].beats[0].actors[1].slot='inner');
    bad(s=>s.options[0].beats[0].actors[1]=s.options[1].beats[0].actors[1]);
    bad(s=>s.options[0].beats[0].voices.push('original80.076.tea'));
  });
  it('refuses dialogue disguised as source text, offstage actors, mixed sides, commands or moved cuts',()=>{
    const bad=(edit:(v:Variation)=>void)=>{
      const copy=structuredClone(fiction);
      edit(copy.variations[0] as Variation);
      expect(()=>validateVariations(copy,book)).toThrow();
    };
    bad(s=>s.anchor.start++);
    bad(s=>s.after='reply-2');
    bad(s=>s.options[0].beats[1].highlight=s.anchor);
    bad(s=>s.options[0].beats[1].actors[0].id='baoyu');
    bad(s=>s.options[0].beats[0].actors[0].slot='outer');
    bad(s=>Object.assign(s,{command:'talk'}));
    bad(s=>s.options[1].beats[0].id='laughter');
    bad(s=>s.options[0].beats[2].paragraphIds.push(s.anchor.paragraphId));
  });
  it('frames the complete cast of each independent cut on desktop and phones',()=>{
    for(const [i,fork] of v.entries())for(const o of fork.options)for(const b of o.beats){
      for(const compact of [true,false]){
        const p=stagePlan(scene(i),b,available,compact)!;
        expect(p.visible).toEqual(b.actors);
        expect(p.away).toEqual([]);
        for(const t of [0,.18,stillPhase(p),.715,1]){
          const f=viewAt(p,t,compact?1.1:1.78,'director');
          expect([...f.eye,...f.aim,f.fov].every(Number.isFinite)).toBe(true);
        }
      }
    }
  });
});

it('allows the bolt to move in exactly one response and never opens the book’s door early',()=>{
  const s=scene(0) as RepertoryScene;
  for(const b of [...s.beats,...v[0].options.flatMap(o=>o.beats)]){
    const p=stagePlan(s,b,available,false)!;
    if(b.id==='if-unbolt'){
      expect(stageCues(p).some(a=>a.sound==='hinge')).toBe(true);
      expect(propState(p,.49).gate).toBe(0);
      expect(boltAt(.49).visible).toBe(false);
      expect(propState(p,1).gate).toBeGreaterThan(.89);
      expect(propState(p,0).gate).toBe(0);
    }else if(b.id==='if-face'){
      expect(propState(p,0).gate).toBeGreaterThan(.89);
      expect(p.visible.map(a=>a.id)).toEqual(['daiyu','qingwen']);
    }else{
      expect([0,.1,.28,.51,.9,1].map(t=>propState(p,t).gate)).toEqual([0,0,0,0,0,0]);
      expect(stageCues(p).some(a=>a.sound==='hinge')).toBe(false);
    }
  }
});

it('keeps both hands on the crossbar and then on the moving panels, also after a seek',()=>{
  let error=0,n=0;
  for(const b of v[0].options.flatMap(o=>o.beats)){
    const p=stagePlan(scene(0),b,available,false)!;
    for(const a of p.visible){
      const {rig,root}=readActor(a.id);
      for(let i=0;i<181;i++){
        const t=((i*79)%181)/180;
        poseActor(rig,root,p,a,t,false,actorPhase(a.id),null,null);
        for(const c of answerContacts(p,a.id,t)){
          if(c.weight<.999)continue;
          n++;error=Math.max(error,palm(rig,c.side).distanceTo(new Vector3(...c.point)));
        }
      }
    }
  }
  expect(n).toBeGreaterThan(180);
  expect(error).toBeLessThan(.003);
});
