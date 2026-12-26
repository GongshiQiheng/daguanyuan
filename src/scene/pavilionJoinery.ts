import {propState,type Performance} from '../repertory/director';
import {pavilionFrame} from './pavilionFrame';

// The shared geometry can also be visited without loading the director.
// During a performance one absolute angle drives sash, stage and both palms.
export function pavilionWindow(compact=false){
  const screen=pavilionFrame(compact);
  function update(score:Performance,t:number){
    screen.sash.rotation.x=-1.30*propState(score,t).window;
  }
  return {...screen,update};
}
