import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createElement,Fragment} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {parseShot,resolveShot,shotFragment} from '../src/repertory/address';
import type {Repertory,RepertoryScene} from '../src/repertory/data';
import {gardenDestination} from '../src/repertory/GardenLink';
import {lineIndex,Passage} from '../src/repertory/Passages';
import {allowedRepertory,buildTimeline,entranceOffset,momentAt,splitChapter} from '../src/repertory/reading';
import type {SavedStage} from '../src/repertory/saved';

const canon=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const book:Repertory=canon('repertory');
const forks:NonNullable<Repertory['fiction']>=canon('repertory-variations');
type Chapter={chapter:number;path:string;sha256:string;paragraphs:{id:string;text:string}[]};
const corpus:{chapters:Chapter[]}=canon('corpus/manifest');
const scene=book.scenes.find(s=>s.id==='original80.026.closed-door')!;
it('starts each prompt on its last frame, one millisecond before the original continues',()=>{
  for(const fork of forks.variations){
    const {beats}=book.scenes.find(s=>s.id===fork.sceneId)!;
    const index=beats.findIndex(b=>b.id===fork.after);
    const cut=buildTimeline(beats).starts[index]+entranceOffset(beats,index,true);
    expect(momentAt(beats,cut).beat.id).toBe(fork.after);
    expect(momentAt(beats,cut+1).index).toBe(index+1);
    expect(entranceOffset(beats,index,false)).toBe(0);
    expect(entranceOffset(beats,index,false,510)).toBe(510);
  }
});
// Even a local record with a copied public identity and certainty has no
// authority to open public lines or the garden.
const saved:SavedStage={...scene,origin:'saved',shots:{}};
const plain=(text:string)=>renderToStaticMarkup(createElement(Fragment,null,text));
type Spans=Parameters<typeof Passage>[0]['spans'];
function render(text:string,spans?:Spans,current=''){
 return renderToStaticMarkup(createElement(Passage,{text,spans,current,play:()=>{throw Error('Rendering cannot play a scene')}}));
}

