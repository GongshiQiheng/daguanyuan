import {useLayoutEffect,useMemo,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Performance} from './stagePlan';
import {makeRecord} from './appealRecordPaper';

export default function AppealRecord({score,phase}:{score:Performance;phase:RefObject<number>}){
  const model=useMemo(makeRecord,[]);
  const record=score.siteRecord;
  useLayoutEffect(()=>model.dispose,[model]);
  useLayoutEffect(()=>{
    if(record)model.update(record,phase.current);
  },[model,record,phase]);
  useFrame(()=>{if(record&&record!=='filed')model.update(record,phase.current)});
  return record?<primitive object={model.paper} dispose={null}/>:null;
}
