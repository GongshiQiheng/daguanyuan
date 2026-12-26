import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import type {StageShot} from '../repertory/stagePhase';
import {pavilionWindow} from './pavilionJoinery';
import {useGarden} from '../state/store';

export default function PavilionWindow({score,phase}:StageShot){
  const compact=useGarden(s=>s.qualityLevel==='low');
  const window=useMemo(()=>pavilionWindow(compact),[compact]);
  useLayoutEffect(()=>window.dispose,[window]);
  const pose=()=>window.update(score,phase.current);
  useLayoutEffect(pose);
  useFrame(pose);
  return <primitive object={window.root} dispose={null}/>;
}
