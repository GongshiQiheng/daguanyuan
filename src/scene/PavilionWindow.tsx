import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import type {StageShot} from '../repertory/stagePhase';
import {pavilionWindow} from './pavilionJoinery';

export default function PavilionWindow({score,phase}:StageShot){
  const window=useMemo(pavilionWindow,[]);
  useLayoutEffect(()=>window.dispose,[window]);
  const pose=()=>window.update(score,phase.current);
  useLayoutEffect(pose);
  useFrame(pose);
  return <primitive object={window.root} dispose={null}/>;
}
