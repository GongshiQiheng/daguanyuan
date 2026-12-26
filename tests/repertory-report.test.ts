import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Repertory,RepertoryBeat} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {allowedRepertory} from '../src/repertory/reading';

const read=(path:string)=>readFileSync(path,'utf8');
const canon=(name:string)=>JSON.parse(read('data/canon/'+name+'.json'));
const book:Repertory=canon('repertory');
const fiction:NonNullable<Repertory['fiction']>=canon('repertory-variations');
const {motifs}:{motifs:NonNullable<Repertory['motifs']>}=canon('repertory-motifs');
type Chapter={chapter:number;title:string;sha256:string;paragraphs:{id:string;text:string}[]};
const chapters:Chapter[]=canon('corpus/manifest').chapters;
const report=(name:string)=>read('reports/acceptance/repertory/'+name);
const coverage=report('CHAPTER_COVERAGE.md');
const source=report('SOURCE_REVIEW.md');
const index=report('MOTIFS.md');
const appearances=report('MODEL_APPEARANCES.tsv');
const records=coverage.split('\n').filter(line=>line.startsWith('| ')).map(line=>line.slice(2,-2).split(' | '));
const models=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
const plans=book.scenes.flatMap(scene=>scene.beats.map(beat=>({scene,beat,
  wide:stagePlan(scene,beat,models,false),compact:stagePlan(scene,beat,models,true)})));
const anchor=(h:NonNullable<RepertoryBeat['highlight']>)=>'第 '+Number(h.paragraphId.slice(-4))+' 段 `['+h.start+', '+h.end+')`';
const numbers=(cell:string)=>cell==='—'?[]:cell.split('、').map(Number);
const sortIds=(ids:Set<string>)=>[...ids].map(id=>Number(id.slice(-4))).sort((a,b)=>a-b);
const sha=(value:string)=>createHash('sha256').update(value).digest('hex');

