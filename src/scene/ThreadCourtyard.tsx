import {useLayoutEffect,useMemo} from 'react';
import {useGarden} from '../state/store';
import {threadCourtyard} from './threadCourtyardModel';

export default function ThreadCourtyard(){
  const low=useGarden(s=>s.qualityLevel==='low');
  const scene=useMemo(()=>threadCourtyard(low),[low]);
  useLayoutEffect(()=>scene.dispose,[scene]);
  return <primitive object={scene.root} dispose={null}/>;
}
