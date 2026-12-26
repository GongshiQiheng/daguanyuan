import {useEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {useCourt} from '../repertory/court';
import {useReplay} from '../repertory/navigation';
import {useGarden} from '../state/store';

// Outdoors on a free visit, the breeze occasionally needs another frame.
// During a performance the actors already request every frame. A paused
// player can then hold the pose indefinitely, until a seek or an orbit.
export function useSceneryMotion(period:number,visible?:{current:boolean}){
  const invalidate=useThree(s=>s.invalidate);
  const stopped=useThree(s=>s.frameloop==='never');
  const motion=useGarden(s=>s.motion);
  const covered=useReplay(s=>!!s.request);
  const performing=useCourt(s=>!!s.session);
  const free=motion&&!covered&&!performing&&!stopped;
  useEffect(()=>{
    if(!free)return;
    const timer=setInterval(()=>{if(!document.hidden&&visible?.current!==false)invalidate()},period);
    return ()=>clearInterval(timer);
  },[period,free,invalidate,visible]);
  return free;
}
