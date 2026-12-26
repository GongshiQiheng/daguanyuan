import {useLayoutEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import type {Result} from '../../fate/sequel';
import {useGarden} from '../../state/store';
import {returnYard,yardPlacement} from './returnYardModel';

export default function ReturnYard({result,night}:{result:Result;night:boolean}){
  const low=useGarden(s=>s.qualityLevel==='low');
  const {x,y,z,yaw,scale}=useThree(s=>yardPlacement(s.size.width,s.size.height));
  const model=useMemo(()=>returnYard(result,night,low),[result,night,low]);
  useLayoutEffect(()=>model.dispose,[model]);
  return <primitive object={model.root} dispose={null} position={[x,y,z]} rotation-y={yaw} scale={scale}/>;
}
