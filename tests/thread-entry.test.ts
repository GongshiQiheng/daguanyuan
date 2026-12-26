import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import type {CanonData} from '../src/data/types';
import manifest from '../public/scene-manifest.json';
import places from '../data/canon/places.json';
import characters from '../data/canon/characters.json';
import {useGarden} from '../src/state/store';
import {beginThread,closeThread,startThread,useThread} from '../src/fate/entry';
import {useHistoryPage} from '../src/fate/history';
import {useStoryHost} from '../src/simulation/entry';
import {useSimulation} from '../src/simulation/store';
import {createJournal} from '../src/simulation/world';
import {showBook,useVisit} from '../src/journey/visit';
import {volumes} from '../src/journey/volumes';
import {beginLife,endLife,useLife} from '../src/journey/life/visit';
import {enterCourt,siteShots,useCourt} from '../src/repertory/court';
import {closeReplay,revisit} from '../src/repertory/navigation';

const data={manifest,places,characters} as unknown as CanonData;
const volume=volumes.find(v=>v.id==='threshold')!;
beforeEach(()=>{
  useGarden.setState({data});
  useStoryHost.setState({runtime:useSimulation,status:'idle'});
});
afterEach(()=>{
  vi.unstubAllGlobals();
  endLife();closeReplay();
  useVisit.setState(useVisit.getInitialState(),true);
  useCourt.setState(useCourt.getInitialState(),true);
  useGarden.setState(useGarden.getInitialState(),true);
  useSimulation.setState(useSimulation.getInitialState(),true);
  useStoryHost.setState(useStoryHost.getInitialState(),true);
  useThread.setState({open:false});
});

describe('thread entry from the garden and the volume dialog',()=>{
  it('sets aside only an idle simulation on an explicit press and retains unsaved work',()=>{
    const journal=createJournal(data),progress=useHistoryPage.getState();
    const drafts={daiyu:{message:'还有一句话',tone:'chat' as const}};
    useSimulation.setState({open:true,journal,unsavedEditions:['original80'],conversationDrafts:drafts});
    showBook(volume);
    expect(beginThread()).toBe(false);
    expect(useSimulation.getState().open).toBe(true);
    expect(startThread()).toBe(true);
    expect(useSimulation.getState()).toMatchObject({open:false,unsavedEditions:['original80'],conversationDrafts:drafts});
    expect(useVisit.getState().opened).toBeUndefined();
    expect(useThread.getState().open).toBe(true);
    closeThread();
    expect(useSimulation.getState().journal).toBe(journal);
    expect(useHistoryPage.getState()).toBe(progress);
  });

  it.each(['playing','paused'] as const)('keeps a %s tour until the visitor explicitly opens the thread',status=>{
    useGarden.setState({tourState:{routeId:'first-look',index:2,status,revision:1}});
    showBook(volume);
    expect(beginThread()).toBe(false);
    expect(useGarden.getState().tourState.status).toBe(status);
    expect(startThread()).toBe(true);
    expect(useGarden.getState().tourState.status).toBe('idle');
    expect(useVisit.getState().opened).toBeUndefined();
  });

  it.each(['deciding','executing','reviewing','parsing','conversing'] as const)('leaves %s work and the open book intact',phase=>{
    showBook(volume);
    for(const open of [true,false]){
      useSimulation.setState({open,phase});
      expect(startThread()).toBe(false);
      expect(useSimulation.getState()).toMatchObject({open,phase});
      expect(useVisit.getState().opened).toBe(volume.id);
    }
    useSimulation.setState({phase:'ready'});
    expect(startThread()).toBe(true);
  });

  it('honours auto-play, pending simulation startup and the reading cap before leaving the previous view',()=>{
    showBook(volume);
    useSimulation.setState({open:true,automatic:true});
    expect(startThread()).toBe(false);
    useSimulation.setState({automatic:false});
    useStoryHost.setState({status:'loading'});
    expect(startThread()).toBe(false);
    useStoryHost.setState({status:'idle'});
    useGarden.setState({spoilerLimit:25});
    expect(startThread()).toBe(false);
    expect(useSimulation.getState().open).toBe(true);
    expect(useVisit.getState().opened).toBe(volume.id);
    useGarden.setState({spoilerLimit:26});
    useCourt.setState({canvas:{status:'unavailable'}});
    expect(startThread()).toBe(true);
    expect(useCourt.getState().session).toBeUndefined();
  });

  it('does not displace a restore dialog, open page or court performance',()=>{
    vi.stubGlobal('document',{querySelector:()=>({})});
    expect(beginThread()).toBe(false);
    vi.unstubAllGlobals();
    revisit({chapter:26});
    expect(startThread()).toBe(false);
    closeReplay();
    const shot=siteShots[0];
    useGarden.getState().choosePlace(shot.placeId);
    enterCourt(shot);
    expect(startThread()).toBe(false);
    expect(useCourt.getState().session?.shot).toBe(shot);
  });

  it('hands keyboard focus back on exit without stealing it from a courtyard or a dialog',()=>{
    const thread={focus:vi.fn()},home={focus:vi.fn()},main={focus:vi.fn(),querySelector:(s:string)=>s==='.thread-screen'?thread:home};
    let dialog=false;
    const frames:(()=>void)[]=[];
    vi.stubGlobal('document',{getElementById:()=>main,querySelector:()=>dialog?{}:null});
    vi.stubGlobal('requestAnimationFrame',(fn:()=>void)=>frames.push(fn));
    startThread();frames.shift()!();
    expect(thread.focus).toHaveBeenCalledOnce();
    closeThread();frames.shift()!();
    expect(home.focus).toHaveBeenCalledOnce();
    startThread();frames.shift()!();
    closeThread();
    expect(beginLife('yihongyuan')).toBe(true);
    frames.shift()!();
    expect(home.focus).toHaveBeenCalledOnce();
    expect(startThread()).toBe(true);
    expect(useLife.getState().visit).toBeUndefined();
    frames.shift()!();
    closeThread();dialog=true;frames.shift()!();
    expect(home.focus).toHaveBeenCalledOnce();
  });
});