describe('public passages and shot links',()=>{
 it('renders every original shot in place, including paragraphs shared by multiple scenes',()=>{
  const visited=new Set<string>(),addresses=new Set<string>();
  for(const chapter of corpus.chapters){
   const bytes=readFileSync('data/canon/corpus/'+chapter.path);
   expect(createHash('sha256').update(bytes).digest('hex')).toBe(chapter.sha256);
   const {paragraphs}=splitChapter(chapter.chapter,bytes.toString('utf8'));
   const scenes=book.scenes.filter(s=>s.chapter===chapter.chapter);
   const lines=lineIndex(book.scenes,scenes[0]);
   const expected=scenes.flatMap(s=>s.beats.map((b,index)=>({scene:s,index,...b.highlight!})));
   expect([...lines.keys()].sort()).toEqual([...new Set(expected.map(b=>b.paragraphId))].sort());
   for(const {id,text} of chapter.paragraphs){
    const spans=lines.get(id);
    if(!spans)continue;
    visited.add(id);
    expect(paragraphs[id]).toBe(text);
    const cuts=expected.filter(b=>b.paragraphId===id).sort((a,b)=>a.start-b.start);
    expect(spans).toHaveLength(cuts.length);
    const links=cuts.map(({scene:s,index,start,end})=>{
     const address={sceneId:s.id,beatId:s.beats[index].id};
     const hash=shotFragment(address);
     addresses.add(hash);
     expect(parseShot(hash)).toEqual(address);
     const resolved=resolveShot(book.scenes,parseShot(hash));
     expect(resolved?.scene).toBe(s);
     expect(resolved?.index).toBe(index);
     expect(s.chapterSha256).toBe(chapter.sha256);
     return {key:s.id+'/'+address.beatId,href:plain(hash),label:plain(text.slice(start,end))};
    });
    for(const active of links){
     const html=render(paragraphs[id],spans,active.key);
     expect(html.replace(/<[^>]+>/g,''),id).toBe(plain(text));
     const anchors=[...html.matchAll(/<a ([^>]+)>([\s\S]*?)<\/a>/g)];
     expect(anchors).toHaveLength(links.length);
     expect(html.match(/<mark>/g)).toHaveLength(1);
     for(const [i,{key,href,label}] of links.entries()){
      const [,attrs,body]=anchors[i];
      expect(attrs).toContain('href="'+href+'"');
      expect(attrs.includes('aria-current="step"')).toBe(active.key===key);
      expect(body).toBe(active.key===key?'<mark>'+label+'</mark>':label);
     }
    }
   }
  }
  expect(addresses.size).toBe(371);
  expect(visited.size).toBe(266);
 });

 it('never mixes editions, chapter hashes, local episodes or progress-hidden scenes',()=>{
  const others:RepertoryScene[]=[
   {...scene,id:'other-edition',editionId:'cheng120'},
   {...scene,id:'other-source',chapterSha256:'0'.repeat(64)},
   {...scene,id:'other-chapter',chapter:27},
  ];
  const id=scene.beats[0].highlight!.paragraphId;
  const clean=lineIndex([scene],scene);
  expect(lineIndex([...others,scene],scene)).toEqual(clean);
  expect(lineIndex(book.scenes,saved).size).toBe(0);
  expect(clean.get(id)).toHaveLength(4);
  const before=allowedRepertory(book,25),through=allowedRepertory(book,26);
  const target=parseShot('#revisit=original80.026.closed-door&beat=reply-2')!;
  expect(resolveShot(before.scenes,target)).toBeUndefined();
  expect(lineIndex(before.scenes,scene).size).toBe(0);
  expect(resolveShot(through.scenes,target)).toEqual({scene,index:2});
  const later=book.scenes.find(s=>s.chapter===81)!;
  const next={sceneId:later.id,beatId:later.beats[0].id};
  expect(resolveShot(allowedRepertory(book,80).scenes,next)).toBeUndefined();
  expect(resolveShot(allowedRepertory(book,81).scenes,next)?.scene).toBe(later);
 });

 it('rejects arbitrary URL fields, local identities, stale shots and staged alternatives',()=>{
  const good='#revisit=original80.026.closed-door&beat=call-2';
  for(const fragment of ['',good+'&beat=call-1',good+'&branch=main',good+'?world=if',good+'/next',
   'https://garden.test/'+good,good.replace('026','26'),good.replace('original80','guiyou108'),
   '#revisit=saved.cheng120.main.main.1&beat=cue-1',good.replace('call-2','%2F'),good+'x'.repeat(160)])
   expect(parseShot(fragment)).toBeUndefined();
  for(const fragment of [good.replace('original80','cheng120'),good.replace('call-2','missing'),good.replace('026','000')])
   expect(resolveShot(book.scenes,parseShot(fragment))).toBeUndefined();
  for(const fork of forks.variations)for(const option of fork.options)for(const beat of option.beats){
   const hash=shotFragment({sceneId:fork.sceneId,beatId:beat.id});
   expect(resolveShot(book.scenes,parseShot(hash))).toBeUndefined();
  }
 });

 it('drops all links for a damaged paragraph, preserving original UTF-16 text and punctuation',()=>{
  const text='甲𠀀“黛玉”<&乙\n尾',key=scene.id+'/call-1';
  const first={scene,index:0,start:1,end:3};
  expect(render(text,[first],key)).toContain('<mark>𠀀</mark>');
  expect(render(text)).toBe(plain(text));
  for(const [start,end] of [[-1,4],[2,5],[3,3],[6,4],[3.5,6],[3,5.5],[3,text.length+1],[3,NaN]]){
   expect(render(text,[first,{scene,index:1,start,end}],key)).toBe(plain(text));
  }
 });
});

it('only 51 explicit and 23 residency-based places lead back to the garden',()=>{
 const places=new Set<string>(canon('places').map((p:{id:string})=>p.id));
 const counts={explicit:0,residency_inference:0};
 for(const s of book.scenes){
  const place=gardenDestination(s);
  if(s.certainty==='explicit'||s.certainty==='residency_inference'){
   expect(place,s.id).toBe(s.placeId);
   expect(places.has(place!),s.id).toBe(true);
   counts[s.certainty]++;
  }else expect(place,s.id).toBeNull();
 }
 expect(counts).toEqual({explicit:51,residency_inference:23});
 expect(gardenDestination(saved)).toBeNull();
 for(const certainty of ['display_only','unmodeled'] as const)
  expect(gardenDestination({...scene,certainty})).toBeNull();
});
