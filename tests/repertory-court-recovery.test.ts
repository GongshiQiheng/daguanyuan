import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {createRoot} from '@react-three/fiber';
import {Scene} from 'three';
import {afterEach,expect,it,vi} from 'vitest';
import {laterVisit} from '../src/repertory/replies';
import {courtProgram} from '../src/repertory/courtProgram';
import {retryChunk} from '../src/loading/retryChunk';
import {courtGraphics,enterCourt,leaveCourt,siteShots,useCourt} from '../src/repertory/court';
import {useCourtPlayback} from '../src/panels/CourtPerformance';
import {stagePlan} from '../src/repertory/director';
import type {Repertory} from '../src/repertory/data';
import {useGarden} from '../src/state/store';

// Use actual Suspense, R3F reconciliation and the performance clock, with
// an inert renderer and no browser or network dependencies.
async function renderer(){
  const root=createRoot({} as HTMLCanvasElement);
  const gl={render(){},setPixelRatio(){},setSize(){},xr:new EventTarget()};
  await root.configure({scene:new Scene(),gl:()=>gl,frameloop:'never',dpr:1,size:{width:360,height:640,top:0,left:0}});
  return root;
}

afterEach(()=>{
  leaveCourt();courtGraphics('ready');
  useGarden.setState(useGarden.getInitialState());
  vi.unstubAllGlobals();vi.restoreAllMocks();
});

it('keeps one script attempt during repaints and creates a new lazy import after failure',async()=>{
  vi.spyOn(console,'error').mockImplementation(()=>{});
  const root=await renderer(),fail=vi.fn(),seen=vi.fn();
  function View({id}:{id:string}){seen(id);return null}
  const load=vi.fn(async()=>({default:View})).mockRejectedValueOnce(new Error('offline'));
  const Panel=retryChunk(load);
  const paint=(key:number,id:string)=>root.render(createElement(Panel,{key,args:{id},onFailure:fail}));
  try{
    paint(0,'first');
    await vi.waitFor(()=>expect(fail).toHaveBeenCalledOnce());
    paint(1,'again');
    await vi.waitFor(()=>expect(seen).toHaveBeenCalledWith('again'));
    paint(1,'playing');
    await vi.waitFor(()=>expect(seen).toHaveBeenCalledWith('playing'));
    expect(load).toHaveBeenCalledTimes(2);
  }finally{root.unmount()}
});

it.each([false,true])('waits for a new cast at exactly the interrupted time (initial pause %s)',async paused=>{
  const root=await renderer(),shot=siteShots[0];
  const book=JSON.parse(readFileSync('data/canon/repertory.json','utf8')) as Repertory;
  const scene=book.scenes.find(s=>s.id===shot.sceneId)!;
  const beat=scene.beats.find(b=>b.id===shot.beatId)!;
  const score=stagePlan(scene,beat,new Set(beat.actors.map(a=>a.id)),true)!;
  const frames=new Map<number,FrameRequestCallback>();
  let next=0;
  vi.stubGlobal('document',Object.assign(new EventTarget(),{hidden:false}));
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{frames.set(++next,fn);return next});
  vi.stubGlobal('cancelAnimationFrame',(id:number)=>frames.delete(id));
  useGarden.setState({selectedPlaceId:shot.placeId,motion:true});
  enterCourt(shot,paused?1250:undefined);
  const session=useCourt.getState().session!;
  let player!:ReturnType<typeof useCourtPlayback>;
  function Probe(){player=useCourtPlayback(session,score);return null}
  const cast=()=>useCourt.getState().cast!;
  const tick=(now:number)=>{
    const pending=[...frames.values()];frames.clear();
    for(const fn of pending)fn(now);
  };
  try{
    root.render(createElement(Probe));
    await vi.waitFor(()=>expect(cast()?.report).toBeTypeOf('function'));
    const {report:old,fail:oldFailure}=cast();
    old(true);
    await vi.waitFor(()=>expect(player.loaded).toBe(true));
    if(!paused)await vi.waitFor(()=>expect(frames.size).toBeGreaterThan(0));
    tick(100);tick(175);
    const frozen=cast().phase.current;
    expect(frozen*beat.durationMs).toBeCloseTo(paused?1250:75);
    courtGraphics('lost');
    await vi.waitFor(()=>{
      expect(player.loaded).toBe(false);
      expect(cast().playing).toBe(false);
      expect(frames.size).toBe(0);
    });
    courtGraphics('ready');
    await vi.waitFor(()=>expect(player.graphics).toBe('ready'));
    old(true);
    tick(10_000);
    expect(player.loaded).toBe(false);
    expect(cast().phase.current).toBe(frozen);
    cast().report(true);
    await vi.waitFor(()=>expect(player.loaded).toBe(true));
    expect(cast().playing).toBe(!paused);
    old(false);oldFailure('script');
    if(!paused)await vi.waitFor(()=>expect(frames.size).toBeGreaterThan(0));
    tick(20_000);
    expect(cast().phase.current).toBe(frozen);
    tick(20_050);
    expect(cast().phase.current*beat.durationMs).toBeCloseTo(paused?1250:125);
    courtGraphics('unavailable');
    await vi.waitFor(()=>expect(player.graphics).toBe('unavailable'));
    expect(player.loaded).toBe(false);
    expect(cast().playing).toBe(false);
  }finally{root.unmount()}
});

