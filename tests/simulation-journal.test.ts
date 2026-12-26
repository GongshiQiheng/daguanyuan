import {readFileSync} from 'node:fs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {CanonData} from '../src/data/types';
import {useGarden} from '../src/state/store';
import {agentIds, journalSchema, type Journal} from '../src/simulation/types';
import {appendSnapshot, clone, createJournal, currentBranch, currentWorld, forkWorld, placePosition, queueDirective, restoreJournal, resumeArchive} from '../src/simulation/world';
import {prepareContinuation} from '../src/simulation/continuation';
import {prepareSaveCodec, encodeBrowserSave, decodeBrowserSave} from '../src/simulation/journalEncoding';
import {recoveryCopies, recoveryJson, writeLocalJournal} from '../src/simulation/journalStorage';
import {useSimulation, STORAGE_KEY} from '../src/simulation/store';
import {previewJournal} from '../src/simulation/importJournal';
import {MockProvider} from '../src/simulation/providers';
import {runTick} from '../src/simulation/engine';

const json=(name:string)=>JSON.parse(readFileSync(name, 'utf8'));
const data={places:json('data/canon/places.json'), characters:json('data/canon/characters.json'),
  editionCatalog:json('data/canon/editionCatalog.json'),manifest:json('public/scene-manifest.json')} as CanonData;
const fork=(j:Journal)=>forkWorld(j,{type:'world',field:'jia_family_finance',value:50},'家事重议');
const file=(j:Journal)=>new File([JSON.stringify(j)],'存档.json');
const backup=STORAGE_KEY+'.before-import';

