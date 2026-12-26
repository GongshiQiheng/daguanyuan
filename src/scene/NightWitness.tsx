import {useLayoutEffect,useMemo} from 'react';
import {useGarden} from '../state/store';
import {nightWitness} from './nightWitnessModel';

export default function NightWitness(){
  const low=useGarden(s=>s.qualityLevel==='low');
  const model=useMemo(()=>nightWitness(low),[low]);
  useLayoutEffect(()=>model.dispose,[model]);
  return <primitive object={model.root} dispose={null}/>;
}
