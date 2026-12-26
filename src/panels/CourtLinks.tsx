import {showBook,useVisit} from '../journey/visit';
import {openingVolume,visibleTitle} from '../journey/volumes';
import {useState} from 'react';
import {ArrowLeft,ChevronDown,ChevronRight,Drama,Play} from 'lucide-react';
import {useGarden} from '../state/store';
import {enterCourt,courtGroups,shotKey,siteTitles,useCourt,type SiteShot} from '../repertory/court';
import {revisit} from '../repertory/navigation';
import './court.css';

export function CourtLinks({placeId}:{placeId:string}){
  const limit=useGarden(s=>s.spoilerLimit),fixed=useGarden(s=>s.tourState.status!=='idle');
  const shelf=useVisit(s=>s.ledger);
  const stop=useCourt(s=>s.stop);
  const [expanded,expand]=useState(false);
  if(fixed)return null;
  const groups=courtGroups(placeId,limit);
  const prev=stop?.placeId===placeId&&(limit===null||stop.chapter<=limit)?stop:null;
  if(!prev&&!groups.length)return null;
  const current=(shot:SiteShot)=>prev&&!prev.side&&shotKey(prev)===shotKey(shot);
  const open=(shot:SiteShot)=>enterCourt(shot,prev&&current(shot)?prev.offset:undefined);
  const long=groups.length>3;
  const focus=groups.find(group=>group.some(current))??groups[0];
  const second=groups.find(group=>group[0].chapter!==focus[0].chapter)??groups[1];
  const shown=long&&!expanded?groups.filter(group=>group===focus||group===second):groups;
  const hasLater=shown.some(group=>group[0].chapter>80);
  const volume=groups.length?openingVolume(shelf,limit,placeId):undefined;
  return <div className="court-links">
    {volume&&<button className="volume-place-link" onClick={()=>showBook(volume)}><Drama size={15}/>循迹入戏 · {visibleTitle(volume,limit)}<ChevronRight size={15}/></button>}
    {prev&&<button className="court-back" onClick={()=>revisit({shot:{sceneId:prev.sceneId,beatId:prev.beatId},
      offsetMs:prev.offset,side:prev.side,path:prev.path})}>
      <ArrowLeft size={16}/>回到《{prev.title}》第 {prev.index+1} 镜
    </button>}
    {!!groups.length&&<><div className="court-index">
        <Drama size={16}/>园中看戏
        {long?<button aria-expanded={expanded} onClick={()=>expand(!expanded)}>
          {expanded?'收起':'全部 '+groups.length+' 场'}<ChevronDown size={15}/>
        </button>:<small>可转动视角</small>}
      </div>
      {shown.map((shots,i)=>{
        const first=shots[0],id=first.sceneId;
        const edition=hasLater&&(!i||(first.chapter>80&&shown[i-1][0].chapter<=80))?
          <h4 className="court-edition" key={id+'-edition'}>{first.chapter>80?'程高续回':'前八十回'}</h4>:null;
        if(shots.length===1)return [edition,<button key={id} onClick={()=>open(first)}>
          <small>第 {first.chapter} 回</small>{first.label}{current(first)&&<i>刚才这一镜</i>}<ChevronRight size={15}/>
        </button>];
        return [edition,<details className="court-pick" key={id} open={shots.some(current)||undefined}>
          <summary><small>第 {first.chapter} 回</small>{siteTitles[id]}<small>{shots.length} 镜</small><ChevronRight size={15}/></summary>
          <div>
            <button onClick={()=>enterCourt(first)} aria-label={'连看'+siteTitles[id]}><Play size={13}/>连看</button>
            {shots.map((s,i)=><button key={s.beatId} onClick={()=>open(s)} aria-label={'第 '+s.chapter+' 回 '+s.label}>
              <small>{i+1}</small>{s.label}{current(s)&&' · 刚才'}
            </button>)}
          </div>
        </details>];
      })}
    </>}
  </div>;
}
