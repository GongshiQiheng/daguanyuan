import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import type {CanonData} from '../src/data/types';
import {advance,emptyProgress,type Way} from '../src/fate/save';
import {progressLater,startLater} from '../src/fate/sequel';
import {volumes} from '../src/journey/volumes';
import {processBackup} from '../src/progress/backup';
import {validate} from '../src/progress/records';
import type {Values} from '../src/progress/transaction';
import type {Repertory} from '../src/repertory/data';
import {prepareContinuation} from '../src/simulation/continuation';
import {decodeBrowserSave,journalPrefix,prepareSaveCodec} from '../src/simulation/journalEncoding';
import {createJournal,currentWorld,forkWorld,restoreJournal} from '../src/simulation/world';
import type {Journal} from '../src/simulation/types';

const json=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const data={places:json('data/canon/places.json'),characters:json('data/canon/characters.json'),
  editionCatalog:json('data/canon/editionCatalog.json'),manifest:json('public/scene-manifest.json')} as CanonData;
const catalogue=json('public/data/repertory.json') as Repertory;
const book=async()=>catalogue;
const [one,two]=volumes[0].steps.map(s=>s.sceneId);
const mark={scene:catalogue.scenes.at(-1)!.id,index:0};
const progress=advance({...emptyProgress(),seen:true},'shut');
const values:Values={
  ledger:JSON.stringify({last:one,solved:[one]}),
  sights:JSON.stringify(['daguanyuan_gate','qujingtongyou']),
  main:JSON.stringify(progress),bookmark:JSON.stringify(mark),
  reading:JSON.stringify({readingProgress:30,spoilerLimit:30}),
};
const fork=(j:Journal)=>forkWorld(j,{type:'world',field:'jia_family_finance',value:50},'家事重议');
const output=(v:Values,stories=true)=>processBackup({mode:'export',stories,values:v,data,limit:24},book);
const file=(records:unknown,version=1)=>new File([JSON.stringify({format:'daguanyuan.progress',version,createdAt:new Date(0).toISOString(),records})],'本机进度.json');
const preview=(incoming:File,current:Values={})=>processBackup({mode:'import',file:incoming,values:current,data,limit:24},book);

