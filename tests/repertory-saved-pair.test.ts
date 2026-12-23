import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {CanonData} from '../src/data/types';
import {actorMark,stagePlan,viewAt} from '../src/repertory/director';
import {replayEpisode} from '../src/repertory/saved';
import {speechAt} from '../src/repertory/speech';
import {poseActor,actorPhase} from '../src/repertory/poseActor';
import {prepareContinuation,runContinuation} from '../src/simulation/continuation';
import type {Continuation} from '../src/simulation/continuationTypes';
import {createJournal,currentWorld,forkWorld,readJournal,restoreTick} from '../src/simulation/world';
import {courtyards} from './ensemble-fixture';
import {readActor} from './performerFixture';

const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const data=Object.fromEntries([
  ...['places','characters','events','sources','routes','relations','editionCatalog'].map(k=>[k,read('data/canon/'+k+'.json')]),
  ['manifest',read('public/scene-manifest.json')],
]) as CanonData;
type Shot=NonNullable<Continuation['episodes'][number]['shots']>[number];
const message='旧账上少了一张回单。';
const quote='探春在潇湘馆告诉黛玉，'+message;
const earlier:Shot={agent:'baoyu',place:'yihongyuan',action:'read',caption:'宝玉在怡红院翻开旧书。'};
const later:Shot={agent:'daiyu',place:'xiaoxiangguan',action:'observe',caption:'黛玉在潇湘馆望着窗前的竹叶。'};

// Generated test prose for the offline draft and review, not canon.
function conversation(line=quote,staging:Shot[]=[],before='探春过来，黛玉便请她进屋里坐。',after='黛玉听了，点了点头。'){
  const base=courtyards();
  const narrative='雨住了，廊下一滴一滴的水响，竹叶还沾着一层细细的水珠。'+earlier.caption+
    '他把夹在书里的小笺取出来，放在灯下压好，又把书合上。那纸上只抄了半首旧诗，末一句的墨迹已淡得看不清了。\n'+
    before+line+after+later.caption+
    '探春从袖中取出那一页小字，指给她看。上面一行是四月里送来的青布，一行是领布的日子，收货的人名却没有写。'+
    '两人又看了一遍，都把纸页掩上了。紫鹃送茶进来，见窗外天色渐暗，便把帘子放下，转身往外间点灯去了。';
  return {...base,title:'雨后看账',narrative,staging,
    ensembleActions:[{...base.ensembleActions[0],quote:line,to:'daiyu' as const,place:'xiaoxiangguan',cue:'talk' as const}],
    consequences:[{agent:'daiyu',fact:message}],causality:'探春来问领布时的回单。'};
}
const start=()=>prepareContinuation(createJournal(data),data,'',80,undefined,'tanchun');
async function advance(result:unknown=conversation(),j=start()){
  const provider={name:'offline',narrative:async()=>structuredClone(result)};
  const next=await runContinuation(j,data,provider,async()=>{},new AbortController().signal,()=>{});
  return readJournal(JSON.stringify(next),data);
}
type Save=Awaited<ReturnType<typeof advance>>;
const replay=(j:Save,n=1)=>replayEpisode(j,n,data)!;
const last=(j:Save,n=1)=>replay(j,n).scene.beats.at(-1)!;
const receipt=(j:Save)=>currentWorld(j).agents.daiyu.memories.find(m=>m.content===message)!;

