import {useLayoutEffect,useMemo} from 'react';
import {useGarden} from '../state/store';
import {visitRoom} from './visitRoomModel';

export default function VisitRoom(){
  const low=useGarden(s=>s.qualityLevel==='low');
  const room=useMemo(()=>visitRoom(low),[low]);
  useLayoutEffect(()=>room.dispose,[room]);
  return <primitive object={room.mesh} dispose={null}/>;
}
