import {act,createElement,Fragment} from 'react';
import {createRoot,extend} from '@react-three/fiber';
import {Group,Mesh,PlaneGeometry,Scene,ShaderMaterial} from 'three';
import {afterEach,expect,it,vi} from 'vitest';
import {useCharacterRecovery,pendingCharacter,reportCharacterFailure} from '../src/scene/characterRecovery';
import GardenCharacter from '../src/scene/GardenCharacter';
import {useSimulation} from '../src/simulation/store';
import {reserveCharacter,retryStage} from '../src/repertory/resources';
import {readActor} from './performerFixture';

vi.mock('../src/simulation/store',async()=>({
  useSimulation:(await import('zustand')).create(()=>({open:true,focused:'daiyu',cameraMode:'follow'})),
}));
vi.mock('../src/repertory/resources',()=>({
  useStageResource(){},reserveCharacter:vi.fn(),retryStage:vi.fn(),
}));
vi.mock('@react-three/drei',()=>({
  Html:()=>null,
  useGLTF:(url:string)=>load(url),
}));

const notice=()=>pendingCharacter(useCharacterRecovery.getState(),'daiyu');

it('keeps a newer retry when a previous canvas releases its notice and prioritizes the active actor',()=>{
  const stale=reportCharacterFailure('baoyu','low',()=>{});
  const other=reportCharacterFailure('baoyu','low',()=>{});
  const current=reportCharacterFailure('daiyu','high',()=>{});
  stale();
  expect(notice()?.id).toBe('daiyu');
  expect(pendingCharacter(useCharacterRecovery.getState(),null)?.id).toBe('baoyu');
  current();
  expect(notice()?.id).toBe('baoyu');
  other();
  expect(notice()).toBeUndefined();
});

let load:(url:string)=>{scene:Group};
afterEach(()=>{
  vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();vi.clearAllMocks();
  useSimulation.setState({open:true,focused:'daiyu',cameraMode:'follow'});
});

// Actual React/Suspense and R3F reconciliation with an inert renderer.
// The two loaders below control only when a rig becomes available.
async function mount(ids:('daiyu'|'baoyu')[]=['daiyu']){
  // Register the same primitives as the live character, including its
  // projected shadow. A missing primitive triggers the load boundary.
  extend({Group,Mesh,PlaneGeometry,ShaderMaterial});
  vi.spyOn(console,'error').mockImplementation(()=>{});
  const scene=new Scene();
  const root=createRoot({} as HTMLCanvasElement);
  const gl={render(){},setPixelRatio(){},setSize(){},xr:new EventTarget()};
  await root.configure({scene,gl:()=>gl,frameloop:'never',dpr:1,size:{width:360,height:600,top:0,left:0}});
  root.render(createElement(Fragment,null,...ids.map(id=>createElement(GardenCharacter,
    {key:id,id,pose:'wait',motion:false,tea:false,paused:false,rate:1}))));
  return {find:(name:string)=>scene.getObjectByName(name),stop:()=>root.unmount()};
}
function model(high=false,id='daiyu'){
  const {root}=readActor(id,id,high);
  root.name=(id==='daiyu'?'':id+'-')+(high?'high':'low');
  return {scene:root};
}