describe('one local progress file',()=>{
  it('round trips the canonical chapter, endings, both IF branches, archives and independent editions',async()=>{
    const main=fork(fork(prepareContinuation(createJournal(data),data,'听一听',80)));
    const local={...values,original80:JSON.stringify(main),cheng120:JSON.stringify(createJournal(data,'cheng120')),
      guiyou108:JSON.stringify(createJournal(data,'guiyou108'))};
    const saved=await output(local);
    expect(saved.rows.map(r=>r.action)).toEqual(Array(8).fill('export'));
    expect(JSON.stringify(saved.rows)).not.toMatch(/听一听|家事重议|snowfield|第 120 回/);
    expect(saved.rows.find(r=>r.slot==='bookmark')?.summary).toContain('隐藏');
    expect(saved.rows.find(r=>r.slot==='main')?.summary).toContain('隐藏');
    const restored=await preview(new File([saved.blob!],'大观园.JSON'));
    expect(restored.rows.map(r=>r.action)).toEqual(Array(8).fill('add'));
    for(const key of Object.keys(values))expect(JSON.parse(restored.updates[key]!)).toEqual(JSON.parse(values[key]!));
    await prepareSaveCodec();
    expect(restored.updates.original80).toMatch(journalPrefix);
    expect(restoreJournal(restored.updates.original80!,data).journal).toEqual(restoreJournal(local.original80,data).journal);
    expect(restoreJournal(restored.updates.cheng120!,data).journal.editionId).toBe('cheng120');
    expect(restoreJournal(restored.updates.guiyou108!,data).journal.editionId).toBe('guiyou108');
    const again=await output(restored.updates);
    expect(JSON.parse(await again.blob!.text()).records).toEqual(JSON.parse(await saved.blob!.text()).records);
  });
  it('checks original identifiers, position, motif notes and stable timestamps against the reviewed book',async()=>{
    const motif=catalogue.motifs![0],node=motif.nodes[0],scene=catalogue.scenes.find(s=>s.id===node.sceneId)!;
    const path={kind:'motif',id:motif.id,beatId:node.beatId,whole:false};
    const bookmark={scene:scene.id,index:scene.beats.findIndex(b=>b.id===node.beatId),beat:node.beatId,path,offsetMs:5};
    const result=await preview(file({bookmark}));
    expect(JSON.parse(result.updates.bookmark!)).toEqual(bookmark);
    for(const change of [{index:-1},{beat:'invented'},{offsetMs:9999999},{path:{...path,id:'other'}},{path:{kind:'trail',title:'私下路径'}}])
      await expect(preview(file({bookmark:{...bookmark,...change}}))).rejects.toThrow('原著书签');
  });
  it('only requests the public catalogue for a bookmark, never for stamps or simulation saves',async()=>{
    const never=vi.fn(book);
    await processBackup({mode:'import',file:file({sights:['daguanyuan_gate'],original80:createJournal(data)}),values:{},data,limit:null},never);
    expect(never).not.toHaveBeenCalled();
  });
  it('also applies the source device spoiler limit to preview before it is accepted on a new browser',async()=>{
    const incoming=file({bookmark:mark,reading:{readingProgress:30,spoilerLimit:30},original80:createJournal(data)});
    const plan=await processBackup({mode:'import',file:incoming,values:{},data,limit:null},book);
    expect(plan.rows.find(r=>r.slot==='bookmark')?.summary).toContain('隐藏');
    expect(plan.rows.find(r=>r.slot==='original80')?.summary).toContain('隐藏');
    expect(plan.rows.find(r=>r.slot==='reading')?.action).toBe('add');
  });
  it('previews the sequel independently of the opening chapter and preserves its stitch count',async()=>{
    const way:Way=['shut','pretend','silent','draft'];
    const later={...progressLater({...startLater(way),seen:true},'admit'),stitches:2};
    const main={...emptyProgress(),step:'ending',seen:true,picks:way,endings:[way],later};
    const plan=(limit:number)=>processBackup({mode:'import',file:file({main}),values:{},data,limit},book);
    expect((await plan(37)).rows[0].summary).toContain('隐藏');
    const visible=await plan(52);
    expect(visible.rows[0].summary).toContain('晴雯篇第 52 回');
    expect(visible.rows[0].summary).toContain('引线 2 处');
    expect(JSON.parse(visible.updates.main!)).toEqual(main);
    await expect(preview(file({main:{...main,later:{...later,stitches:5}}}))).rejects.toThrow('主线');
  });
  it('skips entire editions with a private source in a previous timeline and never transfers identity or tokens',async()=>{
    const journal=fork(fork(prepareContinuation(createJournal(data),data,'',80)));
    const world=journal.archives[0].branch.snapshots[0].worldState;
    world.continuation!.source={...world.continuation!.source,imported:true,tail:'私人正文',summary:'夹带的摘要'};
    const local={...values,original80:JSON.stringify(journal),accessToken:'密钥',identity:'设备身份',receipt:'上次撤销',
      'daguanyuan.access.v1':'访问口令','daguanyuan.dreams':'画册凭证'};
    const saved=await output(local);
    expect(saved.rows.find(r=>r.slot==='original80')?.action).toBe('skip');
    expect(await saved.blob!.text()).not.toMatch(/私人正文|夹带的摘要|密钥|身份|撤销|口令|凭证/);
    await expect(preview(file({ledger:{solved:[one]},original80:journal}))).rejects.toThrow('私人前情');
    const incoming=await preview(file({original80:createJournal(data)}),local);
    expect(incoming.updates).toEqual({});
    expect(incoming.rows[0].action).toBe('skip');
    const noStories=await output(local,false);
    expect(noStories.rows.some(r=>r.slot==='original80')).toBe(false);
  });
  it('rebuilds an untrusted public source instead of copying its text, rejects extra fields in exchange files',async()=>{
    const journal=prepareContinuation(createJournal(data),data,'',80);
    currentWorld(journal).continuation!.source.tail='不可迁移的文本';
    const extra={...journal,accessToken:'切勿携带'};
    const saved=await output({original80:JSON.stringify(extra)});
    expect(await saved.blob!.text()).not.toMatch(/不可迁移|切勿携带/);
    await expect(preview(file({original80:extra}))).rejects.toThrow();
    const incoming=await preview(file({original80:journal}));
    await prepareSaveCodec();
    expect(decodeBrowserSave(incoming.updates.original80!)).not.toContain('不可迁移');
  });
  it('merges collections without losing the local last page and offers explicit conflicts for the other entries',async()=>{
    const local={...values,ledger:JSON.stringify({last:two,solved:[two]}),sights:JSON.stringify(['daguanlou']),
      reading:JSON.stringify({readingProgress:12,spoilerLimit:12}),main:JSON.stringify(emptyProgress())};
    const saved=await output(values);
    const plan=await preview(new File([saved.blob!],'备份.json'),local);
    expect(plan.rows.map(row=>[row.slot,row.action])).toEqual([['ledger','merge'],['sights','merge'],
      ['bookmark','same'],['reading','replace'],['main','replace']]);
    expect(JSON.parse(plan.updates.ledger!)).toEqual({last:two,solved:[two,one]});
    expect(JSON.parse(plan.updates.sights!)).toEqual(['daguanlou','daguanyuan_gate','qujingtongyou']);
    expect(plan.updates.bookmark).toBeUndefined();
    const same=await preview(new File([saved.blob!],'备份.json'),{...local,...plan.updates});
    expect(same.updates).toEqual({});
  });
  it('rejects malformed envelopes, a different journal version, spoofed keys, cross-edition records and future choices',async()=>{
    const journal=createJournal(data);
    const wrongRoad=structuredClone(journal);
    currentWorld(wrongRoad).agents.baoyu.position[0]+=1;
    for(const input of [
      file({},2),file({}),new File(['{}'],'设置.txt'),new File(['[]'],'文件.json'),
      new File([new Uint8Array([255,254,0])],'备份.json'),file({main:{...progress,step:'ending'}}),
      file({ledger:{solved:[one,one]}}),file({sights:['not-a-place']}),file({sights:[],token:'x'}),
      file({ledger:{last:one,solved:[],identity:'x'}}),file({reading:{readingProgress:121,spoilerLimit:121}}),
      file({reading:{readingProgress:12,spoilerLimit:40}}),file({original80:{...journal,version:2}}),
      file({cheng120:journal}),file({original80:wrongRoad}),file({original80:journal},2),
      file({original80:{...journal,main:{...journal.main,unsafe:'x'}}}),
    ])await expect(preview(input)).rejects.toThrow();
    const tooBig={size:64*1024*1024+1,name:'存档.json',arrayBuffer:vi.fn()} as unknown as File;
    await expect(preview(tooBig)).rejects.toThrow('64 MiB');
    expect(tooBig.arrayBuffer).not.toHaveBeenCalled();
  });
  it('does not allow a damaged local item to be silently replaced',async()=>{
    const incoming=await preview(file({main:emptyProgress(),sights:['daguanlou']}),{main:'{'});
    expect(incoming.rows.find(r=>r.slot==='main')?.action).toBe('skip');
    expect(incoming.updates).toEqual({sights:'["daguanlou"]'});
    await expect(validate('main',{...progress,observed:['gathering']},{data,limit:null,book})).rejects.toThrow();
  });
});
