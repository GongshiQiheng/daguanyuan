import {ArrowLeft, ChevronRight, Play} from 'lucide-react';
import type {RepertoryScene, RepertoryMotif, MotifRun} from './data';
import {sourceNumber} from './reading';

const outlines:Record<string,string>={
  jade:'M21 13Q17 6 24 5T27 13M24 12C11 12 9 34 23 35C40 35 38 12 24 12ZM18 21Q26 10 30 24T18 21ZM20 34L18 42M24 34V44M27 34L31 42',
  book:'M6 13Q16 10 24 15Q32 9 42 12V36Q34 33 24 39Q17 34 6 37ZM24 15V39M9 10Q17 7 24 12Q33 6 40 9M12 17V30M17 18V25M31 17V29M35 16V23',
  petals:'M9 10Q26 9 18 21Q8 23 9 10ZM37 16Q39 29 27 29Q22 19 37 16ZM9 29Q27 26 26 39Q13 42 9 29ZM29 10Q35 7 34 3M33 36L40 34',
  kerchief:'M8 12Q20 13 33 6L42 33Q28 34 17 42ZM12 16Q22 16 31 11L37 30Q27 31 19 36ZM28 28Q27 25 22 22Q24 19 28 22Q29 16 33 20Q34 26 28 28Z',
  fan:'M24 39L4 16Q24 -3 44 16ZM10 13L24 39L38 13M17 10L24 39L31 10M24 9V39M21 44L26 35M27 44L22 35M13 26Q24 18 35 26',
  sash:'M5 13Q8 22 22 22T42 11L40 22Q26 38 7 23ZM16 26Q26 24 25 13L19 7L14 13L18 15M30 30L39 38L30 43L23 31',
  begonias:'M6 30H23L19 40H10ZM26 30H42L39 40H29ZM14 29Q13 21 18 17M32 30Q33 21 30 17M15 25Q5 24 6 18Q15 18 15 25ZM33 24Q43 23 40 16Q33 17 33 24ZM17 17C5 16 13 8 15 11C14 3 24 4 21 11C28 8 25 18 17 17ZM32 18C22 19 25 8 30 11C28 4 38 5 35 11C42 10 40 18 32 18Z',
  poems:'M12 7H36V34L29 41H12ZM36 34H29V41M24 12V29M19 12V22M29 12V20M15 34H20V38H15ZM8 13H6V45H27',
  gauze:'M7 6H40V42H7ZM7 16H40M7 32H40M15 6V42M32 6V42M15 25L24 16L32 25L24 32ZM8 7Q10 32 23 37T40 38M16 7Q20 33 40 32',
  cloak:'M18 7L5 15L9 28L15 25L12 41Q24 45 36 41L33 25L39 28L43 15L30 7ZM18 7L28 21L34 40M30 7L24 15M6 20L11 18M42 20L37 18M17 31Q24 18 24 34Q18 38 17 31ZM20 31L21 32',
  lot:'M8 39L29 6L37 11L16 44ZM29 16Q19 15 26 21Q24 28 32 20Q35 15 29 16ZM13 37L20 26M22 35Q41 23 39 39M35 36L41 41',
  'qiao-name':'M6 12H19M12 12V33M5 35L19 31M23 9H43M30 9L26 23H42L39 40H32',
  swords:'M11 6L37 32L32 37L7 11L6 5ZM28 40L40 28M33 35L41 43M37 6L23 18M30 21L41 10L42 5ZM19 22L11 31L16 36L24 27M8 28L20 40M14 35L6 43',
};
export function MotifMark({item}:{item:RepertoryMotif}){
  return <svg aria-hidden="true" viewBox="0 0 48 48" width={41} height={41} fill="none" stroke={item.kind==='object'?'#276359':'#a45136'} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.55}>
    <path d={outlines[item.id]}/>
  </svg>;
}

type Props={scenes:RepertoryScene[];motifs:RepertoryMotif[];current?:string;pick:(id?:string)=>void;follow:(r:MotifRun)=>void};
export function MotifShelf({scenes,motifs,current,pick,follow}:Props){
  const item=motifs.find(m=>m.id===current);
  if(!item)return <div className="shelf-scroll objects">
    <h2>循物追看</h2>
    <p>选择物件或意象，沿原文逐镜追看。</p>
    <div className="object-list">
      {motifs.map(m=><button key={m.id} onClick={()=>pick(m.id)}>
        <MotifMark item={m}/>
        <span>{m.title}<small>{m.kind==='object'?'同一物件':'相似意象'} · {m.nodes.length} 处</small></span>
        <ChevronRight size={14}/>
      </button>)}
    </div>
  </div>;
  return <div className="shelf-scroll objects">
    <button className="object-back" onClick={()=>pick()}><ArrowLeft size={16}/>物件与意象</button>
    <div className="object-name"><MotifMark item={item}/><h2>{item.title}</h2>
      <button onClick={()=>follow({motif:item,position:0})}><Play size={14}/>从头看</button></div>
    <p>{item.kind==='object'?'从原文看这件物品如何辗转。':'对读不同场次里的相似意象。原文未必指同一件实物。'}</p>
    <ol className="object-path">{item.nodes.map((n,i)=>{
      const scene=scenes.find(s=>s.id===n.sceneId);
      if(!scene)return null;
      return <li key={n.sceneId+n.beatId}>
        <button onClick={()=>follow({motif:item,position:i})}>
          <small>{String(i+1).padStart(2,'0')}</small>
          <span><strong>{scene.title}</strong>
            <small>{scene.chapter>80?'程高续回 · ':''}第 {scene.chapter} 回 · 第 {sourceNumber(n.paragraphId)} 段</small>
            <span>{n.note}</span></span><ChevronRight size={15}/>
        </button>
      </li>;
    })}</ol>
  </div>;
}
