import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {advance,emptyProgress,returnTo,validateMainProgress,type Progress,type Way} from '../src/fate/save';
import {startLater,turnBack,progressLater,type Sequel} from '../src/fate/sequel';
import {guidedAction,paperTurn} from '../src/fate/guided';
import {threadProgram} from '../src/fate/program';
import {laterProgram} from '../src/fate/laterProgram';
import {stageCues} from '../src/repertory/sound';
import {teaAt,teaCues} from '../src/repertory/visitTea';
import type {Repertory} from '../src/repertory/data';
import {nextInCourt,type CourtProgram} from '../src/repertory/courtProgram';

const read=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const book:Repertory={...read('repertory'),fiction:read('repertory-variations')};
const origin:Way=['open','hail','message','draft'];
const main=(step:'ink'|'hillside'):Progress=>({...emptyProgress(),picks:origin.slice(0,step==='ink'?3:2),step});
const sequel=(step:'visit'|'needle'):Progress=>({
  ...emptyProgress(),step:'ending',seen:true,picks:origin,endings:[origin],
  later:{...startLater(origin),step,acts:step==='visit'?['admit','record','plead']:['admit']},
});
const load=(p:Progress)=>validateMainProgress(JSON.parse(JSON.stringify(p)));
const play=(p:Progress)=>p.later?laterProgram(book,p.later,null).run:threadProgram(book,p,null).run;

function inspect(run:CourtProgram){
  const total=run.scores.reduce((sum,s)=>sum+s.beat.durationMs,0);
  expect(total).toBeGreaterThan(0);
  return total;
}
describe('hand cues follow the physical tools and survive a refresh',()=>{
  it('waits at the door in either mode and switches from Daiyu to Qingwen only after a knock',()=>{
    const page=emptyProgress(),run=play(page);
    const turn=paperTurn(page,run);
    expect(turn.scores).toEqual([]);
    expect(turn.line).toContain('林黛玉');
    expect(turn.cue?.label).toBe('叩响门环');
    expect(turn.cue?.advance()).toBe(page);
    expect(load(page).seen).toBe(false);
    expect(advance(page,'open')).toBe(page);
    const heard=load({...page,seen:true});
    expect(paperTurn(heard,run)).toEqual({scores:run.scores});
    expect(advance(heard,'open').step).toBe('threshold');
  });
  it('warms the verified return after an alternate and never a different place or choice',()=>{
    const p=sequel('visit');
    p.later!.step='oath';
    p.later!.acts=['admit','record'];
    const run=play(load(p)),i=run.shots.length-2;
    expect(run.shots[i].fiction?.optionId).toBe('search-pledge');
    expect(nextInCourt(run,i)?.beatId).toBe('search');
    expect(nextInCourt(run,i+1)).toBeUndefined();
    const next=run.shots[i+1];
    for(const change of [{placeId:'other'},{beatId:'spare'},{sceneId:'other'},{fiction:{after:'spare',optionId:'different'}}]){
      run.shots[i+1]={...next,...change};
      expect(nextInCourt(run,i)).toBeUndefined();
    }
  });
  it.each([['ink',4],['needle',4],['visit',2]] as const)('%s saves each completed motion, without any wall-clock offsets',(step,count)=>{
    let p=load(step==='ink'?main(step):sequel(step));
    let prev=-1;
    for(let i=0;i<count;i++){
      const run=play(p);
      const {prompt,resume}=guidedAction(p,run);
      const {at,until,point,advance:next}=prompt!;
      expect(at).toBeGreaterThan(prev);
      expect(until).toBeGreaterThanOrEqual(at);
      expect(until).toBeLessThan(inspect(run));
      expect(resume).toBe(i?at:undefined);
      const before=JSON.stringify(p);
      if(step==='visit'){
        const id=i?'sip':'pour',key=i?'bowl':'spout';
        const {start,end}=teaCues[id];
        for(const q of [start,(start+end)/2,end])expect(point(q)).toEqual(teaAt(id,q)[key]);
        const length=run.scores[i+1].beat.durationMs;
        expect(until-at).toBeCloseTo((end-start)*length,6);
      }else expect(point(.5).every(Number.isFinite)).toBe(true);
      const paper=paperTurn(p,run);
      expect(paper.cue?.label).toBe(prompt!.label);
      expect(paper.line).not.toContain('光圈');
      expect(paper.scores).toHaveLength(step==='visit'?i+1:0);
      const dest=load(next());
      expect(load(paper.cue!.advance())).toEqual(dest);
      expect(JSON.stringify(p)).toBe(before);
      if(step==='ink')expect(dest.ink).toBe(i+1);
      else if(step==='needle')expect(dest.later!.stitches).toBe(i+1);
      else expect(dest.later!.tea).toBe(i+1);
      p=dest;prev=until;
    }
    const run=play(p),done=guidedAction(p,run);
    expect(done.prompt).toBeUndefined();
    expect(paperTurn(p,run)).toEqual({scores:run.scores});
    expect(done.resume).toBeGreaterThanOrEqual(prev);
    expect(done.resume).toBeLessThan(inspect(run));
    if(step==='ink'){
      expect(load(advance({...p,seen:true})).ink).toBeUndefined();
      expect(load(returnTo(p,'linen')).ink).toBeUndefined();
    }else if(step==='needle'){
      expect(turnBack(p.later!,'winter').stitches).toBe(0);
    }else{
      expect(progressLater({...p.later!,seen:true}).tea).toBeUndefined();
      expect(turnBack(p.later!,'summons').tea).toBeUndefined();
    }
  });
  it('waits for the flowers to land before changing perspective',()=>{
    const p=load(main('hillside')),run=play(p),cue=guidedAction(p,run).prompt!;
    expect(run.scores[0].beat.id).toBe('fall');
    expect(run.scores[1].beat.id).toBe('return');
    expect(cue.at).toBeGreaterThan(run.scores[0].beat.durationMs);
    expect(cue.advance()).toBe(p);
    expect(stageCues(run.scores[0]).some(c=>c.sound==='soil')).toBe(true);
  });
  it('rejects hidden progress outside the visit, forged tea counts and leaked cues',()=>{
    const p=sequel('visit');
    for(const tea of [0,3,-1,null,'2',1.1])expect(()=>load({...p,later:{...p.later!,tea} as Sequel})).toThrow();
    expect(()=>load({...p,later:{...p.later!,step:'ruling',tea:1}})).toThrow();
    const ahead=load({...p,later:{...p.later!,step:'spring',acts:[...p.later!.acts,'free']}});
    const [onDoor,leaving]=play(ahead).scores;
    expect(onDoor.siteGate!(0)).toBe(0);
    expect(onDoor.siteGate!(1)).toBe(leaving.siteGate!(0));
    expect(stageCues(onDoor).some(c=>c.sound==='knock')).toBe(true);
    expect(guidedAction(ahead,play(ahead))).toEqual({});
  });
});

