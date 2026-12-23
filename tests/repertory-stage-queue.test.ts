import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {useProgress} from '@react-three/drei';
import {DownloadQueue,installAssetDelivery} from '../src/loading/assetDelivery';
import {actorURL,reserveStage,setURL,stageCacheSnapshot} from '../src/repertory/resources';

afterEach(()=>{
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('delivery of stage cuts',()=>{
  const set='models/playhouses/gate.glb',portrait='models/characters-stream/daiyu.glb';
  it('bounds only the stage model error history, keeping unrelated loader diagnostics',()=>{
    const previous=useProgress.getState().errors;
    const other=['/data/manifest.json','/models/overview-fast.glb','/textures/lake.webp'];
    const models=Array.from({length:48},(_,i)=>i%2?actorURL('daiyu'):setURL('gate'));
    try{
      useProgress.setState({errors:[...other,...models]});
      expect(useProgress.getState().errors).toEqual([...other,...models.slice(-32)]);
    }finally{useProgress.setState({errors:previous})}
  });

  it('skips an abandoned request even if a network slot opens in the same turn',async()=>{
    vi.useFakeTimers();
    const queue=new DownloadQueue(1),stop=queue.reserveModel(set)!;
    const slot=queue.enqueue('busy',async()=>new Response());
    const download=vi.fn(async()=>new Response());
    const stale=queue.enqueue(set,download,undefined,true);
    const aborted=expect(stale).rejects.toMatchObject({name:'AbortError'});
    const other=queue.enqueue('other',async()=>new Response());
    stop();
    await Promise.all([slot,other]);
    await vi.runAllTimersAsync();
    await aborted;
    expect(download).not.toHaveBeenCalled();
  });
  it('promotes a reserved set and high rig while preserving bootstrap priority',async()=>{
    const queue=new DownloadQueue(1),order:string[]=[];
    let free!:(r:Response)=>void;
    const slot=queue.enqueue('busy',()=>new Promise<Response>(resolve=>{free=resolve}));
    const stopSet=queue.reserveModel(set)!,stopRig=queue.reserveModel(portrait)!;
    const paths=[set,portrait,'models/characters-stream/old-low.glb','models/overview-fast.glb'];
    const tasks=paths.map(path=>queue.enqueue(path,async()=>{order.push(path);return new Response()}));
    free(new Response());
    await Promise.all([slot,...tasks]);
    expect(order).toEqual([paths[3],portrait,set,paths[2]]);
    stopSet();stopRig();
  });

  it('leaves started transfers, nonshared requests and replacement jobs untouched',async()=>{
    vi.useFakeTimers();
    const queue=new DownloadQueue(1),gate=queue.reserveModel(set)!;
    let free!:(r:Response)=>void;
    const slot=queue.enqueue(set,()=>new Promise<Response>(resolve=>{free=resolve}),undefined,true);
    const request=new AbortController(),exit=queue.reserveModel(portrait)!;
    const stale=queue.enqueue(portrait,async()=>new Response(),request.signal,true);
    const privateRequest=queue.enqueue(portrait,async()=>new Response());
    gate();exit();
    request.abort();
    await expect(stale).rejects.toMatchObject({name:'AbortError'});
    const replacement=queue.enqueue(portrait,async()=>new Response(),undefined,true);
    await vi.runAllTimersAsync();
    expect(queue.snapshot()).toEqual({active:1,running:[set],pending:[portrait,portrait]});
    free(new Response());
    await Promise.all([slot,replacement,privateRequest]);
    expect(queue.snapshot().active).toBe(0);
  });

  it('revisits the same URL before and after queued cancellation using Drei and Three FileLoader',async()=>{
    const origin='https://garden.test/';
    vi.stubGlobal('location',{href:origin});
    vi.stubGlobal('window',globalThis);
    vi.stubGlobal('self',globalThis);
    vi.stubGlobal('navigator',{connection:{saveData:true}});
    vi.stubGlobal('Request',class extends Request{
      constructor(input: RequestInfo|URL,options?:RequestInit){
        super(typeof input==='string'?new URL(input,origin):input,options);
      }
    });
    vi.stubGlobal('ProgressEvent',class extends Event{});
    let free!:()=>void;
    const busy=new Promise<void>(resolve=>{free=resolve});
    const downloads:string[]=[];
    vi.stubGlobal('fetch',async(r:Request)=>{
      const path=new URL(r.url).pathname;
      downloads.push(path);
      await busy;
      return new Response(new Uint8Array(readFileSync('public'+path)));
    });
    // Keep the real queue, byte / hash checks, FileLoader, GLTFLoader and
    // Suspense cache. Replace only the compressed scene before worker decode.
    installAssetDelivery();
    const deliver=window.fetch;
    const decoded=vi.fn(()=>new Response('{"asset":{"version":"2.0"},"scenes":[{"nodes":[]}]}'));
    window.fetch=async(input,init)=>{
      const result=await deliver(input,init);
      if(!(input instanceof Request))return result;
      await result.arrayBuffer();
      return decoded();
    };
    const queue=()=>(window as any).__gardenDownloads() as {pending:string[]};
    const busySlots=[fetch('/models/playhouses/threshold.glb'),fetch('/models/playhouses/pavilion.glb')];
    const a=actorURL('daiyu',true),b=setURL('gate'),c=actorURL('baoyu');
    const closeA=reserveStage([a,c]);
    const garden=reserveStage([c]);
    closeA();
    const closeB=reserveStage([b]);
    await Promise.resolve();
    const returnA=reserveStage([a]);
    closeB();
    await vi.waitFor(()=>expect(queue().pending).not.toContain(set));
    expect(queue().pending).toContain(portrait);
    expect(queue().pending).toContain('models/characters-stream/baoyu-low.glb');
    // B's queued callback has been rejected. Its next reservation must start
    // a fresh job, not receive that stale rejection from FileLoader or Drei.
    const returnB=reserveStage([b]);
    expect(queue().pending).toContain(set);
    returnA();
    await vi.waitFor(()=>expect(queue().pending).not.toContain(portrait));
    const finalA=reserveStage([a]);
    expect(queue().pending).toContain(portrait);
    expect(downloads).toHaveLength(2);
    const errors=useProgress.getState().errors.length;
    free();
    await Promise.all(busySlots);
    await vi.waitFor(()=>{
      expect(decoded).toHaveBeenCalledTimes(3);
      expect(useProgress.getState().active).toBe(false);
    });
    expect(useProgress.getState().errors.length).toBe(errors);
    expect(downloads.slice(2).sort()).toEqual(['/'+set,'/'+portrait,'/models/characters-stream/baoyu-low.glb'].sort());
    finalA();returnB();garden();
    await Promise.resolve();
    expect(stageCacheSnapshot()).toMatchObject({actors:{pending:0},sets:{pending:0}});
  });
});
