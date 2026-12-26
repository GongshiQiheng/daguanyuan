import {useLayoutEffect,useRef} from 'react';
import {revisit} from '../../repertory/navigation';
import {useGarden} from '../../state/store';
import {startThread,useThreadBusy} from '../../fate/entry';
import {knownReturns,useHistoryPage} from '../../fate/history';
import {mayRead} from '../../fate/save';
import {times} from '../../fate/sequel';
import {useEncounter} from './encounters';
import ReturnChoice from './ReturnChoice';
import {endLife,respondLife,useLife,viewReturn} from './visit';
import './life.css';

export default function LifeDock(){
  const here=useEncounter(),visit=useLife(s=>s.visit),response=useLife(s=>s.response);
  const page=useHistoryPage(s=>s.page),limit=useGarden(s=>s.spoilerLimit);
  const later=page.later?.active?page.later:null;
  const busy=useThreadBusy();
  const resume=mayRead(limit,page.step)&&(page.seen||page.picks.length>0)&&(!later||limit===null||times[later.step]<=limit);
  const control=useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{
    const first=control.current;
    if(!visit||!first)return;
    first.focus({preventScroll:true});
    return ()=>{
      if(!first.closest('.life-dock')?.contains(document.activeElement))return;
      requestAnimationFrame(()=>{
        const g=useGarden.getState();
        if(document.activeElement!==document.body||g.selectedPlaceId!==visit.place||useLife.getState().visit)return;
        const selector=g.panelOpen?'.detail-panel .life-visit':'.scene-heading .reopen-place';
        document.querySelector<HTMLElement>(selector)?.focus({preventScroll:true});
      });
    };
  },[visit]);
  if(!here||visit?.place!==here.place)return null;
  const returns=here.result?knownReturns(page,limit):[];
  const mode=returns.length<2?here.mode:returns[0]===here.result?'本次 · 另演':'对看 · 另演';
  const night=here.time==='night',detail=response==='detail',listen=response==='listen';
  const {chapter,sceneId,beatId,paragraphId,start,end,quote}=here.source;
  const read=()=>{
    const limit=useGarden.getState().spoilerLimit;
    if(limit===null||chapter<=limit)revisit({shot:{sceneId,beatId},excerpt:{paragraphId,start,end,quote}});
  };
  return <section className="life-dock" aria-label="园中日常">
    <div>
      <div className="life-heading">
        {here.result&&returns.length>1?<ReturnChoice choices={returns} value={here.result} change={viewReturn}/>:<strong>{here.title}</strong>}
        {resume&&<button className="life-continue" type="button" disabled={busy} onClick={startThread}>{busy?'推演完成后可入戏':later?'接回晴雯篇 ›':'接回一声叩门 ›'}</button>}
        <small>{night?'夜':'昼'} · {mode} · <button type="button" aria-haspopup="dialog" onClick={read}>第{chapter}回原文</button></small>
      </div>
      <div role="status" aria-atomic="true">
        {response&&<p>{detail?here.inspection:here.station?'“'+here.line+'”':here.line}</p>}
      </div>
    </div>
    <div className="life-actions">
      <button type="button" ref={control} onClick={()=>respondLife('listen')} aria-pressed={listen}>{here.listen}</button>
      <button type="button" onClick={()=>respondLife('detail')} aria-pressed={detail}>{detail?'回到院中':here.detail}</button>
      <button type="button" onClick={()=>useGarden.setState({timeOfDay:night?'day':'night'})}>{night?'转白昼':'入夜'}</button>
      <button type="button" onClick={endLife}>离开</button>
    </div>
  </section>;
}
