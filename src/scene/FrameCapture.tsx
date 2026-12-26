import {addAfterEffect,useFrame,useThree} from '@react-three/fiber';
import {useLayoutEffect,useRef} from 'react';
import {registerCamera} from '../journey/photo';

// Read the frame *after* the garden has actually drawn. Keeping the render
// buffer for every frame just to take a photo makes ordinary visits slower.
export default function FrameCapture(){
  const {gl,invalidate,setEvents,get}=useThree();
  const drawing=useRef(false);
  useFrame(()=>{drawing.current=true;});
  useLayoutEffect(()=>{
    const enabled=get().events.enabled;
    setEvents({enabled:false});
    let cancel:(()=>void)|undefined;
    const remove=registerCamera(()=>new Promise<Blob>((resolve,reject)=>{
      cancel?.();
      drawing.current=false;
      const abort=()=>{
        stop();
        reject(Error('capture interrupted'));
      };
      const off=addAfterEffect(()=>{
        if(!drawing.current)return;
        off();
        try{
          if(gl.getContext().isContextLost()){abort();return;}
          gl.domElement.toBlob(blob=>{stop();if(blob?.size)resolve(blob);else reject(Error('empty frame'));},'image/png');
        }catch{abort();}
      });
      const timeout=window.setTimeout(abort,6000);
      const stop=()=>{clearTimeout(timeout);off();if(cancel===abort)cancel=undefined;};
      cancel=abort;
      invalidate();
    }));
    return ()=>{cancel?.();remove();setEvents({enabled});};
  },[get,gl,setEvents,invalidate]);
  return null;
}
