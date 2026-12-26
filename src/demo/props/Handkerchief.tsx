import {useLayoutEffect,useMemo,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import {foldedSilk} from './foldedSilk';

export function Handkerchief({phase,still}:{phase:RefObject<number>;still:boolean}){
  const silk=useMemo(foldedSilk,[]);
  useLayoutEffect(()=>silk.dispose,[silk]);
  useLayoutEffect(()=>silk.at(phase.current,still));
  useFrame(()=>silk.at(phase.current,still));
  return <primitive object={silk.root} dispose={null}/>;
}
