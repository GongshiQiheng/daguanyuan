import {useState} from 'react';
import {ChevronLeft,ChevronRight,Feather,Map,Play,ScrollText} from 'lucide-react';
import {useGarden} from '../state/store';
import {bookmark,chapterSpan,firstAt,openingVolume,remaining,visible,visibleSteps,visibleTitle,volumeNumber,volumes,wholeVolume} from './volumes';
import {resumeVolume,showBook,useVisit} from './visit';

export default function Entrance(){
  const [choice,browse]=useState<string>();
  const limit=useGarden(s=>s.spoilerLimit),ledger=useVisit(s=>s.ledger);
  const visibleVolumes=volumes.filter(v=>visible(v.steps[0],limit));
  const volume=visibleVolumes.find(v=>v.id===choice)??openingVolume(ledger,limit);
  if(!volume)return <section className="entrance short-entry">
    <h1>一园山水</h1><p>已读至第 {limit} 回。第十七回起，可以循迹入戏。</p>
    <button onClick={()=>showBook(undefined,'map')} className="begin-visit"><Map size={18}/>展开园图</button>
  </section>;
  const steps=visibleSteps(volume,limit),stamps=steps.filter(s=>ledger.solved.includes(s.sceneId)).length;
  const focus=bookmark(volume,ledger,limit);
  const reading=steps.some(s=>s.sceneId===ledger.last)||stamps>0,finished=!remaining(volume,ledger,limit);
  const go=(change:number)=>browse(visibleVolumes[(visibleVolumes.indexOf(volume)+change+visibleVolumes.length)%visibleVolumes.length].id);
  const count=visibleVolumes.flatMap(v=>visibleSteps(v,limit)).filter(s=>ledger.solved.includes(s.sceneId)).length;
  return <section className="entrance" aria-label="循迹入戏">
    <div className="chapter-wheel">
      <button onClick={()=>showBook(volume)}><ScrollText size={16}/>循迹入戏</button>
      <i/>{volumeNumber(volume)}<span>·</span>{chapterSpan(volume,limit)}
      {visibleVolumes.length>1&&<div>
        <button aria-label="上一卷" onClick={()=>go(-1)}><ChevronLeft size={19}/></button>
        <button aria-label="下一卷" onClick={()=>go(1)}><ChevronRight size={19}/></button>
      </div>}
    </div>
    <div aria-live="polite" key={volume.id}>
      <h1>{visibleTitle(volume,limit)}</h1>
      <p>{reading&&!finished||!wholeVolume(volume,limit)?focus.question:volume.lead}</p>
    </div>
    <div className="begin-visit-actions">
      <button className="begin-visit" onClick={()=>resumeVolume(volume)} title={'从第 '+firstAt(focus).chapter+' 回开始'}>
        <Play size={15} fill="currentColor"/>{finished?'重温此卷':reading?'接着入戏':'入戏'}
      </button>
      <button onClick={()=>showBook(volume)} className="browse-visit">{visibleVolumes.length===volumes.length?'十二卷':'选卷'}<ChevronRight size={15}/></button>
      <button onClick={()=>showBook(volume,'album')} className="collected" title="查看已收集的行笺"><Feather size={16}/>行笺{count>0&&<small>{count}</small>}</button>
    </div>
  </section>;
}
