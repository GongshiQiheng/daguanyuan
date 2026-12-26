import type {Projection} from './outcomes';
import {names,steps,type Proof,type Run,unlocked} from './journey';

export function pairFor(game:Run,key?:string){
  const available=unlocked(game);
  const proof=key?available.find(q=>q.key===key):available.at(-1);
  if(!proof)return;
  return createPair(proof);
}

export function createPair(proof:Proof,projection?:Projection){
  const d=projection?.sequence??proof.duet;
  const parts=d.beats.map(id=>{
    const beat=steps.find(n=>n.id===id);
    if(!beat)throw new Error('双照缺少镜头 '+id);
    // The first pass deliberately masked the speaker. On the return trip
    // both sides are already known. Give the words to the speaking actor.
    return projection?beat:{...beat,speaker:names(proof.duet.voice)};
  });
  const readers=new Set<()=>void>();
  let state={frame:0,divide:50,ready:false};
  const write=(frame:number,divide:number,ready:boolean)=>{
    if(frame===state.frame&&divide===state.divide&&ready===state.ready)return;
    state={frame,divide,ready};readers.forEach(listener=>listener());
  };
  return {
    proof,parts,projection,duet:d,
    id:projection?[proof.key,...projection.paths,Number(projection.nextDay)].join('/'):proof.key,
    subscribe:(f:()=>void)=>{readers.add(f);return ()=>{readers.delete(f);};},
    snapshot:()=>state,
    cue:(frame:number)=>{
      if(Number.isFinite(frame))write(Math.max(0,Math.min(d.duration,Math.round(frame))),state.divide,state.ready);
    },
    pan:(x:number)=>{
      if(Number.isFinite(x))write(state.frame,Math.max(34,Math.min(66,Math.round(x))),state.ready);
    },
    ready:()=>write(state.frame,state.divide,true),
  };
}
export type Pair=ReturnType<typeof createPair>;
export const caption=(pair:Pair,t:number)=>[...pair.duet.lines].reverse().find(row=>t>=row[0])??pair.duet.lines[0];
