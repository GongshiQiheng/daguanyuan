import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {Hem} from '../repertory/GardenPoetry';
import type {Performance} from '../repertory/stagePlan';
import {flowerFold} from '../repertory/poetryActions';
import {useGarden} from '../state/store';
import {flowerSlope} from './flowerSlopeModel';

type Props={phase:{readonly current:number};beat:string;carrying?:Performance};
export function FlowerSlope({phase,beat,carrying}:Props){
  const compact=useGarden(s=>s.qualityLevel==='low');
  const motion=useGarden(s=>s.motion);
  const slope=useMemo(()=>flowerSlope(compact),[compact]);
  const hem=useRef<Group>(null);
  useLayoutEffect(()=>slope.dispose,[slope]);
  // Read the same absolute clock while playing, paused, seeking or changing
  // cameras. No ticker, invalidation or React state updates of our own.
  const pose=()=>slope.pose(beat,phase.current,motion,hem.current,carrying?flowerFold(carrying,phase.current):undefined);
  useLayoutEffect(pose,[beat,phase,slope,motion,carrying]);
  useFrame(pose);
  return <>
    <primitive object={slope.root} dispose={null}/>
    {(carrying||beat==='fall')&&<group ref={hem} name="flower-slope-hem"><Hem/></group>}
  </>;
}
export default FlowerSlope;
