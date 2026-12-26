import {AfterPlay} from './StoryBridge';
import {useEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpenText,Check,ChevronDown,Feather,Repeat2,ScrollText} from 'lucide-react';
import {loadChapter} from '../repertory/reading';
import type {CourtProgram} from '../repertory/courtProgram';
import {leaveCourt} from '../repertory/court';
import {revisit,useReplay} from '../repertory/navigation';
import {useGarden} from '../state/store';
import {allSolved,answerPair,firstAt,onward,titleAt,volumeNumber,visibleTitle,wholeVolume} from './volumes';
import {record,routePosition,showBook,startStep,useVisit} from './visit';
import './field.css';

type Props={sequence:NonNullable<ReturnType<typeof routePosition>>;run:CourtProgram;done:boolean;ready:boolean;recall:(i:number)=>void;pause:()=>void};

export default function FieldNote({sequence,run,done,ready,recall,pause}:Props){
  const {volume:v,step,index}=sequence;
  const ledger=useVisit(s=>s.ledger),temporary=useVisit(s=>s.temporary);
  const limit=useGarden(s=>s.spoilerLimit),places=useGarden(s=>s.data?.places);
  const next=onward(step,ledger,limit),known=ledger.solved.includes(step.sceneId),complete=wholeVolume(v,limit)&&allSolved(v,ledger);
  const [hint,reveal]=useState(!!step.readExcerpt),[compact,fold]=useState(false);
  const [quote,read]=useState<string|null>(null);
  const onPage=useReplay(s=>s.request!==null);
  const cue=run.scores.findIndex(s=>s.beat.id===step.beatId);
  const score=run.scores[cue],buttons=useRef<HTMLDivElement>(null);
  const asking=!known;
  const load=ready&&done;
  useEffect(()=>{
    if(!load||!score||quote!==null||!('chapterSha256' in score.scene))return;
    const {highlight:h}=score.beat;
    if(!h)return;
    const task=new AbortController();
    loadChapter(score.scene.chapter,score.scene.chapterSha256,task.signal).then(book=>{
      if(!task.signal.aborted)read(book.paragraphs[h.paragraphId]?.slice(h.start,h.end)??'');
    }).catch(()=>{if(!task.signal.aborted)read('');});
    return ()=>task.abort();
  },[load,score,quote]);
  const label=next&&places?.find(p=>p.id===firstAt(next).placeId)?.name;
  const back=()=>{pause();leaveCourt();showBook(v);};
  const follow=()=>{
    if(next){startStep(next);return;}
    leaveCourt();
    showBook(v,'volumes',complete);
  };
  const options=answerPair(step);
  const pick=(word:string)=>{
    if(word===step.answer){record(step,true);reveal(false);}
    else {reveal(true);recall(cue);}
  };
  useEffect(()=>{
    if(onPage||!load||compact)return;
    const hit=(e:KeyboardEvent)=>{
      if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.repeat||
         (e.target instanceof Element&&e.target.closest('dialog,input,textarea,select,[contenteditable=true]')))return;
      if(asking&&(e.key==='1'||e.key==='2')){
        const button=buttons.current?.querySelectorAll<HTMLButtonElement>('button')[Number(e.key)-1];
        if(button){e.preventDefault();button.click();}
      }
    };
    window.addEventListener('keydown',hit);
    return ()=>window.removeEventListener('keydown',hit);
  },[load,onPage,asking,compact]);

  const replay=()=>{fold(false);recall(cue);};
  return <>
    <button type="button" className="field-thread" onClick={back} aria-label={'打开卷册 · '+visibleTitle(v,limit)}>
      <ScrollText size={16}/><span>{volumeNumber(v)}&emsp;{visibleTitle(v,limit)}</span><b>{index+1} / {v.steps.filter(s=>limit===null||firstAt(s).chapter<=limit).length}</b>
    </button>
    {!load&&ready&&<span className="field-listen">{step.readExcerpt?'听完翻原文 · ':hint?'再看这一处 · ':''}{step.question}</span>}
    {load&&!compact&&<section aria-label="循迹手记" className="field-note" aria-live="polite">
      <header><span><Feather size={15}/>{asking?'留心这一幕':'收入行笺 · '+step.seal}</span>
        <button aria-label="收起手记" onClick={()=>fold(true)}><ChevronDown size={17}/></button>
      </header>
      {asking?<><h3>{step.question}</h3>
        <div className="field-options" ref={buttons}>{options.map((o,i)=><button key={o} onClick={()=>pick(o)}><i>{i+1}</i>{o}</button>)}</div></>
      :<p className="field-after"><Check size={17}/>{step.insight}</p>}
      {(hint||!asking)&&quote&&<blockquote><small>原文</small>{quote}</blockquote>}
      <div className="field-foot">
        <button onClick={replay}><Repeat2 size={16}/>再看一遍</button>
        <button onClick={()=>{pause();revisit({shot:{sceneId:step.sceneId,beatId:step.beatId}});}}><BookOpenText size={15}/>对读</button>
        {asking?<button onClick={()=>{if(quote==='')read(null);reveal(true);}} disabled={hint&&quote!==''}>{quote===''?'重试原文':hint?(quote?'已展开原文':'正在翻书…'):'翻原文找线索'}</button>:
          <button className="field-next" onClick={follow}><span>{next?(label+' · '+titleAt(next)):complete?'合卷':'已到阅读进度'}</span><ArrowRight size={15}/></button>}
      </div>
      {!asking&&<AfterPlay step={step}/>}
      {temporary&&<small role="alert">浏览器不允许保存，本次行笺仅在当前页面保留。</small>}
    </section>}
    {load&&compact&&<button className="field-unfold" onClick={()=>fold(false)}><Feather size={16}/>展开手记</button>}
  </>;
}