describe('continued participation and migration',()=>{
  it('reads the 63rd, 64th, 65th and 100th real participation turns on main, IF and a resumed archive',async()=>{
    const story=vi.fn(async()=>{throw Error('All actors have explicit orders');});
    const provider=Object.assign(new MockProvider(),{story});
    const prepared=prepareContinuation(createJournal(data),data,'方向',80);
    for(let j of [prepared,fork(prepared)]){
      for(let turn=1;turn<=100;turn++){
        for(const agent of agentIds)j=queueDirective(j,data,{agent,kind:'rest'});
        j=await runTick(j,data,provider,async()=>{},new AbortController().signal,()=>{});
        if(![63,64,65,100].includes(turn))continue;
        const raw=JSON.stringify(j),restored=restoreJournal(raw,data).journal;
        expect(currentWorld(restored).tick).toBe(turn);
        expect(currentBranch(restored).snapshots).toHaveLength(64);
        expect(currentBranch(restored).cursor).toBe(63);
        expect(journalSchema.safeParse(j).success).toBe(true);
        if(j.active==='if'){
          const archived=restoreJournal(JSON.stringify(fork(j)),data).journal;
          const resumed=resumeArchive(archived,archived.archives[0].id);
          expect(currentWorld(resumed)).toEqual(currentWorld(j));
          expect(currentWorld(resumed).continuation?.sequence).toBe(0);
        }
      }
    }
    expect(story).not.toHaveBeenCalled();
  },30000);

  function longJournal() {
    const j=fork(fork(prepareContinuation(createJournal(data),data,'',80)));
    const branches=[j.main,j.if!,j.archives[0].branch];
    for(const [i,b] of branches.entries()){
      const first=b.snapshots[0];
      b.snapshots=Array.from({length:101},(_,n)=>{const s=clone(first);s.worldState.tick=n;return s;});
      b.cursor=[100,11,70][i];
    }
    delete j.archives[0].branch.forkSequence;
    return j;
  }
  it('compacts all oversized branches around the actual cursor and validates even the snapshots that would be discarded',()=>{
    const old=longJournal();
    expect(journalSchema.safeParse(old).success).toBe(false);
    const {journal:j,changes}=restoreJournal(JSON.stringify(old),data);
    expect(changes).toHaveLength(1);
    expect(journalSchema.safeParse(j).success).toBe(true);
    expect([j.main,j.if!,j.archives[0].branch].map(b=>b.snapshots[b.cursor].worldState.tick)).toEqual([100,11,70]);
    expect(j.archives[0].branch.forkSequence).toBe(0);
    old.main.snapshots[0].worldState.agents.baoyu.position[0]+=23;
    expect(()=>restoreJournal(JSON.stringify(old),data)).toThrow('道路');
  });
  it('keeps the original episode for replay during intervening interactions',()=>{
    const j=prepareContinuation(createJournal(data,'cheng120'),data,'',80),first=clone(j.main.snapshots[0]);
    first.worldState.tick=1;first.worldState.continuation!.sequence=1;
    appendSnapshot(j,first);
    for(let i=2;i<100;i++){
      const moment=clone(first);moment.worldState.tick=i;appendSnapshot(j,moment);
    }
    expect(j.main.snapshots[0].worldState.tick).toBe(1);
    expect(currentWorld(j).tick).toBe(99);
  });
  it('validates the old graph and slots, then reanchors each world at the same destination',()=>{
    const old=clone(data);
    old.manifest.pathNodes.find(n=>n.id==='yihongyuan')!.position[0]+=4;
    const j=fork(fork(createJournal(old)));
    const court=currentWorld(j).agents.daiyu;
    court.spot='court';court.position=placePosition(old.manifest,court.location,court.id,'court');
    const migrated=restoreJournal(JSON.stringify(j),data);
    for(const b of [migrated.journal.main,migrated.journal.if!,migrated.journal.archives[0].branch]){
      expect(b.snapshots[0].worldState.agents.baoyu.position).toEqual(placePosition(data.manifest,'yihongyuan','baoyu'));
    }
    expect(currentWorld(migrated.journal).agents.daiyu.position).toEqual(court.position);
    expect(restoreJournal(JSON.stringify(migrated.journal),data).changes).toEqual([]);
    const invalid=clone(j);invalid.main.snapshots[0].worldState.agents.baoyu.position[0]-=4;
    expect(()=>restoreJournal(JSON.stringify(invalid),data)).toThrow('道路');
    const revision=JSON.parse(j.layoutRevision);
    for(const altered of [{}, {...revision,nodes:[...revision.nodes,revision.nodes[0]]}, {...revision,edges:revision.edges.slice(0,2)}]){
      j.layoutRevision=JSON.stringify(altered);
      expect(()=>restoreJournal(JSON.stringify(j),data)).toThrow('道路');
    }
  });
  it('checks compressed data and protects the size limit before allocation',async()=>{
    await prepareSaveCodec();
    const raw=JSON.stringify(longJournal()),packed=encodeBrowserSave(raw);
    expect(packed.length).toBeLessThan(raw.length/4);
    expect(decodeBrowserSave(packed)).toBe(raw);
    const [prefix,content]=packed.split(',');
    for(const offset of [8,1]){
      const bytes=Buffer.from(content,'base64');bytes[bytes.length-offset]^=255;
      expect(()=>decodeBrowserSave(prefix+','+bytes.toString('base64'))).toThrow();
    }
  });
});

