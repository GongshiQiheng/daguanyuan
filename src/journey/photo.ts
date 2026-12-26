import {useGarden} from '../state/store';
import {useVisit} from './visit';
import {useRamble} from './ramble';

type Capture=()=>Promise<Blob>;
let provider:Capture|undefined;
export function registerCamera(capture:Capture){
  provider=capture;
  return ()=>{if(provider===capture)provider=undefined;};
}
export function captureGarden(){
  return provider?.()??Promise.reject(Error('camera unavailable'));
}
export function photoMode(clean:boolean){
  if(clean){
    const s=useGarden.getState();
    const {trip,ready}=useRamble.getState();
    if(!s.loaded||s.tourState.status!=='idle'||(trip&&ready!==trip))return;
    useGarden.setState({settingsOpen:false,sourcesOpen:false,indexOpen:false});
    document.body.style.cursor='';
  }
  useVisit.setState({clean});
}
export function frameName(){
  const s=useGarden.getState();
  const place=s.data?.places.find(p=>p.id===s.selectedPlaceId)?.name??
    s.data?.manifest.architecturalScenes?.find(p=>p.id===s.architecturalFocusId)?.name;
  return ['大观园',place,{spring:'春',summer:'夏',autumn:'秋',winter:'冬'}[s.season]+(s.timeOfDay==='day'?'日':'夜')].filter(Boolean).join(' · ');
}
