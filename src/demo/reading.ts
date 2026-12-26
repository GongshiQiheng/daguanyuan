import {useLayoutEffect,useRef} from 'react';
import {type Beat,type Run,names,story,unlocked} from './journey';
import {gestures} from './gesture';

export type Leaf='lines'|'notes'|'prove'|'choices';

// Return null to close the open tab and undefined to ignore a non-journal key.
export function journalKey(key:string,leaf?:Leaf){
  const next=key==='j'?'notes':key==='q'?'prove':key==='l'?'lines':undefined;
  return next&&next===leaf?null:next;
}

// Lock the initially highlighted question until the reader explicitly moves.
// Earning a seal must not switch to the next question while reading its answer.
export function startingProof(game:Run,studied:readonly string[]){
  const available=unlocked(game);
  return (available.slice().reverse().find(q=>!studied.includes(q.key))??available.at(-1))?.key;
}

// A title alone conflates the three window decisions. Show only decisions
// already made in this slot. A partially completed save must never spoil a fork.
export function savedStory(run:Run) {
  const {answers,current}=run;
  const route=run.visits.flatMap(({node})=>{
    if(node.id==='return'||!node.choice)return [];
    const chosen=node.choice.find(c=>c.key===answers[node.id]);
    return chosen?[chosen.name]:[];
  });
  const title=current?story.sections[current.section].name+' · '+names(current.role):
    story.endings.titles[answers.answer][answers.hillside];
  const kind=answers.return==='visit'?'次日再访':run.forkAt===null?'随书':'另拟';
  return {title,kind,route,position:current?'第 '+run.visits.length+' 幕':'已结章'};
}

// Only unambiguous narration can turn a page. Even a completed inspection
// remains under the reader's control, including its concluding sentence.
export function readingTime(node?:Beat|null){
  if(!node||node.act||node.inspect||node.choice||node.deduce)return null;
  return Math.min(9600,Math.max(3400,900+node.line.length*165));
}

/** The reading clock starts once the set is visible. Allow enough time for
 * both the sentence and the actors. Returning to the game starts afresh. */
export function useReadingClock(ticket:string,delay:number|null,finished:boolean,advance:()=>void){
  const latest=useRef(advance);
  const start=useRef(0);
  useLayoutEffect(()=>{latest.current=advance;});
  useLayoutEffect(()=>{start.current=performance.now();},[ticket,delay]);
  useLayoutEffect(()=>{
    if(delay===null)return;
    let timer=0;
    const active=()=>document.visibilityState==='visible'&&document.hasFocus();
    function reset(){
      window.clearTimeout(timer);
      start.current=performance.now();
      schedule();
    }
    function schedule(){
      if(!finished||!active()||delay===null)return;
      const remain=Math.max(350,delay-(performance.now()-start.current));
      timer=window.setTimeout(()=>{if(active())latest.current();},remain);
    }
    schedule();
    window.addEventListener('blur',reset);
    window.addEventListener('focus',reset);
    document.addEventListener('visibilitychange',reset);
    return ()=>{
      window.clearTimeout(timer);
      window.removeEventListener('blur',reset);
      window.removeEventListener('focus',reset);
      document.removeEventListener('visibilitychange',reset);
    };
  },[ticket,delay,finished]);
}

// Derive the transcript solely from this run, never from global unlocks.
// During a gesture the line after the action is still concealed.
export function transcript(run:Run,midGesture=false){
  return run.visits.map(({node,at},index)=>{
    const words=[{who:node.speaker??names(node.role)+' · 所见',
      text:node.act&&midGesture&&node===run.current?gestures[node.act].thought:node.line}];
    for(const [,key] of run.log.slice(at,run.visits[index+1]?.at)){
      const pin=node.inspect?.find(x=>x.key===key);
      const choice=node.choice?.find(x=>x.key===key);
      const answer=node.deduce?.find(x=>x.key===key);
      if(pin)words.push({who:pin.name,text:pin.detail});
      if(choice)words.push({who:choice.canon?'随书':'另拟',text:choice.name});
      if(answer)words.push({who:answer.name,text:answer.detail});
    }
    return {id:node.id,section:node.section,fiction:!!node.fiction||run.forkAt!==null&&at>run.forkAt,words};
  });
}
