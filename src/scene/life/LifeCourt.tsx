import {lazy,Suspense} from 'react';
import type {Manifest} from '../../data/types';
import {useLife} from '../../journey/life/visit';
import {useEncounter} from '../../journey/life/encounters';
import {RenderGuard} from '../../repertory/RenderGuard';
import {lifeMarks} from '../dailySchedule';
import GardenDaily from '../GardenDaily';
import type {GardenSeason} from '../seasonMaterials';

const Room=lazy(()=>import('./LifeRoom'));
const Yard=lazy(()=>import('./ReturnYard'));

export default function LifeCourt({manifest,season}:{manifest:Manifest;season:GardenSeason}){
  const here=useEncounter(),{visit,response}=useLife();
  const place=manifest.places.find(p=>p.id===visit?.place);
  if(!place||!here||here.place!==place.id)return null;
  const result=here.place==='yihongyuan'?here.result:undefined;
  if(response!=='detail'&&(here.station||result))return <>
    {here.station&&<GardenDaily manifest={manifest} season={season}
      station={here.station} answering={response==='listen'}/>}
    {result&&<group position={place.position}>
      <RenderGuard fallback={null}><Suspense fallback={null}>
        <Yard result={result} night={here.time==='night'}/>
      </Suspense></RenderGuard>
    </group>}
  </>;
  return <group position={place.position} name={'life-'+here.place}>
    <group position={lifeMarks[here.place]}>
      <Suspense fallback={null}><Room here={here}/></Suspense>
    </group>
  </group>;
}
