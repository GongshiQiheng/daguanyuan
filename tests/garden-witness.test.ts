import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {allowedRepertory} from '../src/repertory/reading';
import {emptyProgress,lastAllowedTurn,options,validateMainProgress,type Way,type Progress} from '../src/fate/save';
import {alternatives,checkSequel,giveWord,inspectTrace,progressLater,promises,returnToRoom,ruling,settlement,
  startLater,traces,turnBack,witnesses,type Sequel,type Trace} from '../src/fate/sequel';
import {laterProgram,tale} from '../src/fate/laterProgram';
import {historyOf} from '../src/fate/history';
import {usesFurniture} from '../src/scene/courtAssets';
import {stageCues} from '../src/repertory/sound';
import {witnessPoints} from '../src/scene/nightWitnessMarks';

const canon=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const book:Repertory={...canon('repertory'),fiction:canon('repertory-variations')};
const origin:Way=['shut','pretend','silent','draft'];
const walk=(p:Sequel,decision?:string)=>progressLater({...p,seen:true},decision);
const oath=(o:Way=origin,winter='cover',raid='fold')=>walk(walk(walk(startLater(o),winter)),raid);
const seen=(p:Sequel)=>({...p,seen:true});
const room=(p:Sequel=oath())=>returnToRoom(seen(p));
const look=(p:Sequel,k:Trace)=>inspectTrace(seen(p),k);
const gather=(p:Sequel)=>seen(traces.reduce(look,room(p)));
const save=(p:Sequel):Progress=>({...emptyProgress(),picks:p.origin,step:'ending',seen:true,endings:[p.origin],later:p});
const check=(p:Sequel)=>validateMainProgress(JSON.parse(JSON.stringify(save(p)))).later!;
const orders:Trace[][]=[];
for(const a of traces)for(const b of traces)for(const c of traces)if(new Set([a,b,c]).size===3)orders.push([a,b,c]);

describe('灯下问心',()=>{
  it('lets players investigate in every order with exact, chapter-limited sources',()=>{
    const source=readFileSync('data/canon/corpus/chapters/074.txt','utf8').split('\n\n')[7];
    expect(orders.length).toBe(6);
    expect(tale.inquiry.note).toContain('并未明写童鞋');
    for(const order of orders){
      let p=room();
      expect(check(p)).toEqual(p);
      expect(()=>laterProgram(book,p,73)).toThrow();
      for(const id of order){
        expect(giveWord(seen(p),'saw').step).toBe('witness');
        const changed=look(p,id);
        expect(inspectTrace(p,id)).toBe(p);
        expect(walk(p).step).toBe('witness');
        p=check(changed);
        expect(p.looked!.at(-1)).toBe(id);
        expect(look(p,id)).toEqual(seen(p));
        const {run,adapted,passage}=laterProgram(allowedRepertory(book,74),p,74);
        expect(adapted).toBe(true);
        const {start,end,quote}=tale.inquiry.traces[id].source;
        expect(source.slice(start,end)).toEqual(quote);
        expect(passage.scene.beats.find(b=>b.id==='empty')!.highlight).toMatchObject({start,end});
        expect(witnessPoints[id].every(Number.isFinite)).toBe(true);
        expect(run.scores[0].beat.id).toBe(id);
        expect(run.shots[0].placeId).toBe('yihongyuan');
        expect(usesFurniture({score:run.scores[0],shot:run.shots[0]})).toBe(false);
        expect(stageCues(run.scores[0]).length).toBeGreaterThan(0);
      }
      for(const word of promises){
        const told=check(giveWord(seen(p),word));
        expect(told.word).toBe(word);
        expect(told.step).toBe('testimony');
        expect(laterProgram(book,told,null).run.scores[1].beat.text).toBe(tale.inquiry.words[word].answer);
        const summons=walk(told);
        expect(summons.step).toBe('summons');
        const appeal=walk(summons,'plead');
        const spoken=laterProgram(book,appeal,null).run.scores.map(s=>s.beat.text);
        expect(spoken.includes(tale.appeal.firsthand)).toBe(word==='saw');
        expect(spoken).not.toContain(tale.appeal.record);
        const sameNight=returnToRoom(appeal,true);
        expect(check(sameNight).word).toBeUndefined();
        expect(check(sameNight).looked).toEqual(traces);
        expect(check(turnBack(appeal,'search')).word).toBeUndefined();
        expect(check(turnBack(appeal,'summons')).word).toBe(word);
      }
    }
  });
  it('protects existing decisions and distinguishes a firsthand witness from an official slip',()=>{
    expect(returnToRoom(oath()).step).toBe('oath');
    const question=gather(oath());
    const saw=giveWord(question,'saw'),guess=giveWord(question,'guess');
    const ask=(p:Sequel)=>walk(walk(p),'plead');
    expect(ruling(ask(guess))).toBe('refused');
    expect(ruling(ask(saw))).toBe('shelter');
    const secure=ask(giveWord(gather(oath(origin,'admit')),'saw'));
    expect(witnesses(secure)).toMatchObject({record:false,firsthand:true});
    expect(ruling(secure)).toBe('choose');
    expect(laterProgram(book,secure,null).run.scores.at(-1)?.beat.text).toBe(tale.appeal.witnessed);
    expect(lastAllowedTurn(save(secure),74)?.later?.word).toBeUndefined();
    for(const corrupt of [
      {...question,looked:['box','box','cup']},{...question,looked:['box','cup','other']},
      {...question,word:'saw'},{...question,step:'testimony'}, {...saw,word:'not-heard'}, {...saw,step:'oath'},
      {...saw,looked:[]},{...saw,acts:['admit']},{...saw,tea:1},
    ])expect(()=>checkSequel(corrupt,[origin])).toThrow();
  });
  it('replays every origin, optional testimony, hearing and future without multiplying inspection order',()=>{
    const results=new Set<string>();
    let routes=0,base=0;
    for(const gate of options.gate)for(const wind of options.window)for(const linen of options.linen)
    for(const verse of options.gathering)for(const winter of alternatives.winter)for(const raid of alternatives.search){
      const old=oath([gate,wind,linen,verse],winter,raid);
      const clues=gather(old);
      for(const word of [undefined,...promises]){
        const summons=walk(word?giveWord(clues,word):old);
        for(const plea of alternatives.summons){
          const after=walk(walk(walk(summons,plea)));
          const choice=after.step==='agency';
          for(const decision of choice?alternatives.agency:[undefined]){
            const spring=decision?walk(walk(after,decision)):after;
            const end=check(walk(spring));
            if(end.step!=='end'||end.collection[0].word!==word)throw Error('未能抵达终章');
            const result=settlement(end);
            if(historyOf(save(end),78).result!==result||historyOf(save(end),77).result)throw Error('回访越界');
            if(plea==='silence'&&result!=='elegy')throw Error('未选择陈情时，不得改写原著去处');
            if(!word)base++;
            routes++;results.add(result);
          }
        }
      }
    }
    expect(base).toBe(1110);
    expect(results.size).toBe(5);
    expect(routes).toBe(4590);
  });
});
