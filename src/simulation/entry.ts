import {create,createStore,useStore,type StoreApi} from 'zustand';
import {useGarden} from '../state/store';
import {savedAccess} from './access';
import {hiddenWorld} from './readingLimit';
import {savedEdition} from './selectedEdition';

type Panels=typeof import('../panels/StoryRuntime');
type Runtime=Panels['useSimulation'];
type EntryState=Pick<ReturnType<Runtime['getState']>,
  'editionId'|'accessToken'|'open'|'journal'|'preview'|'phase'|'immersive'|'cameraMode'|'focused'|
  'automatic'|'sceneReady'|'playback'|'ifComposerOpen'|'comicCue'|'comicAutomatic'|'libraryOpen'|'error'|'backgroundNotice'|
  'toggle'|'selectEdition'|'openWorld'>;
type Readable=Pick<StoreApi<EntryState>,'getState'|'getInitialState'|'subscribe'>;
type Intent=(panels:Panels)=>void;

// Before the first story, expose only the controls needed on a walk. Once
// activated all selectors subscribe directly to the original journal store.
const idle=createStore<EntryState>(()=>({
  editionId:savedEdition(),accessToken:savedAccess(),open:false,journal:null,preview:null,
  phase:'ready',immersive:false,cameraMode:'close',focused:null,automatic:false,sceneReady:false,
  playback:null,ifComposerOpen:false,comicCue:null,comicAutomatic:true,libraryOpen:false,error:'',backgroundNotice:'',
  openWorld:branch=>requestStory(m=>m.useSimulation.getState().openWorld(branch)),
  selectEdition:id=>requestStory(m=>m.useSimulation.getState().selectEdition(id)),
  toggle:()=>requestStory(m=>m.useSimulation.getState().toggle()),
}));
export const useStoryHost=create<{
  runtime?:Runtime;panels?:Panels;status:'idle'|'loading'|'failed';
}>(()=>({status:'idle'}));

function useEntry():EntryState;
function useEntry<T>(selector:(state:EntryState)=>T):T;
function useEntry<T>(selector?:(state:EntryState)=>T){
  const store:Readable=useStoryHost(s=>s.runtime)??idle;
  return useStore<Readable,EntryState|T>(store,selector??(state=>state));
}
export const useSimulation=Object.assign(useEntry,{
  getState:():EntryState=>(useStoryHost.getState().runtime??idle).getState(),
  setState(change:Partial<Pick<EntryState,'automatic'|'accessToken'|'error'|'sceneReady'>>){
    (useStoryHost.getState().runtime??idle).setState(change);
  },
});
export function useWorldHidden(){
  const limit=useGarden(s=>s.spoilerLimit);
  return useSimulation(s=>s.open&&hiddenWorld(s.journal,s.preview,limit));
}

let pending:Promise<Panels>|undefined;
let intent:Intent|undefined;

// A caller importing the journal directly (e.g. save tools) already owns
// a runtime. During a deferred import we wait for validation before exposing it.
export function registerSimulation(runtime:Runtime){
  if(!pending)useStoryHost.setState({runtime});
}
async function activate(){
  const panels=await import('../panels/StoryRuntime');
  const runtime=panels.useSimulation,data=useGarden.getState().data;
  if(!data)throw Error('资料尚未载入');
  await runtime.getState().initialize(data);
  if(!useStoryHost.getState().runtime){
    // A renderer can finish loading or lose its context while a compressed
    // save is being read. Transfer the latest state, never a stale snapshot.
    const {accessToken,sceneReady}=idle.getState();
    runtime.setState({accessToken,sceneReady});
  }
  useStoryHost.setState({runtime,panels});
  return panels;
}
function loadStory(){
  return pending??=activate().finally(()=>{pending=undefined;});
}

export function cancelStory(){
  intent=undefined;
  useStoryHost.setState({status:'idle'});
}
export function retryStory(){if(intent)requestStory(intent);}
export function requestStory(next:Intent){
  const {panels}=useStoryHost.getState();
  // A background album refresh may have succeeded while the user was
  // deciding whether to retry a previously failed interactive load.
  if(panels){
    if(intent)cancelStory();
    next(panels);
    return;
  }
  intent=next;
  useStoryHost.setState({status:'loading'});
  void loadStory().then(ready=>{
    if(intent!==next)return;
    cancelStory();
    next(ready);
  },()=>{
    if(intent===next)useStoryHost.setState({status:'failed'});
  });
}

/** A returning album can refresh without opening or replacing a user action. */
export function resumeAlbum(){
  void loadStory().then(m=>m.useDreams.getState().initialize()).catch(()=>{});
}
