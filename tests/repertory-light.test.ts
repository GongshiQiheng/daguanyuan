import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {parseShot,resolveShot,shotFragment} from '../src/repertory/address';

// Import the same renderer as the production CLI without writing a build.
type Output = {html:string;report:{bytes:number;sha256:string;sources:{path:string;sha256:string}[]}};
const {html,report}:Output=await import(new URL('../scripts/build_reading.mjs',import.meta.url).href);
const {readingIndex}:{readingIndex:(d:Repertory,p:{id:string}[])=>{people:string;chapters:string}}=
  await import(new URL('../scripts/reading-index.mjs',import.meta.url).href);
const read=(name:string)=>JSON.parse(readFileSync('public/data/'+name+'.json','utf8'));
const book:Repertory=read('repertory');
const escape=(input:string)=>input.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');
const hash=(value:Buffer|string)=>createHash('sha256').update(value).digest('hex');
const links=[...html.matchAll(/ href="([^"]*)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
const chapters=new Map([...html.matchAll(/<details id="c(\d+)">([\s\S]*?)<\/details>/g)].map(m=>[Number(m[1]),m[2]]));
const people=new Map([...html.matchAll(/<details id="p-([a-z0-9-]+)">([\s\S]*?)<\/details>/g)].map(m=>[m[1],m[2]]));

describe('script-free public reading page',()=>{
  it('keeps a small one-document response and resolves each local fragment once',()=>{
    expect(report).toMatchObject({
      bytes:Buffer.byteLength(html),sha256:hash(html),javascriptRequired:false,externalRuntimeRequests:0,
      counts:{places:15,characters:13,events:22,sources:46},
      repertory:{chapters:120,people:112,scenes:book.scenes.length,beats:book.scenes.reduce((n,s)=>n+s.beats.length,0)},
    });
    expect(report.sources.map(s=>s.path)).toEqual(['places','characters','events','sources','repertory'].map(n=>'public/data/'+n+'.json'));
    for(const {path,sha256} of report.sources)expect(hash(readFileSync(path))).toBe(sha256);
    expect(html).not.toMatch(/<(?:script|img|svg|link|iframe|video|audio|form|embed|object)\b|@import|url\(|\s(?:src|on[a-z]+)=/i);
    expect(gzipSync(html).length).toBeLessThan(72*1024);
    const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
    const existing=new Set(ids);
    expect(existing.size).toBe(ids.length);
    for(const href of links){
      expect(href).toMatch(/^(#|\.\/$|\/#revisit=|https:\/\/zh\.wikisource\.org\/)/);
      if(href.startsWith('#')&&href.length>1)expect(existing.has(href.slice(1)),href).toBe(true);
    }
  });

  it('retains the old headings, bookmarks, evidence excerpts and revision links',()=>{
    expect(html).toContain('<h1>大观园 · 轻量阅读</h1>');
    expect(html.match(/<article\b/g)).toHaveLength(28);
    expect(html.match(/>园中人物<\/a>/g)).toHaveLength(1);
    for(const name of ['places','characters','stories'])expect(links).toContain('#'+name);
    for(const c of [...read('characters'),...read('places')]){
      expect(html).toContain('<article id="'+c.id+'">');
      expect(html).toContain(escape(c.shortBio??c.description));
    }
    for(const event of read('events'))expect(html).toContain(escape(event.summary));
    for(const s of read('sources')){
      expect(html).toContain(escape(s.evidenceExcerpt));
      expect(html).toContain(escape(s.paragraphLocator));
      const url=new URL(s.url);
      if(s.revisionId)url.searchParams.set('oldid',s.revisionId);
      expect(links).toContain(url.href);
    }
  });

  it('keeps chapter order, the edition boundary, and a separate working link for every original beat',()=>{
    expect([...chapters.keys()]).toEqual(Array.from({length:120},(_,i)=>i+1));
    expect(html).toContain('涉及全书情节');
    expect(html).toContain('前八十回 · 71–80 回');
    expect(html).toContain('程高续回 · 81–90 回');
    const wanted:string[]=[];
    for(const scene of book.scenes){
      const content=chapters.get(scene.chapter)!;
      expect(content).toContain(escape(scene.summary));
      expect(content).toContain(escape(scene.title));
      for(const beat of scene.beats){
        const address=shotFragment({sceneId:scene.id,beatId:beat.id});
        wanted.push('/'+address);
        expect(content).toContain('href="/'+escape(address)+'"');
        const resolved=resolveShot(book.scenes,parseShot(address));
        expect(resolved?.scene.beats[resolved.index]).toBe(beat);
        if(scene.beats.length>1)expect(content).toContain(escape(beat.text));
      }
    }
    expect(links.filter(s=>s.startsWith('/#'))).toEqual(wanted);
    expect(links).toContain('/#revisit=original80.026.closed-door&beat=call-2');
    for(const f of book.fiction?.variations??[])for(const o of f.options)for(const b of o.beats) {
      expect(html).not.toContain(escape(b.text));
      expect(html).not.toContain('beat='+b.id);
    }
  });

  it('shows names and aliases in native summaries, with per-chapter role links and the earlier name where appropriate',()=>{
    expect(people.size).toBe(112);
    for(const c of book.characters) {
      const panel=people.get(c.id)!;
      const summary=panel.slice(0,panel.indexOf('</summary>'));
      for(const name of [c.name,...c.aliases])expect(summary).toContain(escape(name));
      expect(panel).toContain(escape(c.bio));
      const seen=new Set(book.scenes.filter(s=>s.characterIds.includes(c.id)).map(s=>s.chapter));
      const mentioned=new Set(book.scenes.filter(s=>s.mentionedIds.includes(c.id)&&!seen.has(s.chapter)).map(s=>s.chapter));
      const numbers=[...panel.matchAll(/href="#c(\d+)"/g)].map(m=>Number(m[1]));
      expect(numbers,c.name).toEqual([...seen,...mentioned]);
      expect(panel.includes('仅提及')).toBe(mentioned.size>0);
      expect(panel.includes('出场或发声')).toBe(seen.size>0);
    }
    expect(chapters.get(1)).toContain('>甄英莲</a>');
    expect(chapters.get(30)).toContain('>花下女孩</a>');
    expect(chapters.get(26)).toContain('画外声　<a href="#p-baoyu">贾宝玉</a>');
    expect(chapters.get(113)).toContain('提及　<a href="#p-fenger">丰儿</a>、<a href="#p-qiaojie">巧姐</a>');
  });

  it('fails closed on non-public sources and non-original links and never emits arbitrary fields',()=>{
    expect(()=>readingIndex({...book,reviewStatus:'draft'} as unknown as Repertory,[])).toThrow();
    const copy=structuredClone(book);
    const b=copy.scenes[0].beats[0],id=b.id;
    for(const key of ['if-open','<script>','foo&beat=bar']){
      b.id=key;
      expect(()=>readingIndex(copy,[])).toThrow();
    }
    b.id=id;
    copy.scenes[0].summary='<script>inert</script>';
    Object.assign(copy,{privateIndex:'SHOULD_NOT_LEAVE',fiction:{note:'SHOULD_NOT_LEAVE'}});
    const out=readingIndex(copy,[]);
    expect(out.chapters).toContain('&lt;script&gt;inert&lt;/script&gt;');
    expect(out.chapters+out.people).not.toMatch(/SHOULD_NOT_LEAVE|<script>/);
    b.highlight=undefined;
    expect(()=>readingIndex(copy,[])).toThrow();
  });
});