const original=useSimulation.getState(),garden=useGarden.getState();
describe('JSON import is local and reversible',()=>{
  const state=useSimulation.getState;
  let saves:Map<string,string>;
  let blocked:string;
  beforeEach(async()=>{
    saves=new Map();blocked='';
    vi.stubGlobal('localStorage',{
      get length(){return saves.size;}, key:(n:number)=>[...saves.keys()][n],
      getItem:(k:string)=>saves.get(k)??null, removeItem:(k:string)=>saves.delete(k),
      setItem:(k:string,v:string)=>{if(k===blocked)throw Error('quota');saves.set(k,v);},
    });
    vi.stubGlobal('fetch',vi.fn());
    useGarden.setState({data,spoilerLimit:null});
    useSimulation.setState({...original,open:true});
    await state().initialize(data);
  });
  afterEach(()=>{vi.unstubAllGlobals();useSimulation.setState(original,true);useGarden.setState(garden,true);});
  it('previews without writing, imports the entire edition, survives reload, then swaps with an undo backup',async()=>{
    const initial=state().journal!,next=fork(fork(initial));
    next.if!.prompt='机密条件';
    const preview=await previewJournal(file(next));
    expect(preview.after).not.toContain('机密条件');
    expect(saves.size).toBe(0);expect(state().journal).toBe(initial);
    preview.confirm();
    expect(state().journal).toEqual(next);
    expect(JSON.parse(saves.get(backup)!)).toEqual(initial);
    expect(()=>preview.confirm()).toThrow('进度已变化');
    useSimulation.setState({journal:null,editionJournals:{}});
    await state().initialize(data);
    expect(state().journal).toEqual(next);
    (await previewJournal(backup)).confirm();
    expect(state().journal).toEqual(initial);
    expect(JSON.parse(saves.get(backup)!)).toEqual(next);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not overwrite current, undo, or in-memory progress on quota and concurrent edits',async()=>{
    const current=state().journal!,next=fork(current);
    writeLocalJournal(current);saves.set(backup,'older undo');
    for(const target of [backup,STORAGE_KEY]){
      const preview=await previewJournal(file(next));
      blocked=target;expect(()=>preview.confirm()).toThrow('未更改');
      expect(state().journal).toBe(current);
      expect(saves.get(STORAGE_KEY)).toBe(JSON.stringify(current));expect(saves.get(backup)).toBe('older undo');
    }
    blocked='';
    const pending=await previewJournal(file(next));
    saves.set(STORAGE_KEY,'another tab');
    expect(()=>pending.confirm()).toThrow('其他页面');
    expect(saves.get(STORAGE_KEY)).toBe('another tab');expect(saves.get(backup)).toBe('older undo');
  });
  it('rejects wrong versions, illicit identity, corrupt files, stale previews and busy imports',async()=>{
    const next=fork(createJournal(data));
    await expect(previewJournal(file(createJournal(data,'guiyou108')))).rejects.toThrow('文学版本');
    await expect(previewJournal(new File(['{}'],'旧档.json'))).rejects.toThrow('校验');
    const corrupt=clone(next);currentWorld(corrupt).worldId='if:89';
    await expect(previewJournal(file(corrupt))).rejects.toThrow('校验');
    const preview=await previewJournal(file(next));
    useGarden.setState({spoilerLimit:27});
    expect(()=>preview.confirm()).toThrow('已变化');
    const hidden=await previewJournal(file(next));
    expect(hidden.after).toContain('隐藏');
    useSimulation.setState({phase:'deciding'});
    await expect(previewJournal(file(next))).rejects.toThrow('完成');
    expect(()=>hidden.confirm()).toThrow('完成');
    expect(saves.size).toBe(0);
  });
  it('preserves the original before saving a migrated world and never overwrites an earlier recovery copy',async()=>{
    const key=STORAGE_KEY+'.before-migration';
    const j=createJournal(data);
    const revision=JSON.parse(j.layoutRevision);
    revision.nodes.reverse();j.layoutRevision=JSON.stringify(revision);
    const raw=JSON.stringify(j);saves.set(STORAGE_KEY,raw);saves.set(key,'older copy');
    useSimulation.setState({journal:null});await state().initialize(data);
    expect(state().storageNotice).toContain('路网');
    state().openWorld('main');
    expect(saves.get(key)).toBe('older copy');
    expect(recoveryCopies('original80').map(c=>c.key)).toContain(key+'.2');
    expect(recoveryJson('original80',key+'.2')).toBe(raw);
    expect(saves.get(STORAGE_KEY)).not.toBe(raw);
  });
  it('does not replace damaged browser data if its recovery copy cannot be written',async()=>{
    saves.set(STORAGE_KEY,'broken');
    useSimulation.setState({journal:null});await state().initialize(data);
    blocked=STORAGE_KEY+'.unreadable-backup';
    state().openWorld('main');
    expect(saves.get(STORAGE_KEY)).toBe('broken');
    expect(state().storageNotice).toContain('导出');
    blocked='';
    state().openWorld('main');
    expect(saves.get(STORAGE_KEY+'.unreadable-backup')).toBe('broken');
    expect(restoreJournal(saves.get(STORAGE_KEY)!,data).journal).toEqual(state().journal);
  });
});
