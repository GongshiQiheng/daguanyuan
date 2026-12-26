import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {Passage,lineIndex} from '../src/repertory/Passages';
import type {Repertory} from '../src/repertory/data';
import {sights} from '../src/journey/sights';
import {quoteLines} from '../src/journey/sightPrint';
import {preparedScene} from '../src/journey/ramble';
import corpus from '../data/canon/corpus/manifest.json';

const {scenes}:Repertory=JSON.parse(readFileSync('public/data/repertory.json','utf8'));

it('allows a walk while the pond fills in, but waits to shoot the heron or butterflies',()=>{
  expect(preparedScene('daguanlou',{})).toBe(true);
  expect(preparedScene('dicuiting',{water:'ready'})).toBe(false);
  expect(preparedScene('aojingxiguan',{water:'ready',wildlife:'dicuiting'})).toBe(false);
  expect(preparedScene('aojingxiguan',{wildlife:'aojingxiguan'})).toBe(false);
  expect(preparedScene('aojingxiguan',{water:'ready',wildlife:'aojingxiguan'})).toBe(true);
  expect(preparedScene('ouxiangxie',{})).toBe(false);
  expect(preparedScene('ouxiangxie',{water:'simple'})).toBe(false);
  expect(preparedScene('ouxiangxie',{water:'ready'})).toBe(true);
  expect(preparedScene('dicuiting',{water:'simple',wildlife:'dicuiting'})).toBe(false);
});
it.each(sights)('opens exactly the photographed text for $title and preserves every link',view=>{
  const {paragraphId,quote,start,end,sceneId,beatId}=view;
  const scene=scenes.find(s=>s.id===sceneId)!;
  const text=corpus.chapters.find(c=>c.chapter===scene.chapter)!.paragraphs.find(p=>p.id===paragraphId)!.text;
  const spans=lineIndex(scenes,scene).get(paragraphId);
  const input={text,current:sceneId+'/'+beatId,spans,play:()=>{}};
  const plain=renderToStaticMarkup(createElement(Passage,input));
  const excerpt={paragraphId,quote,start,end};
  const withExcerpt=renderToStaticMarkup(createElement(Passage,{...input,excerpt}));
  const noMarks=(s:string)=>s.replace(/<\/?mark[^>]*>/g,'');
  expect(noMarks(withExcerpt)).toBe(noMarks(plain));
  expect([...withExcerpt.matchAll(/<mark data-excerpt="true">([^<]+)<\/mark>/g)].map(m=>m[1]).join('')).toBe(quote);
  expect(renderToStaticMarkup(createElement(Passage,{...input,excerpt:{...excerpt,quote:'随意改写'}}))).toBe(plain);
  const lines=quoteLines(quote);
  expect(lines.join('')).toBe('「'+quote+'」');
  for(const line of lines){
    expect(Array.from(line).length).toBeLessThanOrEqual(19);
    expect(line).not.toMatch(/^[，、。？！；：」”]/u);
  }
});
