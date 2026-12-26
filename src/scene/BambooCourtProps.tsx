import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import type {StageShot} from '../repertory/stagePhase';
import {RainProps} from '../repertory/RainProps';
import {bambooCourtProps} from './bambooCourtJoinery';

export default function BambooCourtProps({score,phase}:StageShot){
  // The six alternate replies are staged at the same window.
  const id=score.id.startsWith('original80.048.rhyme/if-')?'original80.048.rhyme/window':score.id;
  const parts=useMemo(()=>bambooCourtProps({id}),[id]);
  useLayoutEffect(()=>parts?.dispose,[parts]);
  const pose=()=>parts?.update(phase.current);
  useLayoutEffect(pose);
  useFrame(pose);
  if(id==='cheng120.087.revisit/moment')return <RainProps score={score} phase={phase}/>;
  return parts?<primitive object={parts.root} dispose={null}/>:null;
}