it('brings the search slip to the hearing only when a record exists, with exactly one bearer',()=>{
  const hearing=(wind:Way[1],raid='record',plea='plead')=>{
    const way:Way=['open',wind,'message','draft'];
    const p=sequel('visit');
    return load({...p,picks:way,endings:[way],
      later:{...startLater(way),step:'ruling',acts:['admit',raid,plea]}});
  };
  for(const [wind,id] of [['hail','xiaohong'],['pretend','wangxifeng']] as const){
    const p=hearing(wind),run=play(p),prompt=guidedAction(p,run).prompt!;
    const shown=run.scores.filter(s=>s.siteRecord===id);
    expect(shown).toHaveLength(1);
    const index=run.scores.indexOf(shown[0]);
    expect(run.scores.slice(0,index).every(s=>!s.siteRecord)).toBe(true);
    expect(run.scores.slice(index+1).every(s=>s.siteRecord==='filed')).toBe(true);
    expect(stageCues(shown[0]).filter(q=>q.sound==='page')).toHaveLength(2);
    expect(prompt.label).toBe('递上验箱单');
    expect(prompt.point(.55).every(Number.isFinite)).toBe(true);
    expect(paperTurn(p,run).scores).toEqual(run.scores.slice(0,index));
    const next=load(prompt.advance());
    expect(next.later?.deposited).toBe(true);
    expect(p.later?.deposited).toBeUndefined();
    expect(guidedAction(next,run)).toEqual({resume:prompt.until});
    expect(paperTurn(next,run).scores).toEqual(run.scores);
    const after=progressLater({...next.later!,seen:true});
    expect(load({...next,later:after}).later?.deposited).toBeUndefined();
    expect(load({...next,later:turnBack(next.later!,'search')}).later?.deposited).toBeUndefined();
  }
  for(const p of [hearing('hail','fold'),hearing('hail','record','escort'),hearing('pretend','record','silence')]){
    const run=play(p);
    expect(run.scores.some(s=>s.siteRecord)).toBe(false);
    expect(guidedAction(p,run).prompt).toBeUndefined();
    expect(()=>load({...p,later:{...p.later!,deposited:true}})).toThrow();
  }
});
