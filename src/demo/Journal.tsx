import {transcript,type Leaf} from './reading';
import {useLayoutEffect,useRef,useState} from 'react';
import {Mail,ArrowRight,BookOpenCheck,ScrollText,Check,Columns2,ChevronRight,Feather,History,RotateCcw} from 'lucide-react';
import {names,rewind,originalPath,story,solve,unlocked,type Run,type Role,type Proof} from './journey';
import './journal.css';

type Pages={game:Run;flip:(next:Leaf)=>void;select:(key:string)=>void;midGesture:boolean;together:(key:string)=>void;proofKey?:string;turn:(r:Run)=>void;studied:string[];solveCase:(k:string)=>void;leaf:Leaf};
function Prove({q,earned,ink}:{q:Proof;earned:boolean;ink:()=>void}){
  const [selected,pick]=useState<number[]>(earned?q.pair:[]);
  const [solved,close]=useState(earned);
  function select(i:number){
    const next=selected.includes(i)?selected.filter(n=>n!==i):selected.length===2?[i]:[...selected,i];
    pick(next);
    if(solve(q,next)){close(true);ink();}
  }
  const red=selected.length===2&&!solved;
  return <div className="proof">
    <div className="task">{q.question}</div>
    <div className="fragments">{q.fragments.map(([chapter,paragraph,line],i)=>
      <button aria-pressed={selected.includes(i)} key={i} disabled={solved} onClick={()=>select(i)}>
        <small>第 {chapter} 回 · 第 {paragraph} 段 {selected.includes(i)&&<Check/>}</small>
        <span lang="zh-Hant">{line}</span>
      </button>)}</div>
    <div aria-live="polite" className={red?'misread':''}>
      {solved?<><b>合证</b>{q.resolved}</>:red?<><b>再辨一辨</b>{q.fragments[selected.find(i=>!q.pair.includes(i))!][3]} 再选两句试试。</>:
       selected.length?<>{q.fragments[selected[0]][3]} 再选一句与它相照。</>:'点选两句原文。这里的发现只留给读者，人物并不知情。'}
    </div>
    {solved&&<button className="rethink" onClick={()=>{pick([]);close(false);}}><RotateCcw/>再对一次</button>}
  </div>;
}

function Sources({game,studied,solveCase,together,proofKey,select}:Pages){
  const available=unlocked(game);
  const current=available.find(q=>q.key===proofKey);
  return <>
    <div className="tabs proof-set">{story.proofs.map(q=>{
      const accessible=available.includes(q);
      return <button key={q.key} disabled={!accessible} aria-pressed={q===current} onClick={()=>select(q.key)}>
        {accessible?q.title:q.place+' · 待解'}{accessible&&studied.includes(q.key)&&<Check/>}
      </button>;
    })}</div>
    {current&&<button className="paired-open" title="一刻两面 V" onClick={()=>together(current.key)}><Columns2/>一刻两面 · {current.duet.title} <ChevronRight/></button>}
    {current?<Prove key={current.key} q={current} earned={studied.includes(current.key)} ink={()=>solveCase(current.key)}/>:
      <p>夜访怡红院之后，第一组原文会在这里展开。先去听听门外的那个人怎么说。</p>}
    <div className="fine">对证沿用书中情节，含原著线索。底本为中文维基文库校勘本，按 CC BY-SA 4.0 使用。</div>
  </>;
}

function Memo({game}:{game:Run}){
  const [filter,pick]=useState<Role|'all'>('all');
  const rows=game.notes.filter(n=>filter==='all'||n.owner===filter).reverse();
  const cast=[...new Set([...game.visits.map(v=>v.node.role),...game.notes.map(n=>n.owner)])];
  return <>
    <div className="tabs">
      <button aria-pressed={filter==='all'} onClick={()=>pick('all')}>所有人</button>
      {cast.map(k=><button key={k} aria-pressed={filter===k} onClick={()=>pick(k)}>{names(k)}</button>)}
    </div>
    <p>{filter==='all'?game.current?story.sections[game.current.section].objective:'此行已合卷。翻看各人的所见所闻，或回到某一刻再走一遍。':story.actors[filter].bio}</p>
    {!rows.length?<p>一页新笺。留心眼前的物件和别人的话，才有事可记。</p>:
    <div className="records">{rows.map((m,i)=><div key={i}><b>{names(m.owner)}</b>
      <small data-kind={m.kind}>{m.kind}</small>
      <span>{m.text}</span><em>{story.sections[m.section].name}</em></div>)}</div>}
  </>;
}
function Choices({game,turn}:Pages){
  const forks=game.visits.filter(v=>v.node.choice&&game.answers[v.node.id]);
  return <>
    <p>选中一处回去。现在这条路会先留进「最近留存」，回去后只保留当时已经知道的事。</p>
    {!!forks.length&&<div className="forks">{forks.map(({node,at})=>{
      const choice=node.choice!.find(c=>c.key===game.answers[node.id])!;
      return <button key={node.id} onClick={()=>turn(rewind(game,at))}>
        <span>{node.question}</span><b>{choice.name}</b><small>{choice.canon?'随书':'另拟'}</small><ChevronRight/>
      </button>;
    })}</div>}
    {game.forkAt!==null&&<button className="rethink" onClick={()=>turn(originalPath(game))}><RotateCcw/>回到第一次偏离原著之前</button>}
    <h3>从一折开头重走</h3>
    <div className="sections">{game.visits.filter((v,i,all)=>!i||v.node.section!==all[i-1].node.section).map(({node,at})=>
      <button key={node.id} disabled={at===game.log.length&&!!game.current} onClick={()=>turn(rewind(game,at))}>
        <small>{story.sections[node.section].number}</small>{story.sections[node.section].name}<ArrowRight/></button>)}</div>
  </>;
}