describe('published evidence reports for the public repertory',()=>{
  it('distinguishes cited passages, on-screen focal passages, repeat shots and multi-shot scenes in every chapter',()=>{
    expect(records.filter(r=>/^第 \d+ 回$/.test(r[0]))).toHaveLength(120);
    const grand=Array(9).fill(0);
    for(const chapter of chapters) {
      const n=chapter.chapter;
      const stats=records.find(r=>r[0]==='第 '+n+' 回')!;
      const detail=records.find(r=>r[0]===String(n)&&r.length===4)!;
      const scenes=book.scenes.filter(s=>s.chapter===n);
      const shots=plans.filter(p=>p.scene.chapter===n);
      const selected=new Set(scenes.flatMap(s=>s.paragraphIds));
      const visible=shots.filter(p=>p.wide?.visible.length&&p.beat.highlight);
      const repeated=new Set<string>();
      const multi=new Set<string>();
      const wide=new Set<string>();
      const compact=new Set(shots.flatMap(p=>p.compact?.visible.length&&p.beat.highlight?[p.beat.highlight.paragraphId]:[]));
      for(const {scene,beat} of visible) {
        const id=beat.highlight!.paragraphId;
        if(wide.has(id))repeated.add(id);
        if(scene.beats.length>1)multi.add(id);
        wide.add(id);
      }
      const expected=[chapter.paragraphs.length,selected.size,wide.size,compact.size,multi.size,repeated.size,
        (100*wide.size/chapter.paragraphs.length).toFixed(1)+'%',scenes.length,shots.length];
      expect(stats.slice(1),String(n)).toEqual(expected.map(String));
      expected.forEach((v,i)=>{if(typeof v==='number')grand[i]+=v});
      expect(detail[1]).toEqual(scenes.map(s=>s.title).join('、'));
      expect(numbers(detail[2])).toEqual(sortIds(wide));
      expect([...numbers(detail[2]),...numbers(detail[3])].sort((a,b)=>a-b)).toEqual(sortIds(selected));
    }
    grand[6]=(100*grand[2]/grand[0]).toFixed(1)+'%';
    expect(records.find(r=>r[0]==='合计')?.slice(1)).toEqual(grand.map(String));
    expect(source).toContain('| 合计 | '+grand.join(' | ')+' |');
    expect(coverage).toContain('不能解释为已演出的字数或情节比例');
    expect(source).toContain('不能代替逐句通读');
  });

  it('keeps four disjoint groups per chapter and uses the chapter-specific name',()=>{
    for(const {chapter} of chapters) {
      const shots=plans.filter(p=>p.scene.chapter===chapter);
      const names=allowedRepertory(book,chapter).characters;
      const given=records.find(r=>r[0]===String(chapter)&&r.length===5)!.slice(1);
      const expected:string[][]=[[],[],[],[]];
      for(const c of names) {
        if(shots.some(p=>p.wide?.visible.some(a=>a.id===c.id)))expected[0].push(c.name);
        else if(shots.some(p=>p.beat.actors.some(a=>a.id===c.id)))expected[1].push(c.name);
        else if(shots.some(p=>p.beat.voices.includes(c.id)))expected[2].push(c.name);
        else if(shots.some(p=>p.scene.mentionedIds.includes(c.id)))expected[3].push(c.name);
      }
      expect(given.map(s=>s==='—'?[]:s.split('、').sort()),String(chapter)).toEqual(expected.map(list=>list.sort()));
    }
    expect(coverage).toContain('| 1 | 甄士隐、贾雨村、霍启 | — | — | 甄英莲 |');
    expect(coverage).toContain('花下女孩');
  });

  it('ties each visible role to a single shot focus and keeps separate supporting paragraphs',()=>{
    const entries=appearances.trimEnd().split('\n').slice(1).map(row=>row.split('\t'));
    const expected=new Set(plans.flatMap(p=>p.wide?.visible.map(a=>[p.scene.id,p.beat.id,a.id].join('/'))??[]));
    expect(entries).toHaveLength(expected.size);
    for(const row of entries) {
      const [id,,scene,,beat,paragraphs,,,compact,,,p,start,end]=row;
      expect(expected.delete([scene,beat,id].join('/'))).toBe(true);
      const shot=plans.find(s=>s.scene.id===scene&&s.beat.id===beat)!;
      expect(shot.beat.paragraphIds).toEqual(paragraphs.split(' '));
      expect(shot.beat.highlight).toEqual({paragraphId:p,start:Number(start),end:Number(end)});
      expect(compact).toBe(shot.compact?.visible.some(a=>a.id===id)?'出镜':'转述');
    }
    expect(expected.size).toBe(0);
  });

  it('keeps the acting ranges separate from the next morning and from the family visitors',()=>{
    const checks=[
      ['092.school-leave','明兒可是去不去呢','明兒早起去罷','歇一天','巴不得','不用上學','不言語'],
      ['113.entrust','支開','金鐲子','不用那個','也交給你了','出城去'],
    ];
    for(const [code,...needles] of checks) {
      const scene=book.scenes.find(s=>s.id==='cheng120.'+code)!;
      const c=chapters[scene.chapter-1];
      expect(scene.beats).toHaveLength(needles.length);
      scene.beats.forEach((b,i)=>{
        const h=b.highlight!;
        const line=source.split('\n').find(line=>line.includes(scene.id+'/'+b.id))!;
        expect(line).toContain(anchor(h));
        expect(c.paragraphs.find(p=>p.id===h.paragraphId)!.text.slice(h.start,h.end)).toContain(needles[i]);
      });
      expect(scene.characterIds).toEqual(scene.chapter===92?['baoyu','xiren','sheyue']:['wangxifeng','liulaolao']);
    }
    expect(source).toContain('夜色由第 2 段催睡与一夜无话推定');
    expect(source).toContain('刘姥姥肯代祷，谢绝了金镯');
  });

  it('reports eleven original cut points with the next book shot and 22 separately labelled fictional outcomes',()=>{
    expect(source).toContain('如果 · 虚构试演');
    expect(source).toContain('不计入主线或 IF 推演');
    expect(source.match(/^\| 虚构 · /gm)).toHaveLength(22);
    expect(fiction.variations).toHaveLength(11);
    for(const fork of fiction.variations) {
      const scene=book.scenes.find(s=>s.id===fork.sceneId)!;
      const next=scene.beats[scene.beats.findIndex(b=>b.id===fork.after)+1];
      const row=source.split('\n').find(r=>r.includes(scene.id+'/'+fork.after))!;
      expect(row).toContain(anchor(fork.anchor));
      expect(row).toContain('`'+next.id+'` '+anchor(next.highlight!));
      const c=chapters[scene.chapter-1];
      expect(sha([c.title,...c.paragraphs.map(p=>p.text)].join('\n\n')+'\n')).toBe(fork.chapterSha256);
      expect(source).toContain('| '+c.chapter+' | '+fork.chapterSha256+' |');
      for(const o of fork.options){
        const line=source.split('\n').find(r=>r.includes(o.title+' `'+o.id+'`'))!;
        expect(line).toContain('| 虚构 · '+c.chapter+' 回 |');
        expect(line).toContain(o.result);
        for(const b of o.beats) {
          expect(line).toContain('`'+b.id+'`');
          expect(appearances+coverage+index).not.toContain(b.id);
        }
      }
    }
    expect(chapters[47].paragraphs[10].text).toContain('十四寒的韻');
    const verse=fiction.variations.flatMap(v=>v.options.flatMap(o=>o.beats)).find(b=>b.id==='if-verse')!;
    expect(verse.text).toContain('一庭竹影半衫寒');
    expect(chapters[47].paragraphs.some(p=>p.text.includes('一庭竹影半衫寒'))).toBe(false);
  });

  it('traces the original garden sketch without treating it as a passage or casting it in a chapter',()=>{
    const split=source.split('## 原创小景的独立记录');
    expect(split).toHaveLength(2);
    const sketch=canon('morning');
    for(const path of ['data/canon/morning.json','src/repertory/bambooFolio.ts','src/repertory/BranchBird.tsx',
      'src/repertory/morningLight.ts','src/repertory/morning.ts','src/repertory/pageTurn.ts',
      'src/repertory/stageGaze.ts','src/repertory/sound.ts']){
      expect(split[1]).toContain('| '+path+' | '+sha(read(path))+' |');
    }
    expect(split[1]).toContain(sketch.notice);
    for(const shot of sketch.shots)expect(split[1]).toContain('| '+shot.name+' | '+shot.durationMs/1000+' |');
    expect(appearances+coverage+index+split[0]).not.toContain(sketch.id);
  });

  it('regenerates all motif links, including the naming echo, and hashes each input catalogue',()=>{
    for(const motif of motifs)for(const node of motif.nodes) {
      const scene=book.scenes.find(s=>s.id===node.sceneId)!;
      const row=[motif.title,scene.chapter,Number(node.paragraphId.slice(-4)),scene.title,node.sceneId+'/'+node.beatId];
      expect(index).toContain('| '+row.join(' | ')+' |');
    }
    const nodes=motifs.flatMap(m=>m.nodes);
    expect(index).toContain(motifs.length+' 条线共 '+nodes.length+' 个节点');
    expect(index).toContain('名字与托付前后呼应，金镯留在凤姐处');
    for(const file of ['corpus/manifest','repertory','repertory-motifs','repertory-variations']) {
      const path='data/canon/'+file+'.json';
      const row='| '+path+' | '+sha(read(path))+' |';
      expect(source).toContain(row);
      if(file!=='repertory-variations')expect(index).toContain(row);
    }
  });
});
