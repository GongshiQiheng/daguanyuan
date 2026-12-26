import {createElement} from 'react';
import {createRoot} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {Scene} from 'three';
import {createStore,useStore} from 'zustand';
import {afterEach,expect,it,vi} from 'vitest';
import {morning} from '../src/repertory/morning';
import {actorURL,prepareNextStage,reserveStage,setURL,stageCacheSnapshot} from '../src/repertory/resources';
import {useTimeline} from '../src/repertory/useTimeline';
import {initialCursor,seekGarden,stopSeeking,useRamble,type Trip} from '../src/journey/ramble';
import {useFinder,type Finder} from '../src/journey/useFinder';
import {useGarden} from '../src/state/store';

afterEach(()=>{
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function renderer(){
  const root=createRoot({} as HTMLCanvasElement);
  const gl={render(){},setPixelRatio(){},setSize(){},xr:new EventTarget()};
  await root.configure({scene:new Scene(),gl:()=>gl,frameloop:'never',dpr:1,size:{width:360,height:640,top:0,left:0}});
  return root;
}

it('updates the slider without re-rendering the cast, then pauses and seeks at the exact stage time',async()=>{
  const root=await renderer();
  const frames=new Map<number,FrameRequestCallback>();
  let id=0,renders=0,sampled=-1;
  const page=Object.assign(new EventTarget(),{hidden:false});
  vi.stubGlobal('document',page);
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{frames.set(++id,fn);return id});
  vi.stubGlobal('cancelAnimationFrame',(n:number)=>frames.delete(n));
  const frame=(ms:number)=>{
    const pending=[...frames.values()];frames.clear();
    for(const render of pending)render(ms);
  };
  let clock!:ReturnType<typeof useTimeline>;
  function Slider(){sampled=useStore(clock.progress);return null}
  function Cast(){
    renders++;
    clock=useTimeline(morning,0,false,true,0,'',0,'controls');
    return createElement(Slider);
  }
  try{
    root.render(createElement(Cast));
    await vi.waitFor(()=>expect(sampled).toBe(0));
    clock.ready(morning.id+'/'+morning.beats[0].id);
    await vi.waitFor(()=>expect(frames.size).toBe(1));
    const before=renders;
    frame(100);
    for(let i=1;i<=12;i++)frame(100+i*90);
    await vi.waitFor(()=>expect(sampled).toBe(1080));
    expect(renders).toBe(before);
    frame(1203);
    expect(clock.progress.getState()).toBe(1080);
    expect(clock.currentTime()).toBe(1103);
    page.hidden=true;page.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
    page.hidden=false;page.dispatchEvent(new Event('visibilitychange'));
    frame(1600);
    expect(clock.currentTime()).toBe(1103);
    clock.toggle();
    await vi.waitFor(()=>expect(clock.at.time).toBe(1103));
    expect(clock.playing).toBe(false);
    expect(sampled).toBe(1103);
    expect(clock.phase.current*morning.beats[0].durationMs).toBeCloseTo(1103);
    clock.seek(605);
    await vi.waitFor(()=>expect(sampled).toBe(605));
    expect(clock.phase.current*morning.beats[0].durationMs).toBeCloseTo(605);
    clock.review(0);
    await vi.waitFor(()=>expect(frames.size).toBe(1));
    expect(clock.reviewing).toBe(true);
    for(let n=0;n<=morning.beats[0].durationMs+100;n+=100)frame(2000+n);
    await vi.waitFor(()=>expect(clock.at.done).toBe(true));
    expect(sampled).toBe(clock.track.duration);
    expect(clock.play).toBe(false);
    expect(clock.finished).toBe(false);
    expect(clock.reviewing).toBe(false);
  }finally{root.unmount()}
});

it('keeps ordinary cursor movement outside the finder and still tracks a live reticle while seeking',async()=>{
  const root=await renderer(),garden=useGarden.getState(),ramble=useRamble.getState();
  const trip:Trip={id:'daguanyuan_gate',previous:garden,stops:new Map(),cursor:createStore(initialCursor)};
  let finder!:Finder,renders=0,slider=-1;
  vi.stubGlobal('window',Object.assign(new EventTarget(),{innerWidth:1024,innerHeight:768}));
  useGarden.setState({spoilerLimit:null});
  useRamble.setState({trip,ready:trip});
  function Path(){slider=useStore(trip.cursor,s=>Math.round(s.distance*100));return null}
  function Panel(){
    renders++;
    finder=useFinder(trip,true,false);
    return createElement(Path);
  }
  try{
    root.render(createElement(Panel));
    await vi.waitFor(()=>expect(slider).toBe(0));
    const before=renders;
    for(let n=1;n<=90;n++)trip.cursor.setState({distance:n/100,turn:n/1000});
    await vi.waitFor(()=>expect(slider).toBe(90));
    expect(renders).toBe(before);
    seekGarden();
    await vi.waitFor(()=>expect(finder.active).toBe(true));
    expect(finder.pose.turn).toBe(.09);
    trip.cursor.setState({turn:.1234});
    await vi.waitFor(()=>expect(finder.pose.turn).toBe(.1234));
    stopSeeking();
    await vi.waitFor(()=>expect(finder.active).toBe(false));
  }finally{
    root.unmount();useGarden.setState(garden,true);useRamble.setState(ramble,true);
  }
});

it('warms at most two new low rigs and one set, releasing on hide, cancellation and departure',async()=>{
  vi.useFakeTimers({toFake:['setTimeout','clearTimeout']});
  const page=Object.assign(new EventTarget(),{hidden:false});
  const connection={saveData:false,effectiveType:'4g'};
  vi.stubGlobal('window',globalThis);
  vi.stubGlobal('navigator',{connection});
  vi.stubGlobal('document',page);
  const warm=vi.spyOn(useGLTF,'preload').mockImplementation(()=>{});
  const clear=vi.spyOn(useGLTF,'clear').mockImplementation(()=>{});
  const current=[actorURL('baoyu'),setURL('gate')];
  const first=actorURL('qingwen'),second=actorURL('daiyu'),set=setURL('study');
  const next=[...current,actorURL('daiyu',true),'https://elsewhere.invalid/models/playhouses/gate.glb',
    first,first,set,second,actorURL('baochai'),setURL('pavilion')];
  const stop=prepareNextStage(current,next)!;
  vi.advanceTimersByTime(449);
  expect(warm).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(warm.mock.calls.map(([url])=>url)).toEqual([first,set,second]);
  expect(stageCacheSnapshot()).toMatchObject({actors:{pending:2},sets:{pending:1}});
  page.hidden=true;page.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  expect(stageCacheSnapshot()).toMatchObject({actors:{pending:0},sets:{pending:0}});
  page.hidden=false;page.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(500);
  expect(warm).toHaveBeenCalledTimes(6);
  // The next cut claims one rig before the old prefetch effect retires.
  clear.mockClear();
  const leave=reserveStage([first]);
  stop();await Promise.resolve();
  expect(stageCacheSnapshot()).toMatchObject({actors:{pending:1},sets:{pending:0}});
  expect(clear).not.toHaveBeenCalledWith(first);
  leave();await Promise.resolve();
  expect(stageCacheSnapshot()).toMatchObject({actors:{pending:0},sets:{pending:0}});
  warm.mockClear();
  prepareNextStage(current,next)!();
  vi.advanceTimersByTime(500);
  connection.saveData=true;
  const saved=prepareNextStage(current,next)!;
  vi.advanceTimersByTime(500);saved();
  connection.saveData=false;connection.effectiveType='3g';
  const slow=prepareNextStage(current,next)!;
  vi.advanceTimersByTime(500);slow();
  expect(warm).not.toHaveBeenCalled();
});
