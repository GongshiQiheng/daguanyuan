import tale from '../../../data/canon/garden-thread-later.json';
import type {Result} from '../../fate/sequel';
import './returnChoice.css';

export default function ReturnChoice({choices,value,change}:{
  choices:Result[];value:Result;change:(next:Result)=>void;
}){
  const item=(result:Result)=><option key={result} value={result}>{tale.results[result][0]}</option>;
  return <select className="life-return" value={value} title="对看已见的去处，不改进度" aria-label="对看已见的去处，不改进度"
    onChange={e=>{
      const picked=choices.find(key=>key===e.currentTarget.value);
      if(picked)change(picked);
    }}>
    <optgroup label="本次故事">{item(choices[0])}</optgroup>
    <optgroup label="对看 · 不改进度">{choices.slice(1).map(item)}</optgroup>
  </select>;
}