describe('a witnessed address at the archived tick only',()=>{
  it('uses the recorded speaker and a silent listener, never projects receipts, and leaves the save intact',async()=>{
    const j=await advance(),original=JSON.stringify(j);
    const {scene,cast,paragraphs}=replay(j),beat=scene.beats[0];
    expect(scene.beats).toHaveLength(1);
    expect(scene.characterIds).toEqual(['tanchun','daiyu']);
    expect(cast.map(p=>p.id)).toEqual(scene.characterIds);
    expect(beat.actors).toEqual([
      {id:'tanchun',slot:'left',cue:'talk',targetId:'daiyu'},
      {id:'daiyu',slot:'right',cue:'listen',targetId:'tanchun'},
    ]);
    expect(beat.voices).toEqual([]);
    expect(beat.text).toBe(quote);
    expect(paragraphs[scene.id].slice(beat.highlight!.start,beat.highlight!.end)).toBe(quote);
    expect(JSON.stringify(replay(j))).not.toContain(receipt(j).id);
    expect(JSON.stringify(replay(j))).not.toContain(conversation().ensembleActions[0].intention);
    expect(JSON.stringify(j)).toBe(original);
  });
  it.each([1.78,.53])('frames both streamed faces with only the speaker talking (%s)',async aspect=>{
    const {scene}=replay(await advance()),beat=scene.beats[0];
    const p=stagePlan(scene,beat,new Set(scene.characterIds),aspect<1)!;
    expect(p.set).toBe('study');
    expect(p.visible).toHaveLength(2);
    const [a,b]=p.visible;
    expect(speechAt(p,a,.41).voice).toBeGreaterThan(0);
    expect(speechAt(p,b,.41).voice).toBe(0);
    for(const t of [0,.26,.67,1]){
      const f=viewAt(p,t,aspect,'director'),cam=new PerspectiveCamera(f.fov,aspect,.01,88);
      cam.position.fromArray(f.eye);cam.lookAt(...f.aim);cam.updateMatrixWorld(true);
      for(const actor of [a,b]){
        const {root,rig}=readActor(actor.id);
        poseActor(rig,root,p,actor,t,false,actorPhase(actor.id),null,null);
        const face=rig.eyes.getWorldPosition(new Vector3()).project(cam);
        expect(Math.abs(face.x)).toBeLessThan(.855);
        expect(Math.abs(face.y)).toBeLessThan(.73);
        const other=actorMark(p,actor===a?b:a,t),here=actorMark(p,actor,t);
        expect((other.x-here.x)*Math.sin(here.yaw)).toBeGreaterThan(.8);
      }
    }
  });
  it('keeps an earlier action, a later cut or a second speech clause separate',async()=>{
    expect(last(await advance(courtyards())).actors).toHaveLength(1);
    const prior=await advance(conversation(quote,[earlier]));
    expect(replay(prior).scene.beats.map(b=>b.actors.map(a=>a.id))).toEqual([['baoyu'],['tanchun','daiyu']]);
    for(const cues of [[later],[earlier,earlier],[{...earlier,caption:'宝玉看书'}]]){
      expect(last(await advance(conversation(quote,cues))).actors).toHaveLength(1);
    }
    const two='探春在潇湘馆说起往事。探春告诉黛玉，'+message;
    expect(last(await advance(conversation(two))).actors).toHaveLength(1);
  });
  it.each([
    ['reported','外面有人说起一件事：“又下雨了。','”说着便走了。'],
    ['nested','她说道：“我还记得她说过：‘那天下雨。','’”说着便走了。'],
    ['written','那张字条上只有这一段：\n','她把纸收好。'],
    ['imagined','这原是她的一个梦。','说到这里她就醒来。'],
    ['not heard','探春推门进来。','黛玉并未听见。'],
    ['apart','探春推门进来。','黛玉不在屋里。'],
    ['different place','黛玉仍在怡红院。','她心中有些疑惑。'],
  ])('does not turn %s words into a meeting',async(_name,before,after)=>{
    const doubtful=conversation(quote,[],before,after);
    await expect(advance(doubtful)).rejects.toThrow();
    // Import the same passage as an already reviewed legacy record. The
    // matching personal memory and event cannot override its actual words.
    const old=await advance(),w=currentWorld(old);
    w.continuation!.episodes[0].narrative=doubtful.narrative;
    w.events.find(e=>e.kind==='story')!.text=doubtful.narrative;
    const j=readJournal(JSON.stringify(old),data);
    expect(last(j).actors).toEqual([{id:'tanchun',slot:'center',cue:'talk'}]);
  });
  it('never substitutes another source, time, participant, action, place or state',async()=>{
    const good=await advance();
    const changes:((j:Save)=>void)[]=[
      j=>receipt(j).tick--,j=>{receipt(j).origin='player'},j=>{receipt(j).origin='intervention'},
      j=>{receipt(j).content='只听说有一张单子。'},j=>{receipt(j).participants=['baoyu']},
      j=>{currentWorld(j).agents.daiyu.memories=[]},j=>{currentWorld(j).agents.daiyu.memories.push({...receipt(j)})},
      j=>{currentWorld(j).agents.baoyu.memories.push({...receipt(j),participants:['baoyu']})},
      j=>{currentWorld(j).agents.baoyu.memories.push({...receipt(j),participants:['baoyu'],content:'听说'+message})},
      j=>{currentWorld(j).agents.daiyu.location='yihongyuan'},j=>{currentWorld(j).agents.daiyu.alive=false},
      j=>{currentWorld(j).agents.daiyu.currentAction={agent:'daiyu',action:'rest',reason:'病中休息'}},
      j=>{currentWorld(j).events=[]},j=>{delete currentWorld(j).continuation!.episodes[0].shots},
    ];
    for(const change of changes){
      const j=structuredClone(good);change(j);
      expect(last(j).actors,change.toString()).toHaveLength(1);
      expect(replay(j).scene.characterIds).toEqual(['tanchun']);
    }
  });
  it('reads only the original snapshot in the selected branch and never upgrades missing evidence',async()=>{
    const one=await advance(),two=await advance(conversation(),one);
    currentWorld(two).agents.daiyu.alive=false;
    expect(last(two,1).actors).toHaveLength(2);
    expect(last(two,2).actors).toHaveLength(1);
    expect(replayEpisode(restoreTick(two,1),2,data)).toBeNull();
    const branch=forkWorld(one,{type:'world',field:'jia_family_finance',value:52},'若少一笔开支');
    const next=await advance(conversation(),branch);
    expect(replayEpisode(next,1,data)).toBeNull();
    expect(last(next,2).actors).toHaveLength(2);
    const old=structuredClone(one);
    delete currentWorld(old).continuation!.episodes[0].review;
    expect(replayEpisode(old,1,data)).toBeNull();
    const missing=structuredClone(one);
    currentWorld(missing).agents.daiyu.memories=[];
    const again=await advance(conversation(),missing);
    expect(last(again,1).actors).toHaveLength(1);
    expect(last(again,2).actors).toHaveLength(2);
  });
});

