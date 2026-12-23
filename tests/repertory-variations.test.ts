import {describe,expect,it} from 'vitest';
import {Vector3} from 'three';
import catalogue from '../data/canon/repertory.json';
import fiction from '../data/canon/repertory-variations.json';
import {validateVariations} from '../scripts/validate-repertory-variations.mjs';
import type {Repertory,RepertoryScene,Variation} from '../src/repertory/data';
import {allowedRepertory} from '../src/repertory/reading';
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
  it('publishes three explicit forks outside the book and honours progress',()=>{
    expect(validateVariations(fiction,catalogue)).toEqual({forks:3,alternatives:6,beats:18});
    expect(book.scenes.every(s=>s.beats.every(b=>!b.id.startsWith('if-')))).toBe(true);
    expect(allowedRepertory(book,25).fiction?.variations).toEqual([]);
    expect(allowedRepertory(book,26).fiction?.variations).toEqual([v[0]]);
    expect(allowedRepertory(book,47).fiction?.variations).toHaveLength(2);
    expect(allowedRepertory(book,48).fiction?.variations).toEqual(v);
    for(const [i,fork] of v.entries()){
      expect(variationFor(book,scene(i))).toBe(fork);
      expect(variationFor(book,{...scene(i),chapterSha256:'f'.repeat(64)})).toBeUndefined();
      expect(variationFor(book,{...scene(i),id:'saved.original80.if.example.4'})).toBeUndefined();
    }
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