function Lines({game,midGesture}:Pages){
  const end=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const paper=end.current?.parentElement;
    if(paper)paper.scrollTop=paper.scrollHeight;
  },[]);
  const rows=transcript(game,midGesture);
  return <div className="recital" ref={end}>{rows.map(({id,section,fiction,words},i)=><section key={id}>
    {section!==rows[i-1]?.section&&<h3>{story.sections[section].number} · {story.sections[section].name}</h3>}
    {fiction&&!rows[i-1]?.fiction&&<small>自此另拟</small>}
    {words.map(({who,text},j)=><p key={j}><b>{who}</b><span>{text}</span></p>)}
  </section>)}</div>;
}

export function Journal(props:Pages){
  const {leaf,flip}=props;
  const proofs=unlocked(props.game);
  return <div className="booklet">
    <nav aria-label="翻阅手记">
      <button onClick={()=>flip('notes')} title="人物手记 J" aria-pressed={leaf==='notes'}><Feather/>人物手记</button>
      <button onClick={()=>flip('prove')} title="原著对证 Q" aria-pressed={leaf==='prove'}><BookOpenCheck/>原著对证 <small>{proofs.filter(q=>props.studied.includes(q.key)).length} / {story.proofs.length}</small></button>
      <button onClick={()=>flip('lines')} aria-pressed={leaf==='lines'} title="回读 L"><ScrollText/>回读</button>
      <button onClick={()=>flip('choices')} aria-pressed={leaf==='choices'}><History/>回到当时</button>
    </nav>
    <div className="paper" key={leaf} tabIndex={0}>{leaf==='notes'?<Memo game={props.game}/>:leaf==='lines'?<Lines {...props}/>:leaf==='choices'?<Choices {...props}/>:<Sources {...props}/>}</div>
  </div>;
}

export function Coda({game,turn,read,home,ramble,together,predict,inactive,keep}:{game:Run;keep:()=>void;predict:()=>void;inactive:boolean;together:()=>void;ramble:()=>void;turn:(r:Run)=>void;read:(leaf:Leaf)=>void;home:()=>void}){
  const {answers}=game;
  const visiting=answers.return==='visit',answersOf=story.endings;
  const title=answersOf.titles[answers.answer][answers.hillside];
  return <div inert={inactive} className="front ending">
    <div className="brand">
      <div className="scroll"><i/> 门里没听清 · {visiting?'次日回访':game.forkAt===null?'随书合卷':'另拟合卷'} <i/></div>
      <h1>{title}</h1>
      <div className="echoes">{(['answer','window','hillside'] as const).map((k,i)=>{
        const visit=game.visits.find(v=>v.node.id===k)!;
        return <button key={k} onClick={()=>turn(rewind(game,visit.at))} title="回到这一处选择">
          <b>{['门','窗','坡'][i]}</b><span>{(visiting?answersOf.visits:answersOf.lines)[answers[k]]}</span><RotateCcw/>
        </button>;
      })}</div>
      <div className="final-actions">
        <button className="lit" data-demo-action="compare" onClick={predict} title="推演另一路 X · 含其他路线情节">推演另一路<ChevronRight/></button>
        <button data-demo-action="walk" onClick={ramble}>园中拾景</button>
        <button onClick={together}>一刻两面</button>
        <button onClick={()=>read('choices')}>回到当时</button>
        <button onClick={()=>read('prove')}>原著对证</button>
        <button onClick={()=>read('notes')}>人物手记</button>
        <button onClick={home}>返回题页</button>
      </div>
      <small>试玩至此 · {game.forkAt===null?'此行循原著而来':'此行有另拟情节'} · 点按往事可重选</small>
    </div>
    <button className="keepsake-link" data-demo-action="keepsake" onClick={keep}><Mail/>结章留笺 <small>K</small></button>
  </div>;
}
