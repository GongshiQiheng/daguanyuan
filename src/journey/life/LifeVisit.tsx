import {useCourt} from '../../repertory/court';
import {useGarden} from '../../state/store';
import {useEncounter} from './encounters';
import {beginLife} from './visit';
import './life.css';

export default function LifeVisit(){
  const here=useEncounter();
  const free=useGarden(s=>s.tourState.status==='idle'&&!s.daily);
  const ready=useCourt(s=>s.canvas.status==='ready'&&!s.session);
  if(!free||!here||!ready)return null;
  return <button type="button" className="life-visit" onClick={()=>beginLife(here.place)}>
    <span><small>{here.mode}</small><strong>{here.title}</strong></span>
    <span>去看看 <span aria-hidden="true">›</span></span>
  </button>;
}
