import {useState} from 'react';
import {ArrowRight,ChevronLeft,Feather,RotateCcw} from 'lucide-react';
import {useGarden} from '../state/store';
import {chapterLabel} from '../repertory/chapter';
import Afterwalk from './Afterwalk';
import {closeThread} from './entry';
import {noteProgress} from './history';
import {pauseLater,type Progress,type Way} from './save';
import {returnToRoom,alternatives,matches,witnesses,times,startLater,nextLater,progressLater,ruling,turn,turns,turnBack,gone,settlement,type Sequel,type RecordOfLife} from './sequel';
import {tale,detail,response} from './laterProgram';
import {WitnessDoor,WitnessReply} from './Witness';
import {Leaf} from './Notebook';
import {Painting} from './Ending';
import {answerAt,outcome} from './script';

type StoryProps={page:Progress};
function setLater(page:Progress,later:Sequel){
  noteProgress(page,{...page,later});
}
export function enterLater(page:Progress){
  const saved=page.later;
  const same=saved&&matches(saved.origin,page.picks);
  setLater(page,same?{...saved,active:true}:startLater(page.picks as Way,saved?.collection));
}
export function LaterEntry({page}:StoryProps){
  const [ask,confirm]=useState(false);
  const limit=useGarden(s=>s.spoilerLimit);
  if(limit!==null&&limit<52)return null;
  const previous=page.later;
  const same=previous&&matches(previous.origin,page.picks);
  const restricted=same&&limit!==null&&times[previous.step]>limit;
  const start=()=>{
    if(previous&&!same&&previous.step!=='end'){confirm(true);return}
    enterLater(page);
  };
  return <div className="thread-volume">
    <small>晴雯篇 · 第五十二回起</small>
    <h3>那夜她在门里。如今，谁肯替她留一扇门？</h3>
    <button className="thread-ink" onClick={start}><Feather size={16}/>{restricted?'查看限读内的选项':same?'接着看晴雯的故事':'续入《留一扇门》'}<ArrowRight size={17}/></button>
    {ask&&<Leaf title="更换晴雯篇的前情" close={()=>confirm(false)}>
      <p>上次未走完的晴雯篇，接的是「{outcome(previous!.origin)[0]}」。从眼下这条线续演，会替换那段进度。已收录的结局会保留。</p>
      <div className="thread-row"><button onClick={()=>confirm(false)}>先不换</button>
        <button className="thread-ink" onClick={()=>enterLater(page)}>以本次前情重开</button></div>
    </Leaf>}
  </div>;
}
export function BackToPoetry({page}:StoryProps){
  return <button onClick={()=>noteProgress(page,pauseLater(page))}><ChevronLeft size={16}/>保留进度，回到海棠社</button>;
}

export function LaterLimit({page,n}:StoryProps&{n:number}){
  return <div className="thread-limit">
    <p>故事即将进入{chapterLabel(n)}，超出了你的阅读上限。之前的选择仍在。</p>
    <BackToPoetry page={page}/>
    <button onClick={closeThread}>回园</button>
  </div>;
}

function evidence(p:RecordOfLife){
  const {name,record,messenger,help,firsthand}=witnesses(p);
  const lines:string[]=[];
  if(name)lines.push('冬夜 · 麝月在场，宝玉次日认下了烧衣的过错。');
  if(record)lines.push('抄检 · 凤姐留了记录，当夜未查出私弊。');
  if(firsthand)lines.push('灯下 · 袭人肯当面说出自己亲见的倒箱、亲耳听见的回话。');
  if(help)lines.push('滴翠亭 · 宝钗肯报上姓名，小红也愿出面递单。');
  if(messenger)lines.push(p.origin[2]==='message'?'潇湘馆 · 黛玉记得晴雯答应替她捎一句珍重。':'怡红院 · 黛玉记得晴雯肯听她叩门、直答拣帕的事。');
  return lines;
}
function Cause({life}:{life:RecordOfLife}){
  const absent=life.acts[2]==='silence',escort=life.acts[2]==='escort';
  const lines=evidence(life);
  return <div className="thread-ground">
    <small>{absent?'未及开口':escort?'没有求留':'哪些话有人作证'}</small>
    {absent?<p>她被架走时，宝玉没能说出那些旧事。</p>:escort?<p>宝玉只求有人相送。麝月等到有人接应，才肯走。</p>:
      !lines.length?<p>没人记下验箱的结果，宝玉也没有早些认下过错。这时只凭他一面之词，没能让太太回心转意。</p>:
      lines.map(line=><p key={line}>{line}</p>)}
    {!absent&&!escort&&lines.length>0&&<p>{ruling(life)==='choose'?(life.word==='saw'?'袭人出面，旁证也对得上。她终于能亲口决定自己的去处。':'有当夜的查验记录，也有人肯为她作证。她终于能亲口决定自己的去处。'):'申辩未能让她留下。有人肯应这一声，至少替她争来了出园照料。'}</p>}
    <small>以上因果为本篇另演的设定。</small>
  </div>;
}

