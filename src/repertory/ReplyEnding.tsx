import {ArrowRight,CornerUpLeft} from 'lucide-react';
import {playAtSite} from '../journey/visit';
import {revisit} from './navigation';
import {answerShot,type Reply} from './replies';

export function backToDoor({door}:Reply){
  revisit({shot:{sceneId:door.sceneId,beatId:door.after},choices:true,reply:true});
}

export default function ReplyEnding({reply}:{reply:Reply}){
  const {route,choice,resume}=reply;
  return <section className="trial-ending reply-ending" aria-label={choice?'回话落幕':'黛玉的选择'}>
    <small>回话 · 虚构串演，全段另拟</small>
    <strong>{choice?choice.title:route.question}</strong>
    <p>{route.memory}{choice&&<> {choice.result}</>}</p>
    <div className="reply-options">
      {route.choices.map(o=>{
        const entry=answerShot(reply,o.id);
        if(!entry||o===choice)return null;
        return <button key={o.id} onClick={()=>playAtSite(entry)}>
          {choice?'换一句 · ':''}{o.title}<ArrowRight size={15}/>
        </button>;
      })}
    </div>
    <footer>
      <button onClick={()=>backToDoor(reply)}><CornerUpLeft size={14}/>回到那扇门</button>
      <button onClick={()=>playAtSite(resume)}>接看原著<ArrowRight size={15}/></button>
    </footer>
  </section>;
}
