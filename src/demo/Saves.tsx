import {ChevronRight,Bookmark} from 'lucide-react';
import {type Run} from './journey';
import {resume,type Slot,type Profile} from './profile';
import {savedStory} from './reading';

const dates=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});

function Description({slot}:{slot:Slot}){
  const {title,kind,position,route}=savedStory(resume(slot));
  return <span className="slot-text">
    <span><b>{title}</b><em>{kind}</em><span>{position}</span></span>
    {!!route.length&&<span className="passage">{route.join(' · ')}</span>}
    <time dateTime={new Date(slot.date).toISOString()}>{dates.format(slot.date)}</time>
  </span>;
}
type Props={profile:Profile;playing:boolean;confirm:number|null;keep:(i:number)=>void;read:(r:Run)=>void};
export function Saves({profile,playing,confirm,keep,read}:Props){
  return <>
    <h2>存档与读档</h2>
    <div className="manual-slots">
      {profile.bookmarks.map((slot,i)=><div className="slot" key={i}>
        <b className="slot-no">{['壹','贰','叁'][i]}</b>
        {slot?<Description slot={slot}/>:<span className="unused">尚未题字</span>}
        {playing&&<button data-confirm={confirm===i} onClick={()=>keep(i)}>
          {confirm===i?'确认覆盖':'保存'}
        </button>}
        {slot&&<button onClick={()=>read(resume(slot))}>读档</button>}
      </div>)}
    </div>
    <h3>最近留存</h3>
    {!profile.archive.length&&<p>走入岔路、回到旧时或结章后，自动留下最近十二次记录。</p>}
    {profile.archive.map((slot,i)=><button className="archived" key={i} onClick={()=>read(resume(slot))}>
      <Bookmark aria-hidden="true"/><Description slot={slot}/><ChevronRight aria-hidden="true"/>
    </button>)}
  </>;
}