export function LaterResponse({page}:StoryProps){
  const limit=useGarden(s=>s.spoilerLimit),p=page.later!,step=p.step,part=detail(p);
  if(step==='witness')return <WitnessReply page={page}/>;
  if(turn(step)){
    const lines=evidence(p);
    return <div className="thread-question">
      <div className="thread-ask"><h2>{part.task}</h2></div>
      {step==='winter'&&<p className="thread-reflection">{tale.poetry[p.origin[3]]}</p>}
      {step==='summons'&&<p className="thread-reflection">{lines.length?
        lines.map(l=>l.split(' · ')[0]).join('、')+'的旧事，有人记得。':'那件衣裳是谁烧的？箱子里面有什么？今日只剩宝玉一个人说。'}</p>}
      <div className={'thread-answers'+(alternatives[step].length===2?' dual':'')}>
        {alternatives[step].map(k=>{
          const [label,line]=response(step,k);
          return <button key={k} onClick={()=>setLater(page,progressLater(p,k))}>
            <span><b>{label}</b><small>{k==='silence'?'循原著':'另演'}</small></span>
            <span>{line}</span>
          </button>;
        })}
      </div>
    </div>;
  }
  const next=nextLater(p);
  const index=p.acts.length-1;
  const effect=step==='testimony'?tale.inquiry.words[p.word!].effect:step==='spring'?tale.results[settlement(p)][0]:
    step==='ruling'?(gone(p)?'晴雯离开了怡红院。':ruling(p)==='choose'?'事情有了转机。等她养好病，这回再听她自己的。':'麝月赶上来，陪她一道出园。'):
    step==='visit'?tale.visitEnd[ruling(p)]:
    response(turns[index],p.acts[index])[2];
  const task=step==='ruling'?'去探望晴雯':step==='visit'?next==='agency'?'由晴雯作主':gone(p)?'到芙蓉花前':'去看她后来怎样了':part.task;
  return <div className="thread-reaction">
    {step==='needle'&&p.stitches>0&&<small>亲手引线 · {p.stitches} 处</small>}
    <p>{effect}</p>
    {step==='oath'&&<WitnessDoor page={page}/>}
    {next&&(limit!==null&&limit<times[next]?<LaterLimit page={page} n={times[next]}/>:
      <button className="thread-next" onClick={()=>setLater(page,progressLater(p))}>{step==='oath'?'略过夜谈，去见王夫人':task}<ArrowRight size={18}/></button>)}
  </div>;
}
export function LaterNotes({page,close}:StoryProps&{close:()=>void}){
  const p=page.later!,limit=useGarden(s=>s.spoilerLimit);
  const [back,choose]=useState<number|'witness'>();
  if(back!==undefined)return <>
    <h3>回到「{tale.parts[back==='witness'?'witness':turns[back]].title}」？</h3>
    <p>从这里重做选择。已经见过的结局会保留，园里的痕迹跟随当前这次经历。</p>
    <div className="thread-row">
      <button onClick={()=>choose(undefined)}>不改了</button>
      <button className="thread-ink" onClick={()=>{setLater(page,back==='witness'?returnToRoom(p,true):turnBack(p,turns[back]));close()}}>回到当时</button>
    </div>
  </>;
  return <>
    <small>前卷 · {outcome(p.origin)[0]}</small>
    <p>{answerAt('gate',p.origin[0]).effect}{answerAt('window',p.origin[1]).effect}{answerAt('linen',p.origin[2]).effect}</p>
    {p.acts.map((k,i)=>{
      const stage=turns[i],part=tale.parts[stage],[label,line,after]=response(stage,k);
      const pending=!p.seen&&p.acts.length===i+1;
      return <div key={stage} className="thread-history">
        <small>{part.place} · {part.role}</small><h3>{label}</h3>
        <p>{pending||i===2?line:after}</p>
        <button onClick={()=>choose(i)}><RotateCcw size={14}/>回到这一刻</button>
      </div>;
    })}
    {(p.word||p.looked)&&<div className="thread-history">
      <small>灯下问心 · 怡红院</small>
      {p.looked?.map((id,i)=>p.seen||i<p.looked!.length-1?<p key={id}>{tale.inquiry.traces[id].finding}</p>:null)}
      {p.word&&<><h3>{tale.inquiry.words[p.word].label}</h3>
        <p>{p.step==='testimony'&&!p.seen?tale.inquiry.words[p.word].line:tale.inquiry.words[p.word].effect}</p>
        <button onClick={()=>choose('witness')}><RotateCcw size={14}/>再答晴雯</button></>}
      <p className="thread-aside">{tale.inquiry.note}</p>
    </div>}
    {(p.step==='end'||p.step==='spring'||p.step==='vow'||p.step==='visit'||p.step==='agency'||p.step==='ruling'&&p.seen)&&<Cause life={p}/>}
    {p.collection.length>0&&(limit===null||limit>=78)&&<>
      <h3>已见的去处</h3>
      {p.collection.map(life=>{
        const [title,after]=tale.results[settlement(life)];
        return <details key={title} className="thread-history"><summary>{title} · 接「{outcome(life.origin)[0]}」</summary><p>{after}</p><Cause life={life}/></details>;
      })}
    </>}
    <BackToPoetry page={page}/>
  </>;
}
export function LaterEnding({page,open,paper}:StoryProps&{open:()=>void;paper:boolean}){
  const p=page.later!,result=settlement(p),[title,line]=tale.results[result];
  return <section className="thread-end thread-late-end" aria-label="晴雯的去处">
    <Painting place="yihongyuan" chapter={78}/>
    <article>
      <small>留一扇门 · {result==='elegy'?'沿原著结局':'我的另演'}</small>
      <h2>{title}</h2>
      <p className="thread-postscript">{line}</p>
      <Cause life={p}/>
      <div className="thread-end-actions">
        <Afterwalk page={page} paper={paper}/>
        <button onClick={open}><RotateCcw size={16}/>重选一处</button>
      </div>
      <BackToPoetry page={page}/>
    </article>
  </section>;
}
