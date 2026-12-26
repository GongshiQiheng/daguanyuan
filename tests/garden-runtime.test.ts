import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {advance,belongs,emptyProgress,options,type Progress} from '../src/fate/save';
import {alternatives,giveWord,inspectTrace,progressLater,promises,returnToRoom,settlement,startLater,traces,turn,
  type Sequel} from '../src/fate/sequel';
import {threadProgram,type Scripted} from '../src/fate/program';
import {laterProgram} from '../src/fate/laterProgram';

const canon=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const book:Repertory={...canon('repertory'),fiction:canon('repertory-variations')};
type Timing={shots:number;ms:number};
const start={shots:0,ms:0};
function add({shots,ms}:Timing,{run}:Scripted):Timing{
  if(!run.scores.length||run.scores.length!==run.shots.length)throw Error('演出缺镜');
  return {shots:shots+run.scores.length,ms:run.scores.reduce((t,s)=>t+s.beat.durationMs,ms)};
}
function range(paths:Timing[]){
  const ms=paths.map(p=>p.ms),shots=paths.map(p=>p.shots);
  return {paths:paths.length,ms:[Math.min(...ms),Math.max(...ms)],shots:[Math.min(...shots),Math.max(...shots)]};
}

// Verify the published running time directly from each playable score. Exclude
// loading, player pauses and optional revisits. Count each inspection once.
it('measures the two volumes in sequence without pairing incompatible paths',()=>{
  const first:Timing[]=[],second:Timing[]=[],both:Timing[]=[];
  const results={elegy:0,refused:0,shelter:0,remain:0,free:0};
  function later(p:Sequel,front:Timing,elapsed:Timing){
    if(p.step==='end'){
      results[settlement(p)]++;
      second.push(elapsed);
      both.push({ms:front.ms+elapsed.ms,shots:front.shots+elapsed.shots});
      return;
    }
    const time=add(elapsed,laterProgram(book,p,null)),seen={...p,seen:true};
    if(p.step==='oath')later(returnToRoom(seen),front,time);
    if(p.step==='witness'){
      const next=traces[p.looked!.length];
      if(next)later(inspectTrace(seen,next),front,time);
      else for(const word of promises)later(giveWord(seen,word),front,time);
      return;
    }
    for(const act of turn(p.step)?alternatives[p.step]:[undefined])later(progressLater(seen,act),front,time);
  }
  function main(p:Progress,elapsed:Timing){
    if(p.step==='ending'){
      first.push(elapsed);
      later(startLater(p.endings[0]),elapsed,start);
      return;
    }
    const time=add(elapsed,threadProgram(book,p,null));
    for(const act of belongs(p.step)?options[p.step]:[undefined])main(advance({...p,seen:true},act),time);
  }
  main(emptyProgress(),start);
  expect(range(first)).toEqual({paths:81,ms:[202200,233100],shots:[30,35]});
  expect(range(second)).toEqual({paths:4590,ms:[137568,266949],shots:[19,37]});
  expect(range(both)).toEqual({paths:4590,ms:[339768,492949],shots:[49,71]});
  expect(results).toEqual({elegy:1296,refused:108,shelter:1782,remain:702,free:702});
});
