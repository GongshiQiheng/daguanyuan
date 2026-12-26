import {useLayoutEffect,useRef} from 'react';
import {Eye,Check,ArrowRight} from 'lucide-react';
import type {SiteShot} from '../repertory/court';
import {witnessPoints} from '../scene/nightWitnessMarks';
import script from '../../data/canon/garden-thread-later.json';
import {pinTo} from './lens';
import {giveWord,inspectTrace,traces,promises,returnToRoom,type Trace} from './sequel';
import {noteProgress} from './history';
import type {Progress} from './save';

const scene=script.inquiry;
function Pin({id,shot,onClick}:{id:Trace;shot:SiteShot;onClick:()=>void}){
  const element=useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>pinTo({element:element.current!,point:witnessPoints[id],shot}),[shot,id]);
  return <button className="thread-handle thread-inspect" ref={element} aria-label={'细看'+scene.traces[id].label}
    title={scene.traces[id].label} onClick={onClick}><Eye size={21}/></button>;
}
export function WitnessPins({page,shot}:{page:Progress;shot:SiteShot}){
  const p=page.later!;
  return traces.map(id=>p.looked!.includes(id)?null:
    <Pin key={id} id={id} shot={shot} onClick={()=>noteProgress(page,{...page,later:inspectTrace(p,id)})}/>);
}
export function WitnessReply({page}:{page:Progress}){
  const p=page.later!,looked=p.looked!,last=looked.at(-1);
  const complete=looked.length===traces.length;
  return complete?<div className="thread-question">
    <div className="thread-ask"><h2>{script.parts.witness.task}</h2></div>
    <p className="thread-reflection">{scene.traces[last!].finding}</p>
    <div className="thread-answers">{promises.map(word=>{
      const {label,line}=scene.words[word];
      return <button key={word} onClick={()=>noteProgress(page,{...page,later:giveWord(p,word)})}>
        <span><b>{label}</b><small>另演</small></span><span>{line}</span>
      </button>;
    })}</div>
  </div>:<div className="thread-reaction">
    <small>灯下问心 · {looked.length} / 3</small>
    <p role="status">{last?scene.traces[last].finding:scene.ask}</p>
    <div className="thread-traces">{traces.map(id=>{
      const found=looked.includes(id);
      return <button key={id} disabled={found} onClick={()=>noteProgress(page,{...page,later:inspectTrace(p,id)})}>
        {found?<Check size={15}/>:<Eye size={15}/>}{scene.traces[id].label}
      </button>;
    })}</div>
  </div>;
}
export function WitnessDoor({page}:{page:Progress}){
  return <button className="thread-trace-start" onClick={()=>noteProgress(page,{...page,later:returnToRoom(page.later!)})}>
    回怡红院，听晴雯亲口说<ArrowRight size={16}/>
  </button>;
}
