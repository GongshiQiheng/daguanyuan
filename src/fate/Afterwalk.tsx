import {useState} from 'react';
import {ArrowRight,Footprints} from 'lucide-react';
import {useGarden} from '../state/store';
import {useCourt} from '../repertory/court';
import {lifeEncounter,type Encounter} from '../journey/life/encounters';
import {beginLife,type LifePlace} from '../journey/life/visit';
import {chapterLabel} from '../repertory/chapter';
import ReturnChoice from '../journey/life/ReturnChoice';
import {historyOf,knownReturns} from './history';
import {closeThread} from './entry';
import {Leaf} from './Notebook';
import {answerAt,info} from './script';
import {decisions,type Progress} from './save';
import {gone,type Result} from './sequel';

type Return={preview?:Result;place:LifePlace;time:Encounter['time']};
function PaperVisit({page,mark,change,close}:{
  page:Progress;mark:Return;change:(mark:Return)=>void;close:()=>void;
}){
  const limit=useGarden(s=>s.spoilerLimit);
  const {place,time}=mark,day=time==='day';
  const here=lifeEncounter(place,time,historyOf(page,limit,mark.preview),limit);
  const returns=here?.result?knownReturns(page,limit):[];
  if(!here)return null;
  return <Leaf title={here.title} close={close}>
    {here.result&&returns.length>1&&<ReturnChoice choices={returns} value={here.result} change={preview=>change({...mark,preview})}/>}
    <small>{day?'白昼':'夜里'} · {here.mode}{returns.length>1&&returns[0]!==here.result?' · 对看中':''}</small>
    <p>{here.inspection}</p>
    <div aria-live="polite">
      <h3>{here.listen}</h3><p>{here.station?'“'+here.line+'”':here.line}</p>
    </div>
    <details className="thread-history">
      <summary>对读{chapterLabel(here.source.chapter)}原文</summary>
      <blockquote>{here.source.quote}</blockquote>
    </details>
    <div className="thread-row">
      <button onClick={()=>change({...mark,time:day?'night':'day'})}>{day?'入夜':'转白昼'}</button>
      <button className="thread-ink" onClick={close}>接回故事</button>
    </div>
  </Leaf>;
}

/** Paper and WebGL visits share the same bounded history and original excerpt. */
export default function Afterwalk({page,paper=false}:{page:Progress;paper?:boolean}){
  const ready=useCourt(s=>s.canvas.status==='ready');
  const [mark,set]=useState<Return>();
  const late=page.later?.active?page.later:undefined;
  const walk=(place:LifePlace)=>{
    const time=late?gone(late)?'night':'day':place==='dicuiting'?'day':'night';
    if(paper||!ready){set({place,time});return}
    closeThread();
    useGarden.setState({timeOfDay:time});
    if(!beginLife(place))useGarden.getState().choosePlace(place);
  };
  return <>
    {late?<button className="thread-ink" onClick={()=>walk('yihongyuan')}><Footprints size={17}/>回怡红院看看</button>:
      <div className="thread-walk">
        <small><Footprints size={14}/> 回园看留下的痕迹</small>
        {(['yihongyuan','dicuiting','xiaoxiangguan'] as const).map((place,i)=>{
          const step=decisions[i];
          return <button key={place} onClick={()=>walk(place)}>{info(step).place} · {answerAt(step,page.picks[i]).trace}<ArrowRight size={13}/></button>;
        })}
      </div>}
    {mark&&<PaperVisit page={page} mark={mark} change={set} close={()=>set(undefined)}/>}
  </>;
}