it('keeps the base character during a stalled or failed portrait, a retry and a change back to follow',async()=>{
  const low=model(),high=model(true);
  let finish!:()=>void;
  let pending:Promise<void>|null=new Promise<void>(resolve=>{finish=resolve});
  let suspended:Promise<void>|null=null;
  let failed=true;
  load=url=>{
    if(url.includes('-low.glb'))return low;
    if(pending){suspended=pending;throw pending}
    if(failed)throw new Error('high texture unavailable');
    return high;
  };
  const {find,stop}=await mount();
  try{
    await vi.waitFor(()=>expect(find('low')?.visible).toBe(true));
    expect(find('walking-shadow')).toBeInstanceOf(Mesh);
    useSimulation.setState({cameraMode:'portrait'});
    await vi.waitFor(()=>expect(suspended).toBe(pending));
    expect(find('low')?.visible).toBe(true);
    expect(notice()).toBeUndefined();
    pending=null;finish();
    await vi.waitFor(()=>expect(notice()?.text).toMatch(/精细造型/));
    expect(find('low')?.visible).toBe(true);
    useSimulation.setState({cameraMode:'follow'});
    await vi.waitFor(()=>expect(notice()).toBeUndefined());
    expect(find('low')?.visible).toBe(true);
    useSimulation.setState({cameraMode:'portrait'});
    await vi.waitFor(()=>expect(notice()?.text).toMatch(/精细造型/));
    pending=new Promise<void>(resolve=>{finish=resolve});
    notice()!.retry();
    expect(retryStage).toHaveBeenCalledWith([expect.stringContaining('/daiyu.glb?')]);
    await vi.waitFor(()=>expect(suspended).toBe(pending));
    expect(find('low')?.visible).toBe(true);
    failed=false;pending=null;finish();
    await vi.waitFor(()=>expect(find('high')?.visible).toBe(true));
    expect(find('walking-shadow')).toBeInstanceOf(Mesh);
    expect(notice()).toBeUndefined();
    expect(find('low')).toBeUndefined();
  }finally{stop()}
});

it('offers a separate base model retry when the first low rig fails',async()=>{
  const low=model();
  load=()=>{throw new Error('low unavailable')};
  const {find,stop}=await mount();
  try{
    await vi.waitFor(()=>expect(notice()?.text).toMatch(/人物暂未载入/));
    load=()=>low;
    notice()!.retry();
    expect(retryStage).toHaveBeenCalledWith([expect.stringContaining('/daiyu-low.glb?')]);
    await vi.waitFor(()=>expect(find('low')?.visible).toBe(true));
    expect(notice()).toBeUndefined();
  }finally{stop()}
});

it('does not reserve or read a high rig on a brief close-up, exit or rapid change of focus',async()=>{
  const base=model(),other=model(false,'baoyu'),high=model(true,'baoyu');
  const reads:string[]=[];
  load=url=>{
    if(url.includes('-low.glb'))return url.includes('baoyu')?other:base;
    reads.push(url);
    return high;
  };
  const {find,stop}=await mount(['daiyu','baoyu']);
  const upgrades=()=>vi.mocked(reserveCharacter).mock.calls.filter(([,next,current])=>next==='high'||current==='high');
  try{
    await vi.waitFor(()=>expect([find('low')?.visible,find('baoyu-low')?.visible]).toEqual([true,true]));
    vi.useFakeTimers({toFake:['setTimeout','clearTimeout']});
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
    await act(async()=>useSimulation.setState({cameraMode:'portrait'}));
    await act(async()=>{vi.advanceTimersByTime(159)});
    await act(async()=>useSimulation.setState({open:false}));
    await act(async()=>{vi.advanceTimersByTime(400)});
    await act(async()=>useSimulation.setState({open:true}));
    await act(async()=>{vi.advanceTimersByTime(130)});
    await act(async()=>useSimulation.setState({focused:'baoyu'}));
    await act(async()=>{vi.advanceTimersByTime(159)});
    expect(reads).toHaveLength(0);
    expect(upgrades()).toHaveLength(0);
    await act(async()=>{vi.advanceTimersByTime(1)});
    expect(reads[0]).toContain('/baoyu.glb?');
    expect(upgrades().map(([id])=>id)).toEqual(['baoyu','baoyu']);
    expect(find('baoyu-high')?.visible).toBe(true);
    await act(async()=>useSimulation.setState({cameraMode:'follow'}));
    expect(find('baoyu-high')).toBeUndefined();
    expect(find('baoyu-low')?.visible).toBe(true);
  }finally{vi.useRealTimers();await act(async()=>stop())}
});