describe('literal highlights in reviewed lead shots',()=>{
  async function ordinary(prose:string,staging:Shot[]){
    const scene=conversation();
    const result={...scene,staging,narrative:'檐前留着一滴水。🌱\n'+prose+'\n'+scene.narrative.slice(scene.narrative.indexOf('探春从袖中')).repeat(2),
      ensembleActions:[],consequences:[]};
    return replay(await advance(result));
  }
  const write:Shot={agent:'daiyu',place:'xiaoxiangguan',action:'write',caption:'铺纸题字'};
  const wait:Shot={agent:'baoyu',place:'yihongyuan',action:'rest',caption:'依窗歇息'};
  it('preserves exact UTF-16 offsets and never borrows words from a summary',async()=>{
    for(const [prose,shots] of [
      ['一场雨过，黛玉在潇湘馆铺纸题字。怡红院里，宝玉依窗歇息。',[write,wait]],
      ['宝玉在怡红院翻开旧书。黛玉在潇湘馆望着窗前的竹叶。',[earlier,later]],
      ['宝钗在蘅芜苑翻看旧账。凤姐在秋爽斋抬眼望向窗外。',[
        {agent:'baochai',place:'hengwuyuan',action:'read',caption:'翻看旧账'},
        {agent:'wangxifeng',place:'qiushuangzhai',action:'observe',caption:'抬眼望向窗外'},
      ]],
    ] as [string,Shot[]][]){
      const {scene,paragraphs}=await ordinary(prose,shots);
      for(const beat of scene.beats){
        const hit=beat.highlight!;
        expect(hit).toBeDefined();
        expect(hit.start).toBe(paragraphs[scene.id].indexOf(beat.text));
        expect(paragraphs[hit.paragraphId].slice(hit.start,hit.end)).toBe(beat.text);
      }
    }
  });
  it.each([
    '黛玉铺纸题字，后来又铺纸题字。','黛玉在潇湘馆铺纸写字。','黛玉在潇湘馆并未铺纸题字。',
    '春日里，宝钗铺纸题字。','黛玉见紫鹃铺纸题字。','黛玉在怡红院铺纸题字。',
    '凤姐说：“黛玉铺纸题字。”','黛玉只在梦中铺纸题字。','黛玉叫人铺纸题字。',
    '铺纸题字。','黛玉铺纸題字。',
  ])('leaves the caption unmarked when the match is ambiguous or absent in %s',async prose=>{
    const {scene}=await ordinary(prose,[write]);
    expect(scene.beats[0].text).toBe(write.caption);
    expect(scene.beats[0].highlight).toBeUndefined();
  });
  it('does not assign one span twice to two saved cuts',async()=>{
    const {scene}=await ordinary('黛玉在潇湘馆铺纸题字。',[write,{...write,caption:'黛玉在潇湘馆铺纸题字'}]);
    expect(scene.beats.map(b=>b.highlight)).toEqual([undefined,undefined]);
  });
});
