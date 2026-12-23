import {useEffect,useState} from 'react';
import {retryChunk} from '../loading/retryChunk';
import {useSimulation} from '../simulation/store';
import {useGarden} from '../state/store';

const Console=retryChunk(()=>import('./SimulationPanel'));

// The header, edition picker and saved stories need the journal on entry.
// Only the console needs the worldline editor, IF form and history panels.
// Keep the first successful mount so an unfinished prompt survives a stroll.
export default function SimulationEntry(){
  const data=useGarden(s=>s.data);
  const open=useSimulation(s=>s.open);
  const [visited,remember]=useState(open);
  const [attempt,retry]=useState(0);
  useEffect(()=>{if(data)useSimulation.getState().initialize(data)},[data]);
  useEffect(()=>{if(open)remember(true)},[open]);
  if(!open&&!visited)return null;
  const notice=(failed:boolean)=>open?<aside className="simulation-panel" aria-label="世界推演控制台">
    <div className="sim-heading">
      <div role={failed?'alert':'status'}>{failed?'推演面板暂时无法载入':'正在打开推演面板…'}</div>
      {failed&&<button className="sim-expand" onClick={()=>retry(n=>n+1)}>重试</button>}
      <button className="sim-expand" onClick={()=>useSimulation.getState().toggle()}>返回园林</button>
    </div>
  </aside>:null;
  return <Console key={attempt} args={{}} loading={notice(false)} fallback={notice(true)}
    onFailure={()=>useSimulation.setState({automatic:false})}/>;
}
