import {ArrowUpRight,BookOpen,ChevronRight,Clapperboard} from 'lucide-react';
import {useEffect,useMemo,useState} from 'react';
import {useGarden} from '../state/store';
import {LocalCanonProvider} from '../providers/LocalCanonProvider';
import {Portrait} from '../repertory/Portrait';
import type {Repertory} from '../repertory/data';
import {allowedRepertory,fetchRepertory} from '../repertory/reading';
import {chapterLabel,chapterRequest,indexChapters,indexPeople} from '../repertory/gardenIndex';
import {revisit} from '../repertory/navigation';

export default function BookIndex({query}:{query:string}){
  const open=useGarden(s=>s.indexOpen),people=useGarden(s=>s.tab==='characters');
  const data=useGarden(s=>s.data)!,limit=useGarden(s=>s.spoilerLimit);
  const selected=useGarden(s=>s.selectedCharacterId),chapter=useGarden(s=>s.selectedChapter);
  const [catalogue,load]=useState<Repertory>(),[failed,fail]=useState(false);
  useEffect(()=>{
    if(!open||catalogue||failed)return;
    const task=new AbortController();
    fetchRepertory(task.signal).then(data=>{if(!task.signal.aborted)load(data)})
      .catch(()=>{if(!task.signal.aborted)fail(true)});
    return ()=>task.abort();
  },[open,catalogue,failed]);
  const book=useMemo(()=>catalogue&&allowedRepertory(catalogue,limit),[catalogue,limit]);
  const roles=useMemo(()=>people?indexPeople(data.characters,book,query,limit):[],
    [people,data,book,query,limit]);
  const chapters=useMemo(()=>people?[]:indexChapters(LocalCanonProvider.visibleEvents(data.events,limit),book,query),
    [people,data,book,query,limit]);
  const search=query.trim();
  return <>
    <button className="go-replay" aria-haspopup="dialog" onClick={()=>revisit({library:true,query:search,personId:people?'':undefined})}>
      <BookOpen size={15}/>{search?(people?'在人物谱中查找':'在全书分场中查找'):people?'全部人物与关系':'全书分场与演出'}<ArrowUpRight size={15}/>
    </button>
    {book?<p className="book-count" role="status">{people
      ?roles.length+' 人 · '+roles.filter(c=>c.role?.modelId).length+' 位有三维造型'
      :chapters.length+' 回 · '+chapters.reduce((total,c)=>total+c.scenes.length,0)+' 场选演'}</p>
    :failed?<button className="book-retry" onClick={()=>fail(false)}>全书目录载入失败，点此重试</button>
    :<p className="book-count" role="status">正在补入全书目录…</p>}
    {people?<div className="character-list book-people">
      {roles.map(({id,name,caption,local,role})=><button key={id} aria-haspopup={local?undefined:'dialog'}
        className={selected===id?'selected':''} onClick={()=>local?useGarden.getState().chooseCharacter(id):revisit({personId:id,library:true})}>
        {role?<Portrait key={role.modelId??name} person={role}/>:<span className="character-seal" aria-hidden>{name.slice(-1)}</span>}
        <span><strong>{name}</strong><small>{caption}</small></span>
        {local?<ChevronRight size={14}/>:<ArrowUpRight size={15}/>}
      </button>)}
    </div>:<div className="chapter-list book-chapters">
      {chapters.map(({chapter:n,events,scenes})=>{
        const garden=events.length>0,label=chapterLabel(n),act=()=>revisit(chapterRequest(scenes,search));
        return <div className="book-chapter" key={n}>
          <button className={chapter===n?'selected':''} aria-haspopup={garden?undefined:'dialog'}
            onClick={garden?()=>useGarden.getState().chooseChapter(n):act}>
            {garden?<BookOpen size={16}/>:<Clapperboard size={16}/>}
            <span><strong>{label}</strong><small>{garden?events[0].title.split(' · ')[0]:scenes[0].title}</small></span>
            {!garden&&<span className="chapter-selection">{scenes.length} 场<small>{scenes.reduce((n,s)=>n+s.beats.length,0)} 镜</small></span>}
          </button>
          {garden&&!!scenes.length&&<button className="chapter-scenes" aria-haspopup="dialog"
            aria-label={'看'+label+'的演出'} onClick={act}><Clapperboard size={14}/>{scenes.length} 场</button>}
          {!!book&&book.scenes.some(s=>s.chapter===n)&&<button className="chapter-read" aria-haspopup="dialog"
            aria-label={'读'+label+'全文'} onClick={()=>revisit({chapter:n,fullText:true})}>
            <BookOpen size={14}/>全文
          </button>}
        </div>;
      })}
    </div>}
    {book&&!roles.length&&!chapters.length&&<p className="empty">当前可读范围内未找到。试试{people?'人物本名或别名':'回数、人物或场名'}。</p>}
  </>;
}
