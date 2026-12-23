import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import type {Character,CanonEvent} from '../src/data/types';
import type {Repertory} from '../src/repertory/data';
import {allowedRepertory,matchesScene} from '../src/repertory/reading';
import {chapterLabel,chapterRequest,indexChapters,indexPeople} from '../src/repertory/gardenIndex';
import {LocalCanonProvider} from '../src/providers/LocalCanonProvider';

const read=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const book:Repertory=read('repertory'),garden:Character[]=read('characters'),events:CanonEvent[]=read('events');
const roles=(limit:number|null,input='')=>indexPeople(garden,allowedRepertory(book,limit),input,limit);
const chapters=(input:string,limit:number|null=null)=>indexChapters(LocalCanonProvider.visibleEvents(events,limit),
  allowedRepertory(book,limit),input);

describe('opening the book from the garden index',()=>{
  it('offers all portraits once while keeping map actions limited to the garden register',()=>{
    const all=roles(null);
    expect(all).toHaveLength(112);
    expect(new Set(all.map(c=>c.id)).size).toBe(all.length);
    expect(all.filter(c=>c.role?.modelId)).toHaveLength(100);
    expect(all.filter(c=>c.local).map(c=>c.id)).toEqual(garden.map(c=>c.id));
    expect(roles(null,' 香菱 ')).toMatchObject([{name:'香菱',local:false,caption:'人物谱 · 相关 15 场'}]);
    expect(roles(null,'英莲')[0].name).toBe('香菱');
    expect(indexPeople(garden,undefined,'',null)).toHaveLength(13);
    expect(indexChapters(events,undefined,'').flatMap(c=>c.events)).toEqual(events);
  });
  it('conceals later names, portraits, actions and acts when the reading limit changes',()=>{
    expect(roles(1,'香菱')).toHaveLength(0);
    expect(roles(1,'英莲')).toMatchObject([{name:'甄英莲',role:{modelId:null}}]);
    expect(roles(30,'龄官')).toHaveLength(0);
    expect(roles(30,'花下女孩')).toMatchObject([{name:'花下女孩',role:{modelId:null}}]);
    expect(roles(37,'妙玉')[0].caption).toContain('园中资料待解锁');
    expect(roles(79,'秋菱')).toHaveLength(0);
    expect(roles(80,'秋菱')).toMatchObject([{name:'香菱'}]);
    expect(chapters('第48回',47)).toHaveLength(0);
    expect(chapters('',37).map(c=>c.chapter)).toEqual(Array.from({length:37},(_,i)=>i+1));
  });
  it('resolves each heading exactly, including partial Chinese numerals and full-width digits',()=>{
    const all=chapters('');
    expect(all).toHaveLength(120);
    expect(all.flatMap(c=>c.events)).toEqual(events);
    expect(all.flatMap(c=>c.scenes)).toEqual(book.scenes);
    for(const {chapter:n} of all){
      expect(chapters(chapterLabel(n)).map(c=>c.chapter)).toEqual([n]);
    }
    expect([7,10,100,101,110,120].map(chapterLabel)).toEqual(
      ['第七回','第十回','第一百回','第一百零一回','第一百一十回','第一百二十回']);
    for(const [query,n] of [['七回',7],['第４８回',48],['４８',48],['百〇一回',101],['第三十七回',37]] as const){
      expect(chapters(query).map(c=>c.chapter)).toEqual([n]);
    }
    expect(chapters('121')).toHaveLength(0);
  });
  it('goes to an exact shot or preserves multiple matching scenes in a chapter',()=>{
    const [poem]=chapters('香菱学诗');
    expect(chapterRequest(poem.scenes)).toEqual({shot:{sceneId:'original80.048.learn-poetry',beatId:'ask'}});
    const [all]=chapters('第48回');
    expect(all.scenes.map(s=>s.id)).toEqual(['original80.048.learn-poetry','original80.048.rhyme',
      'original80.048.picture','original80.048.dream-verse']);
    expect(chapterRequest(all.scenes,'第48回')).toEqual({library:true,query:'第四十八回'});
    const part=chapters('林黛玉').find(c=>c.chapter===48)!;
    expect(part.scenes.map(s=>s.id)).toEqual(['original80.048.learn-poetry','original80.048.rhyme','original80.048.picture']);
    const request=chapterRequest(part.scenes,'林黛玉');
    expect(request).toEqual({library:true,query:'第四十八回 林黛玉'});
    expect(book.scenes.filter(s=>matchesScene(s,request.query!,book.characters))).toEqual(part.scenes);
    expect(chapters(request.query!)).toEqual([part]);
  });
});
