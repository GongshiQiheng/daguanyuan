import {useLayoutEffect,useMemo} from 'react';
import {creekRock} from './creekRock';

export function CreekRock({garden=false}:{garden?:boolean}){
  const parts=useMemo(()=>creekRock(garden),[garden]);
  useLayoutEffect(()=>parts.dispose,[parts]);
  return <primitive object={parts.root} dispose={null}/>;
}
