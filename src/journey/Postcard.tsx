import {useEffect,useRef,useState} from 'react';
import {Camera,Download,Eye,X} from 'lucide-react';
import {captureGarden,frameName,photoMode} from './photo';

function Preview({frame,close}:{frame:Blob;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [src,display]=useState('');
  const [size,report]=useState('');
  useEffect(()=>{
    const el=dialog.current!,url=URL.createObjectURL(frame);
    display(url);el.showModal();
    return ()=>{el.close();URL.revokeObjectURL(url);};
  },[frame]);
  return <dialog ref={dialog} className="garden-photo" aria-label="留影预览" onCancel={e=>{e.preventDefault();close();}}>
    <figure>{src&&<img alt={frameName()} src={src} onLoad={({currentTarget:t})=>report(t.naturalWidth+' × '+t.naturalHeight)}/>}
      <figcaption><span>{frameName()}<small>{size}</small></span>
        <button onClick={close}>重新取景</button>
        <a download={frameName()+'.png'} href={src}><Download size={17}/>保存画面</a>
      </figcaption>
    </figure>
  </dialog>;
}

export default function Postcard(){
  const [frame,set]=useState<Blob>(),[busy,capture]=useState(false),[failed,warn]=useState(false);
  const live=useRef(true);
  useEffect(()=>{live.current=true;return ()=>{live.current=false;};},[]);
  const take=async()=>{
    if(busy||frame)return;
    capture(true);warn(false);
    try{const img=await captureGarden();if(live.current)set(img);}
    catch{if(live.current)warn(true);}
    finally{if(live.current)capture(false);}
  };
  return <>
    <div className="camera-action">
      {failed&&<span role="alert">画面尚未就绪，请稍后再拍</span>}
      <button disabled={busy} aria-label="拍下园景" onClick={()=>void take()}><Camera size={18}/>{busy?'正在留影':'留影'}</button>
      <button aria-label="退出取景" title="退出取景 (H)" onClick={()=>photoMode(false)}><Eye size={16}/><span>返回</span><X size={14}/></button>
    </div>
    {frame&&<Preview frame={frame} close={()=>set(undefined)}/>}
  </>;
}
