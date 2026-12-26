import {useState,type ReactNode} from 'react';
import {ArrowRight,Feather,RotateCcw,ScrollText} from 'lucide-react';
import {useGarden} from '../state/store';
import {editionFor} from '../data/editions';
import {useSimulation,requestStory} from '../simulation/entry';
import {useArt,visibleArt} from '../panels/ReferenceExperience';
import Afterwalk from './Afterwalk';
import {Leaf,Trail} from './Notebook';
import {useThread,closeThread} from './entry';
import {noteProgress,useHistoryPage} from './history';
import {story,coda,answerAt,outcome} from './script';
import {restartMain,wayKey,type Progress,type Way} from './save';

export function Painting({place,chapter}:{place:string;chapter:number}){
  const {images}=useArt(),limit=useGarden(s=>s.spoilerLimit);
  const [failed,hide]=useState('');
  const all=images.filter(i=>visibleArt(i,limit)&&i.chapters.every(n=>n<=chapter));
  const art=all.find(i=>i.placeId===place&&i.chapters.includes(chapter))??all.find(i=>i.placeId===place)??all.find(i=>i.placeId===null);
  return art&&art.id!==failed?<figure className="thread-painting">
    <img alt="" src={import.meta.env.BASE_URL+art.url} onError={()=>hide(art.id)}/>
    <figcaption>孙温绘 · {art.title.replace('·孙温','')} / 借景</figcaption>
  </figure>:null;
}

function Handoff({page,close}:{page:Progress;close:()=>void}){
  const [message,warn]=useState('');
  const editionId=useSimulation(s=>s.editionId),catalog=useGarden(s=>s.data?.editionCatalog);
  const active=useSimulation(s=>s.journal),count=active?.archives.length??0;
  const full=!!active?.if&&count>=3;
  const [door,wind,parcel]=page.picks;
  const confirm=()=>requestStory(m=>{
    if(!useThread.getState().open||useHistoryPage.getState().page!==page)return;
    const s=m.useSimulation.getState();
    if(!active||s.journal!==active||s.editionId!==editionId){warn('存档刚刚有变动，请重新查看前情。');return}
    if(!s.enterThread(page,closeThread))warn(m.useSimulation.getState().error||'请先结束进行中的推演，再试一次。');
  });
  return <Leaf title="带着前情，另开一局" close={close}>
    <small>{editionFor(editionId,catalog).shortTitle} · 第三十七回 · 海棠社散后</small>
    <p>此刻，三人都在秋爽斋。你能替他们开口，也能把话留在心里。</p>
    <details className="thread-handoff"><summary>三人各自知道什么</summary>
    <div className="thread-voices"><small>林黛玉</small>{answerAt('gate',door).memory}{answerAt('linen',parcel).memory}</div>
    <div className="thread-voices"><small>薛宝钗</small>{answerAt('window',wind).memory}</div>
    <div className="thread-voices"><small>贾宝玉</small>{story.hillside.baoyu[door as Way[0]]}{story.parting[parcel as Way[2]]}</div>
    </details>
    <p>新建本机推演支线（IF），保留主世界和入戏进度。{active?.if&&!full?'当前支线将移入历史，届时共 '+(count+1)+' 条，上限 3 条。':''}散社后有四轮本地对话，无需口令。</p>
    {full&&<p role="alert">已保留三条历史，请先在推演里导出并整理世界线。</p>}
    {message&&<p role="alert">{message}</p>}
    <div className="thread-row"><button onClick={close}>暂不入局</button>
      <button disabled={full||!active} className="thread-ink" onClick={confirm}>确认新建支线<ArrowRight size={15}/></button></div>
  </Leaf>;
}

export default function Ending({page,book,after,paper}:{page:Progress;book:()=>void;after:ReactNode;paper:boolean}){
  const [panel,show]=useState<'restart'|'carry'>();
  const close=()=>show(undefined);
  const way=page.picks as Way,[title,line]=outcome(way);
  const previous=page.endings.slice().reverse().find(w=>wayKey(w)!==wayKey(way));
  const preview=()=>requestStory(()=>{
    if(useThread.getState().open&&useHistoryPage.getState().page===page)show('carry');
  });
  return <section className="thread-end" aria-label="这一程的回音">
    <Painting place="qiushuangzhai" chapter={37}/>
    <article>
      <small className="thread-seal">海棠社散后 · 我的另演</small>
      <h2>{title}</h2><p className="thread-postscript">{line}</p>
      <p>{coda(way)}</p>
      {after}

      <div className="thread-end-actions">
        <button className="thread-sim" onClick={preview}><Feather size={16}/>带着前情去推演<ArrowRight size={17}/></button>
        <button onClick={book}><ScrollText size={16}/>重选一处</button>
        <button onClick={()=>show('restart')}><RotateCcw size={16}/>从头再来</button>
      </div>
      {previous&&<small>{title===outcome(previous)[0]?'同一结局，另一次走法':('与「'+outcome(previous)[0]+'」相比')}</small>}
      <Trail way={way} compare={previous}/>
      <Afterwalk page={page} paper={paper}/>
    </article>
    {panel==='carry'?<Handoff page={page} close={close}/>:panel==='restart'&&<Leaf title="再听一声叩门" close={close}>
      <p>重新从怡红院开始。已经收录的 {page.endings.length} 段经历会保留在「前尘」，随时可以重读。</p>
      <div className="thread-row"><button onClick={close}>留在这里</button>
        <button className="thread-ink" onClick={()=>noteProgress(page,restartMain(page))}>重新入戏</button></div>
    </Leaf>}
  </section>;
}
