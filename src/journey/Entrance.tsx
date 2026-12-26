import {useState} from 'react';
import {ChevronLeft,ChevronRight,Feather,Map,Play,ScrollText} from 'lucide-react';
import {startThread,threadAvailable,useThreadBusy} from '../fate/entry';
import {useHistoryPage} from '../fate/history';
import {times} from '../fate/sequel';
import {mayRead} from '../fate/save';
import {useGarden} from '../state/store';
import {bookmark,chapterSpan,firstAt,openingVolume,remaining,visible,visibleSteps,visibleTitle,volumeNumber,volumes,wholeVolume} from './volumes';
import {resumeVolume,showBook,useVisit} from './visit';

export default function Entrance(){
  const [choice,browse]=useState<string>();
  const limit=useGarden(s=>s.spoilerLimit),ledger=useVisit(s=>s.ledger);
  const page=useHistoryPage(s=>s.page);
  const busy=useThreadBusy();
  const restricted=!mayRead(limit,page.step)||!!page.later?.active&&limit!==null&&times[page.later.step]>limit;
  const resumable=mayRead(limit,page.step)&&(page.seen||page.picks.length>0),ended=resumable&&page.step==='ending';
  const late=page.later?.active&&(limit===null||limit>=times[page.later.step])?page.later:undefined;
  const visibleVolumes=volumes.filter(v=>visible(v.steps[0],limit));
  const volume=visibleVolumes.find(v=>v.id===choice)??openingVolume(ledger,limit);
  if(!volume)return <section className="entrance short-entry">
    <h1>一园山水</h1><p>已读至第 {limit} 回。第十七回起，可以循迹入戏。</p>
    <button onClick={()=>showBook(undefined,'map')} className="begin-visit"><Map size={18}/>展开园图</button>
  </section>;
  const steps=visibleSteps(volume,limit),stamps=steps.filter(s=>ledger.solved.includes(s.sceneId)).length;
  const focus=bookmark(volume,ledger,limit);
  const reading=steps.some(s=>s.sceneId===ledger.last)||stamps>0,finished=!remaining(volume,ledger,limit);
  const featured=threadAvailable(limit),story=featured&&(!choice||choice==='knock');
  const ids=[...(featured?['knock']:[]),...visibleVolumes.map(v=>v.id)];
  const go=(change:number)=>browse(ids[(ids.indexOf(story?'knock':volume.id)+change+ids.length)%ids.length]);
  const count=visibleVolumes.flatMap(v=>visibleSteps(v,limit)).filter(s=>ledger.solved.includes(s.sceneId)).length;
  return <section className="entrance" aria-label="循迹入戏">
    <div className="chapter-wheel">
      <button onClick={()=>showBook(volume)}><ScrollText size={16}/>循迹入戏</button>
      <i/>{story?'亲历故事':volumeNumber(volume)}<span>·</span>{story?late?'晴雯篇':resumable?'一声叩门':'怡红院':chapterSpan(volume,limit)}
      {ids.length>1&&<div>
        <button aria-label="上一卷" onClick={()=>go(-1)}><ChevronLeft size={19}/></button>
        <button aria-label="下一卷" onClick={()=>go(1)}><ChevronRight size={19}/></button>
      </div>}
    </div>
    <div aria-live="polite" key={story?'knock':volume.id}>
      <h1>{story?late?'留一扇门':'一声叩门':visibleTitle(volume,limit)}</h1>
      <p>{story?restricted?'上次进度超出阅读范围。你可以保留它，或回到已经读过的选择。':late?limit!==null&&limit<74?'冬夜灯下，一件雀金裘，七针金线。':'一件雀金裘，一回抄检。晴雯的去处，还有谁能做主？':ended?'海棠社散了。带着这一程的前情，再续园中人的命运。':resumable?'上回的选择还在。接着亲历这段故事，也可以回到当时，另作选择。':'门外是黛玉。若你是晴雯，这一声，怎么答？':reading&&!finished||!wholeVolume(volume,limit)?focus.question:volume.lead}</p>
    </div>
    <div className="begin-visit-actions">
      {story?<button className="begin-visit" data-thread-entry disabled={busy} onClick={startThread}
        title={busy?'请先等待推演完成':'亲历《一声叩门》，进度自动保存在本机'}>
        <Play size={15} fill="currentColor"/>{busy?'推演中':restricted?'查看进度':late?(late.step==='end'?'重读结局':'接着入戏'):ended?'重读结局':resumable?'接着入戏':'入戏'}
      </button>:
      <button className="begin-visit" onClick={()=>resumeVolume(volume)} title={'从第 '+firstAt(focus).chapter+' 回开始'}>
        <Play size={15} fill="currentColor"/>{finished?'重温此卷':reading?'接着入戏':'入戏'}
      </button>}
      <button onClick={()=>showBook(volume)} className="browse-visit">{visibleVolumes.length===volumes.length?'十二卷':'选卷'}<ChevronRight size={15}/></button>
      <button onClick={()=>showBook(volume,'album')} className="collected" title="查看已收集的行笺"><Feather size={16}/>行笺{count>0&&<small>{count}</small>}</button>
    </div>
  </section>;
}