it.each(['door','ask','open'])('waits for each new cast and resumes in the correct scene (%s)',async origin=>{
  const root=await renderer();
  const door=siteShots.find(s=>s.sceneId==='original80.026.closed-door')!;
  const book:Repertory=JSON.parse(readFileSync('public/data/repertory.json','utf8'));
  const fork=book.fiction!.variations.find(f=>f.sceneId===door.sceneId)!;
  const shot=origin==='door'?door:laterVisit(fork,origin,null)!;
  const run=courtProgram(book,shot);
  const frames=new Map<number,FrameRequestCallback>();
  let id=0;
  vi.stubGlobal('document',Object.assign(new EventTarget(),{hidden:false}));
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{frames.set(++id,fn);return id});
  vi.stubGlobal('cancelAnimationFrame',(i:number)=>frames.delete(i));
  useGarden.setState({selectedPlaceId:shot.placeId,motion:true});
  enterCourt(shot,run.scores[0].beat.durationMs-34);
  const session=useCourt.getState().session!;
  let player!:ReturnType<typeof useCourtPlayback>;
  function Probe(){player=useCourtPlayback(session,run.scores[0],run);return null}
  const cast=()=>useCourt.getState().cast!;
  const tick=(ms:number)=>{
    const jobs=[...frames.values()];frames.clear();
    for(const fn of jobs)fn(ms);
  };
  try{
    root.render(createElement(Probe));
    await vi.waitFor(()=>expect(cast()?.score).toBe(run.scores[0]));
    const before=cast();
    before.report(true);
    player.clock.toggle();
    await vi.waitFor(()=>expect(frames.size).toBeGreaterThan(0));
    tick(100);tick(169);
    await vi.waitFor(()=>expect(cast().score).toBe(run.scores[1]));
    expect(before.phase.current).toBe(1);
    expect(cast().playing).toBe(false);
    const behind=cast();
    tick(8310);tick(8400);
    expect(behind.phase.current).toBe(0);
    // An async reply from the previous cast cannot unblock this one.
    before.report(true);
    await vi.waitFor(()=>expect(frames.size).toBe(0));
    behind.report(true);
    await vi.waitFor(()=>expect(frames.size).toBeGreaterThan(0));
    tick(8500);tick(8541);
    expect(behind.phase.current*behind.score.beat.durationMs).toBeCloseTo(41);
    behind.seek(1535,run.shots[0]);
    await vi.waitFor(()=>expect(cast().score).toBe(run.scores[0]));
    expect(cast().phase.current*before.score.beat.durationMs).toBeCloseTo(1535);
    expect(behind.phase.current*behind.score.beat.durationMs).toBeCloseTo(41);
    expect(cast().playing).toBe(false);
  }finally{root.unmount()}
});
