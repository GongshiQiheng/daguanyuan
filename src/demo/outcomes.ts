import {createPair} from './counterpoint';
import {type Comparison,type Duet,type Run,move,rewind,steps,story} from './journey';

export type Projection={
  section:Comparison;
  paths:[string,string];
  other:string;
  nextDay:boolean;
  sequence:Pick<Duet,'title'|'beats'|'names'|'duration'|'lines'>;
};

/** A rehearsal after the ending. V shows two viewpoints in a single event.
 * X instead shows two mutually exclusive responses to one choice. Neither
 * an alternate response nor a fictional morning is written to this run. */
export function projectionFor(game:Run,key:string,option?:string,nextDay=false){
  if(game.current)return;
  const section=story.comparisons.find(c=>c.key===key);
  const proof=story.proofs.find(p=>p.key===key);
  if(!section||!proof)return;
  const visit=game.visits.find(v=>v.node.id===section.decision);
  const choices=visit?.node.choice;
  const left=choices?.find(c=>c.key===game.answers[section.decision]);
  if(!choices||!left)return;
  const variants=choices.filter(c=>c!==left);
  // Show the book's answer beside an alternative when possible.
  const right=option===undefined?variants.find(c=>c.canon)??variants.at(-1):variants.find(c=>c.key===option);
  const other=variants.find(c=>c!==right);
  if(!right||!other)return;
  const paths:[string,string]=[left.key,right.key];
  const a=section.options[left.key][Number(nextDay)],b=section.options[right.key][Number(nextDay)];
  const reveal=story.endings[nextDay?'visits':'lines'];
  const moment=(id:string)=>steps.find(n=>n.id===id)!.line;
  const opening=(id:string)=>{
    const [first,second]=moment(id).split(/(?<=[。！？])/);
    return first.length<7&&second?first+second:first;
  };
  const now=(id:string,k:string)=>nextDay?reveal[k]:opening(id);
  const names:[string,string]=['本局 · '+left.name,'倘若 · '+right.name];
  const sequence:Projection['sequence']={
    title:proof.place+' · '+(nextDay?'次日另拟':'一念之差'),names,
    beats:[a,b],duration:210,lines:[[0,now(a,left.key),now(b,right.key)]],
  };
  if(!nextDay)sequence.lines.push([99,reveal[left.key],reveal[right.key]]);
  return createPair(proof,{section,paths,other:other.key,nextDay,sequence});
}

/** An explicit choice is the only way out of rehearsal into another story.
 * Replay recorded actions up to the fork and let the normal story engine
 * undo later observations and find the next beat. */
export function takeAlternative(game:Run,projection:Projection){
  if(game.current)return game;
  const {section,paths:[left,right]}=projection;
  const visit=game.visits.find(v=>v.node.id===section.decision);
  if(!visit||game.answers[section.decision]!==left||left===right||!visit.node.choice?.some(v=>v.key===right))return game;
  return move(rewind(game,visit.at),right);
}
