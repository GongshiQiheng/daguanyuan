import {create} from 'zustand';
import type {AgentId} from '../simulation/types';
import type {CharacterDetail} from './characterPresentation';

type Notice = {id:AgentId;detail:CharacterDetail;retry:()=>void;text:string};
type Notices = Partial<Record<AgentId, Notice>>;

// A failed rig may be completely outside the camera frustum. Offer recovery
// in the DOM control strip. Never persist renderer callbacks to the journal.
export const useCharacterRecovery=create<Notices>(()=>({}));

export function reportCharacterFailure(id:AgentId,detail:CharacterDetail,retry:()=>void){
  const notice={id,detail,retry,text:detail==='high'?'精细造型未载入 · 重试':'人物暂未载入 · 重试'};
  useCharacterRecovery.setState({[id]:notice});
  return ()=>{
    // A replacement renderer may have reported a newer error already.
    if(useCharacterRecovery.getState()[id]===notice)useCharacterRecovery.setState({[id]:undefined});
  };
}

export function pendingCharacter(notices:Notices,focused:AgentId|null){
  return (focused&&notices[focused])||Object.values(notices).find(issue=>issue?.detail==='low');
}
