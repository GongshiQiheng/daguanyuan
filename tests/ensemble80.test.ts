/// <reference types="node" />
import {readFileSync,statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import data from '../data/canon/ensemble80.json';
import type {Repertory} from '../src/repertory/data';

type Catalogue=typeof data;
type Chapter={chapter:number;sha256:string;paragraphs:{id:string;text:string}[]};
type Corpus={sourceEdition:string;reviewStatus:string;chapters:Chapter[]};
const {validateEnsemble80}:{
  validateEnsemble80:(d?:Catalogue,r?:Repertory,c?:Corpus)=>Catalogue['stats'];
}=createRequire(import.meta.url)('../scripts/validate-ensemble80.mjs');
const canon=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const repertory:Repertory=canon('repertory');
const corpus:Corpus=canon('corpus/manifest');
const person=(id:string,d=data)=>d.people.find(p=>p.id===id)!;
const quotes=(id:string)=>person(id).evidence.map(e=>e.quote);
const states=(id:string,n:number)=>person(id).evidence.find(e=>e.chapter===n)!.sceneRefs;
const rejected=(change:(draft:Catalogue)=>void,reason?:RegExp)=>{
  const draft=structuredClone(data);
  change(draft);
  expect(()=>validateEnsemble80(draft,repertory,corpus)).toThrow(reason);
};

describe('第八十回末的选证和出场限制',()=>{
  it('checks the reviewed public edition without writing the report or modifying inputs',()=>{
    const path='reports/acceptance/repertory/ENSEMBLE80.md';
    const before=statSync(path).mtimeMs;
    const json=JSON.stringify(data);
    const summary=validateEnsemble80();
    expect(summary).toEqual({
      people:20,eligibility:{contextual:12,restricted:4,indirect:1,departed:2,deceased:1},
      chapters:22,paragraphs:64,quotes:186,scenesSharingParagraphs:34,
    });
    expect(validateEnsemble80(data,repertory,corpus)).toEqual(summary);
    expect(JSON.stringify(data)).toBe(json);
    expect(statSync(path).mtimeMs).toBe(before);
    const report=readFileSync(path,'utf8');
    expect(report).toContain(createHash('sha256').update(json).digest('hex'));
    for (const p of data.people) {
      expect(p.currentLocation).toBeNull();
      expect(p.autoAppear).toBe(false);
      expect(report).toContain(p.recent);
      expect(p.evidence.some(e=>e.chapter>=70)).toBe(true);
      for (const e of p.evidence) {
        const chapter=corpus.chapters[e.chapter-1];
        expect(e.chapter).toBeLessThanOrEqual(80);
        const para=chapter.paragraphs.find(q=>q.id===e.paragraphId)!;
        expect(para.text.slice(e.start,e.end)).toBe(e.quote);
        expect(data.source.chapters.find(c=>c.chapter===e.chapter)!.sha256).toBe(chapter.sha256);
      }
    }
  });

  it('distinguishes illness, absence, palace messages and confirmed death',()=>{
    const members=(key:string)=>data.people.filter(p=>p.eligibility===key).map(p=>p.id).sort();
    expect(members('restricted')).toEqual(['baoqin','liwan','xiangling','xiangyun']);
    expect(members('indirect')).toEqual(['yuanchun']);
    expect(members('departed')).toEqual(['siqi','yingchun']);
    expect(members('deceased')).toEqual(['qingwen']);
    expect(quotes('liwan')).toContain('且李紈鳳姐二人又病著');
    expect(quotes('yuanchun')).toContain('元春又命太監送出金壽星一尊');
    expect(quotes('siqi')).toContain('那幾個媳婦不由分說，拉著司棋便出去了');
    expect(quotes('qingwen')).toContain('誰知他哥嫂見他一咽氣便回了進去');
    expect(quotes('qingwen')).toContain('走出來細看，不是別人，卻是林黛玉');
    expect(person('xiangling').addressAt80).toBe('秋菱');
    expect(person('xiangling').aliases).toContain('英莲');
    expect(quotes('xiangling')).toContain('問香菱家鄉父母。香菱皆答忘記');
    expect(quotes('xiangling')).toContain('香菱果跟隨寶釵去了，把前面路徑竟一心斷絕');
    expect(quotes('xiangling')).toContain('請醫診視服藥亦不效驗');
    expect(quotes('xiangyun')).toContain('寒塘渡鶴影');
    expect(quotes('tanchun')).toContain('因命丫鬟們快快關上');
    expect(quotes('zijuan')).toContain('進來見他們正吃茶');
  });

  it('does not infer that everyone in one paragraph participated in both scenes',()=>{
    for(const id of ['xiangling','xueyima']){
      const refs=person(id).evidence.filter(e=>e.paragraphId==='collated-080-p0005');
      expect(refs.length).toBeGreaterThan(0);
      for(const e of refs) expect(e.sceneRefs).toEqual([{sceneId:'original80.080.shelter',personInScene:'participant'}]);
    }
    expect(states('wangfuren',80)).toEqual([]); // first reference is the earlier report from the nurse
    const cast=(id:string)=>person(id).evidence.find(e=>e.paragraphId==='collated-080-p0008')!.sceneRefs;
    expect(cast('wangfuren')).toEqual([
      {sceneId:'original80.080.grievance',personInScene:'participant'},
      {sceneId:'original80.080.revisit',personInScene:'mentioned'},
    ]);
    for (const id of ['jiamu','tanchun','xiangyun','xichun','baoqin','xueyima','jiazheng']) {
      expect(cast(id).map(r=>r.personInScene)).toEqual(['unlisted','unlisted']);
    }
    expect(cast('yingchun').map(r=>r.personInScene)).toEqual(['participant','participant']);
    expect(quotes('yingchun')).toContain('一連住了三日，才往邢夫人那邊去');
    expect(quotes('yingchun')).toContain('又在邢夫人處住了兩日，就有孫紹祖的人來接去');
    expect(quotes('wangfuren')).toContain('不許在老太太跟前走漏一些風聲');
    expect(quotes('jiamu')).toContain('先辭過賈母及王夫人');
  });

  it('rejects widened permissions, aliases, locations, extra fields and reassigned identities',()=>{
    rejected(d=>{d.reviewStatus='draft';});
    rejected(d=>{d.sourceEdition='unreviewed';});
    rejected(d=>{d.editionId='cheng120';});
    rejected(d=>{d.throughChapter=81;});
    rejected(d=>{d.people.pop();});
    rejected(d=>{d.people[1]=d.people[0];});
    rejected(d=>{person('qingwen',d).eligibility='contextual';});
    rejected(d=>{person('siqi',d).eligibility='deceased';});
    rejected(d=>{person('liwan',d).autoAppear=true;});
    rejected(d=>{Object.assign(person('xiangyun',d),{currentLocation:'潇湘馆'});});
    rejected(d=>{Object.assign(person('tanchun',d),{present:true});});
    rejected(d=>{person('xiangling',d).addressAt80='英莲';});
    rejected(d=>{person('xiangling',d).aliases.pop();});
    rejected(d=>{person('baoqin',d).name='薛宝钗';});
    rejected(d=>{person('jiamu',d).witnessed='听到迎春全部诉苦。';},/since review/);
  });

  it('rejects substitutions even if an alternative excerpt is verbatim at valid offsets',()=>{
    const first=(d:Catalogue)=>d.people[0].evidence[0];
    rejected(d=>{first(d).chapter=81;});
    rejected(d=>{first(d).paragraphId='collated-081-p0001';});
    rejected(d=>{first(d).start++;});
    rejected(d=>{first(d).end=1e6;});
    rejected(d=>{person('xiangyun',d).evidence.find(e=>e.quote==='寒塘渡鶴影')!.quote='寒塘渡鹤影';},/source range/);
    rejected(d=>{const e=first(d); e.start++;e.quote=e.quote.slice(1);},/since review/);
    rejected(d=>{d.people[0].evidence.push(first(d));});
    rejected(d=>{d.source.chapters[0].sha256='0'.repeat(64);});
    rejected(d=>{d.source.chapters[0].path='chapters/081.txt';});
    rejected(d=>{d.source.chapters[0].chapter=81;});
    rejected(d=>{d.stats.quotes++;});
  });

  it('rejects wrong, missing and cross-edition scene references or an ambiguous cast',()=>{
    const refs=(d:Catalogue)=>person('yingchun',d).evidence.find(e=>e.chapter===80)!.sceneRefs;
    rejected(d=>{refs(d)[0].sceneId='cheng120.080.revisit';});
    rejected(d=>{refs(d)[0].sceneId='original80.081.revisit';});
    rejected(d=>{refs(d)[0].personInScene='mentioned';});
    rejected(d=>{refs(d).pop();});
    rejected(d=>{refs(d).reverse();});
    const changeScene=(change:(scene:Repertory['scenes'][number])=>void)=>{
      const copy=structuredClone(repertory);
      change(copy.scenes.find(s=>s.id==='original80.080.grievance')!);
      expect(()=>validateEnsemble80(data,copy,corpus)).toThrow();
    };
    changeScene(s=>{s.editionId='cheng120';});
    changeScene(s=>{s.chapter=81;});
    changeScene(s=>{s.chapterSha256='0'.repeat(64);});
    changeScene(s=>{s.mentionedIds.push('yingchun');});
    changeScene(s=>{s.characterIds.push('jiamu');});
    changeScene(s=>{s.paragraphIds=[];});
    changeScene(s=>{s.paragraphIds=['collated-081-p0001'];});
  });

  it('rejects a changed public source, an ambiguous character or a later first appearance',()=>{
    const bad=structuredClone(corpus);
    bad.chapters[79].paragraphs[7].text+='。';
    expect(()=>validateEnsemble80(data,repertory,bad)).toThrow(/source hash/);
    expect(()=>validateEnsemble80(data,repertory,{...corpus,reviewStatus:'draft'})).toThrow();
    const c=repertory.characters.find(c=>c.id==='xiangling')!;
    const replace=(actor:typeof c)=>({...repertory,characters:repertory.characters.map(a=>a===c?actor:a)});
    expect(()=>validateEnsemble80(data,replace({...c,chapter:81}),corpus)).toThrow();
    expect(()=>validateEnsemble80(data,replace({...c,aliasFrom:{秋菱:81}}),corpus)).toThrow();
    expect(()=>validateEnsemble80(data,{...repertory,characters:[...repertory.characters,c]},corpus)).toThrow();
  });
});
