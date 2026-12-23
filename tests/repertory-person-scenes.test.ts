import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import Library,{type Shelf} from '../src/repertory/Library';
import {stagePlan} from '../src/repertory/director';
import {continuationEntry,personScenes} from '../src/repertory/personScenes';
import {allowedRepertory} from '../src/repertory/reading';
import {cardFor} from '../server/ensemble.mjs';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
data.fiction=JSON.parse(readFileSync('data/canon/repertory-variations.json','utf8'));
const models=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const scene=(id:string)=>data.scenes.find(s=>s.id==='original80.'+id)!;
const entry=(id:string,key:string,compact=false)=>personScenes(data,id,compact).find(e=>e.scene===scene(key))!;
function library(shelf:Shelf,limit:number|null,key:string,compact=false){
  const book=allowedRepertory(data,limit);
  const stop=()=>{throw Error('Opening a profile must not play or select a scene')};
  return renderToStaticMarkup(createElement(Library,{data:book,current:scene(key),compact,shelf,
    dismiss:stop,choose:stop,follow:stop,open:stop}));
}

it.each([false,true])('lists every unlocked association once in source order and uses the first visible cast, compact %s',compact=>{
  for(const {id} of data.characters){
    const rows=personScenes(data,id,compact);
    const all=data.scenes.filter(s=>s.characterIds.includes(id)||s.mentionedIds.includes(id));
    expect(rows.map(e=>e.scene.id),id).toEqual(all.map(s=>s.id));
    for(const {scene:s,index,role,fullCast} of rows){
      const visible=(small:boolean)=>s.beats.findIndex(b=>stagePlan(s,b,models,small)?.visible.some(a=>a.id===id));
      const first=visible(compact),full=visible(false);
      const heard=s.beats.findIndex(b=>b.voices.includes(id));
      const key=id+' '+s.id;
      if(role==='visible'){
        expect(index,key).toBe(first>=0?first:full);
        expect(fullCast,key).toBe(compact&&first<0);
        expect(index,key).toBeGreaterThanOrEqual(0);
      }else{
        expect(full,key).toBe(-1);
        expect(fullCast,key).toBe(false);
        if(role==='voice'){
          expect(index,key).toBe(heard);
          expect(heard,key).toBeGreaterThanOrEqual(0);
        }else{
          expect(heard,key).toBe(-1);
          expect(s.mentionedIds,key).toContain(id);
          expect(index,key).toBe(0);
        }
      }
    }
  }
});

it('prefers a later appearance to an earlier voice, and never invents a cameo',()=>{
  expect(entry('xiren','023.read-west')).toMatchObject({role:'visible',index:5});
  expect(entry('qingwen','026.closed-door')).toMatchObject({role:'visible',index:1});
  expect(entry('xiaohong','027.butterflies')).toMatchObject({role:'visible',index:2});
  expect(entry('baoyu','026.closed-door')).toMatchObject({role:'voice',index:3});
  expect(entry('daiyu','027.butterflies')).toMatchObject({role:'mentioned',index:0});
  expect(personScenes(data,'bodao').every(e=>e.role==='mentioned')).toBe(true);
});

it('uses the compact cast if possible and labels an opt-in to the full group',()=>{
  expect(entry('yingchun','037.poetry-club')).toMatchObject({index:0,fullCast:false});
  expect(entry('yingchun','037.poetry-club',true)).toMatchObject({index:1,fullCast:false});
  expect(entry('daishu','037.poetry-club',true)).toMatchObject({index:3,fullCast:true});
  const html=library({view:'people',personId:'daishu'},37,'037.poetry-club',true);
  expect(html).toContain('完整群像');
  expect(html).toContain('第 4 镜');
  expect(html).toContain('从头看整场《一炷香开社》');
  expect(html).not.toContain('秉烛待检');
});

it('keeps the pre-reveal label without promising a hidden model or a later alias',()=>{
  const early=allowedRepertory(data,30);
  expect(personScenes(early,'lingguan')).toMatchObject([{role:'script',index:0,fullCast:false}]);
  const html=library({view:'people',personId:'lingguan'},30,'030.revisit');
  expect(html).toContain('花下女孩');
  expect(html).toContain('分镜人物');
  expect(html).not.toContain('龄官');
  expect(html).not.toContain('近看三维造型');
  const child=library({view:'people',personId:'xiangling'},4,'004.lost-name');
  expect(child).toContain('甄英莲');
  expect(child).not.toContain('秋菱');
  expect(child).not.toContain('自由续演');
});

it('marks the limited curtain shot and only advertises verified continuation conditions at chapter 80',()=>{
  for(const id of ['qingwen','baoyu']){
    const html=library({view:'people',personId:id},51,'051.revisit');
    expect(html).toContain('宝玉藏身 · 晴雯只露手');
  }
  for(const person of data.characters){
    expect(continuationEntry(allowedRepertory(data,79).scenes,person.id)).toBeUndefined();
    expect(continuationEntry(data.scenes,person.id)).toBe(cardFor(person.id)?.entryCondition);
  }
  expect(continuationEntry(data.scenes,'qingwen')).toBeUndefined();
  const later=library({view:'people',personId:'xiangling'},80,'048.learn-poetry');
  expect(later).toContain(cardFor('xiangling')!.entryCondition);
});

it('reopens the original search and choice-only filter without starting a fictional take',()=>{
  const html=library({view:'scenes',part:'original80',trials:true,query:'晴雯'},80,'026.closed-door');
  expect(html).toContain('门里没听清');
  expect(html).not.toContain('凉榻撕扇');
  expect(html).toContain('试演');
});
