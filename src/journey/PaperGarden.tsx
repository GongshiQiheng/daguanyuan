import {useLayoutEffect,useState} from 'react';
import {Images,Map as MapIcon,BookOpen} from 'lucide-react';
import {slowArrival} from '../loading/arrival';
import {startThread,threadAvailable,useThreadBusy} from '../fate/entry';
import {useGarden} from '../state/store';
import {useArt,visibleArt} from '../panels/ReferenceExperience';
import {courtGraphics} from '../repertory/court';
import {revisit} from '../repertory/navigation';
import {showBook} from './visit';
import './paper.css';

// Provide a complete way into the garden when WebGL2 is unavailable.
// Reuse the reviewed illustration and the ordinary spoiler-aware controls.
export default function PaperGarden(){
  const busy=useThreadBusy();
 const {images}=useArt();
 const id=useGarden(s=>s.selectedPlaceId),limit=useGarden(s=>s.spoilerLimit);
 const place=useGarden(s=>s.data?.places.find(p=>p.id===id));
 const [missing,hide]=useState('');
 const [fine,sharpen]=useState('');
 const visible=images.filter(a=>visibleArt(a,limit));
 const image=visible.find(a=>a.placeId===id)??visible.find(a=>a.placeId===null);
 useLayoutEffect(()=>{courtGraphics('unavailable')},[]);
 return <section className="paper-garden" aria-label="纸上游园">
   {image&&missing!==image.id&&<>
     <img key={image.id} src={import.meta.env.BASE_URL+image.thumbnail} alt={image.title}
       onLoad={()=>{if(!slowArrival())sharpen(image.id)}} onError={()=>hide(image.id)}/>
     {fine===image.id&&<img alt="" fetchPriority="low" src={import.meta.env.BASE_URL+image.url} onError={()=>sharpen('')}/>}
   </>}
   <div className="paper-opening">
     <small>{image&&missing!==image.id?'孙温绘 · '+image.title.replace('·孙温',''):'循迹大观园'}</small>
     <h1>{place?.name??'纸上游园'}</h1>
     <p className="no-webgl" role="status">当前设备无法显示三维园景，可循图探访各院，或沿回目读原著。</p>
     <nav aria-label="纸上游园入口">
       {threadAvailable(limit)&&<button data-thread-entry disabled={busy} onClick={startThread}>{busy?'推演完成后可入戏':'亲历一声叩门'}</button>}
       <button onClick={()=>showBook(undefined,'map')}><MapIcon size={17}/>按图寻景</button>
       <button onClick={()=>revisit(place?{placeId:place.id}:{fullText:true,chapter:1})}><BookOpen size={17}/>{place?'读此处故事':'翻开原著'}</button>
       {image&&<button onClick={()=>useGarden.setState({galleryOpen:true,activeImageId:image.id})}><Images size={17}/>看画卷</button>}
     </nav>
     <a href="./reading.html">打开轻量阅读</a>
   </div>
 </section>;
}
