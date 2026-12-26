import {readFileSync} from 'node:fs';
import {Group,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {deliveryAt,manner} from '../src/repertory/actorDelivery';
import {exchangeAt} from '../src/repertory/stageExchange';
import {speechAt,speechTurns} from '../src/repertory/speech';
import {speakingGestures} from '../src/repertory/actorHands';
import {dailyAttention,meetEyes,phraseAt,phrasing,worldGesture} from '../src/scene/characterExchange';
import {dailyPose,dailyStop} from '../src/scene/dailySchedule';
import {performActivity} from '../src/scene/characterActivity';
import {agentIds} from '../src/simulation/types';
import {palm,readActor} from './performerFixture';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const empty={book:null,board:null,brush:null,cup:null};
function shot(code:string,beat:string,compact=false){
  const scene=data.scenes.find(s=>s.id.endsWith('.'+code))!;
  return stagePlan(scene,scene.beats.find(b=>b.id===beat)!,available,compact)!;
}

describe('acting on the website',()=>{
  it('keeps intentional pauses and a distinct cadence for leads and supporting cast',()=>{
    const cast=[...agentIds,'pinger','xiangyun','xiren','xueyan','jialan','jiamu','liulaolao'];
    const firsts=new Set<number>(),syllables=new Set<number>();
    for(const id of cast){
      const {first}=manner(id);
      firsts.add(first);
      syllables.add(deliveryAt(id,.65,1,false).speak);
      expect(deliveryAt(id,first+.084,0,false)).toMatchObject({blink:1,speak:0,round:0,brow:0});
      expect(deliveryAt(id,first+.084,1,true)).toMatchObject({blink:0,speak:0,round:0,brow:0});
      const line=Array.from({length:90},(_,i)=>deliveryAt(id,i/60,1,false));
      expect(Math.min(...line.map(p=>p.speak))).toBeLessThan(.018);
      expect(Math.max(...line.map(p=>p.speak))).toBeGreaterThan(.12);
      expect(Math.max(...line.map(p=>p.round))).toBeGreaterThan(.54);
    }
    expect(firsts.size).toBe(cast.length);
    expect(syllables.size).toBe(cast.length);
  });

  it('lets Fengjie listen to Xiaohong, smile, answer and seek back to the same pose',()=>{
    const p=shot('027.messenger','moment'),a=p.visible.find(x=>x.id==='wangxifeng')!;
    const {rig,root}=readActor(a.id);
    const face=Object.assign(rig.face,{morphTargetDictionary:{speak:0,round:1,smile:2},morphTargetInfluences:[0,0,0]});
    function pose(t:number){
      poseActor(rig,root,p,a,t,false,actorPhase(a.id),null,null);
      return {head:rig.head.quaternion.toArray(),eye:rig.leftEye.quaternion.toArray(),mouth:face.morphTargetInfluences.slice()};
    }
    const look=exchangeAt(p,a,.04+.17*1000/p.beat.durationMs)!;
    expect(look.glance).toBeGreaterThan(look.head);
    const listening=pose(.28);
    expect(listening.mouth.slice(0,2)).toEqual([0,0]);
    expect(listening.mouth[2]).toBeGreaterThan(.19);
    const answer=pose(.81);
    expect(answer.mouth[0]).toBeGreaterThan(0);
    expect(answer.mouth[1]).toBeGreaterThan(0);
    expect(answer.head).not.toEqual(listening.head);
    expect(pose(.28)).toEqual(listening);
  });

  it('keeps the compact cast and unseen speakers out of the gaze solve',()=>{
    const p=shot('037.poetry-club','gather',true);
    for(const a of p.visible)for(let i=0;i<100;i++){
      const reaction=exchangeAt(p,a,i/100);
      if(reaction){
        expect(p.visible).toContain(reaction.to);
        expect(reaction.to).not.toBe(a);
      }
    }
    const door=shot('026.closed-door','call-1');
    for(const a of door.visible)expect(exchangeAt(door,a,.279)).toBeUndefined();
  });

  it('keeps all answering glances within their own visible exchanges and off the speaker',()=>{
    const witnessed=new Set<string>(),gestures=new Set<string>();
    for(const scene of data.scenes)for(const beat of scene.beats)for(const compact of [true,false]){
      const score=stagePlan(scene,beat,available,compact);
      if(!score)continue;
      for(const [id,start,end] of speechTurns(score)??[]){
        const t=(start+end)/2;
        for(const actor of score.visible){
          if(speakingGestures.has(score.id)&&actor.id===id&&actor.cue==='talk')gestures.add(score.id);
          const response=exchangeAt(score,actor,t);
          if(!response)continue;
          witnessed.add(score.id);
          expect(response.to.id).toBe(id);
          expect(score.visible.includes(response.to)).toBe(true);
          expect(speechAt(score,actor,t).voice).toBe(0);
          expect(speechAt(score,response.to,t).voice).toBeGreaterThan(0);
        }
      }
    }
    expect(witnessed.size).toBe(18);
    expect(gestures).toEqual(speakingGestures);
  });

  it('only gives the current speaker a voice and keeps a listener’s book',()=>{
    const turn={agent:'baoyu',action:'talk',target:'daiyu',reason:''} as const;
    expect(worldGesture('baoyu','read',turn,false,false).pose).toBe('talk');
    expect(worldGesture('daiyu','talk',turn,false,false)).toEqual({listening:true,pose:'listen'});
    expect(worldGesture('daiyu','read',turn,false,false)).toEqual({listening:true,pose:'read'});
    expect(worldGesture('baochai','talk',turn,false,false).pose).toBe('observe');
    expect(worldGesture('baoyu','talk',undefined,false,false).pose).toBe('observe');
    expect(worldGesture('baoyu','talk',undefined,true,false).pose).toBe('listen');
    expect(worldGesture('baoyu','talk',undefined,false,true).pose).toBe('talk');
  });

  it('pauses within the actual reply and responds to a question before the mouth closes',()=>{
    const sentence=phrasing('“花落了，明日还有么？”',4);
    expect(sentence.marks).toHaveLength(2);
    const pause=sentence.marks[0].at;
    expect(phraseAt(sentence,pause).voice).toBe(0);
    expect(phraseAt(sentence,pause-.21).voice).toBe(1);
    expect(phraseAt(sentence,pause+.21).voice).toBe(1);
    expect(phraseAt(sentence,3.68).brow).toBeGreaterThan(.95);
    expect(phraseAt(sentence,4)).toEqual({voice:0,brow:0,stress:0});
    const clustered=phrasing('原来如此……竟是真的？！',3);
    expect(clustered.marks).toHaveLength(2);
    expect(phraseAt(clustered,2.77).stress).toBeGreaterThan(.91);
    expect(phraseAt(phrasing('好',1.6),.8).voice).toBe(1);
  });

  it.each(['xiaoxiangguan','daoxiangcun'])('follows the child’s actual eye level and reply in %s',place=>{
    const station=dailyStop(place,'day')!;
    const travel=-dailyPose(station,0,0,true).restTime;
    for(const at of [2,5]){
      const here=dailyPose(station,travel+at,0,true);
      const there=dailyPose(station,travel+at,1,true);
      const adult=dailyAttention(station,0,here,there);
      const child=dailyAttention(station,1,there,here);
      expect(adult.listen).toBe(at===2?0:1);
      expect(child.listen).toBe(at===2?1:0);
      expect(adult.incline).toBeGreaterThan(.13);
      expect(child.incline).toBeCloseTo(-adult.incline);
    }
  });

  it.each(agentIds)('meets a visitor’s eyes without letting go of the book for %s',id=>{
    const {root,rig}=readActor(id),book=new Group();
    root.add(book);
    root.position.set(6,1.5,-3);root.rotation.y=-1.26;
    const target=root.localToWorld(new Vector3(.52,1.53,1.8));
    const update=()=>performActivity(rig,{...empty,book},'read',.4,true,0,id);
    update();
    const hand=palm(rig,'right'),head=rig.head.quaternion.clone(),eye=rig.rightEye.quaternion.clone();
    const pivot=rig.rightHand.position.clone();
    performActivity(rig,empty,'talk',.5,true,0,id);
    expect(rig.rightHand.position.distanceTo(pivot)).toBeGreaterThan(.005);
    update();
    expect(rig.rightHand.position.distanceTo(pivot)).toBeLessThan(.0001);
    const delta=(seconds:number)=>{
      update();
      const nod=meetEyes(rig,id,{seconds,target},true,false);
      return {nod,head:head.angleTo(rig.head.quaternion),eye:eye.angleTo(rig.rightEye.quaternion)};
    };
    expect(delta(.08).head).toBeLessThan(.001);
    expect(delta(.08).eye).toBeGreaterThan(.01);
    expect(delta(.65).head).toBeGreaterThan(.16);
    expect(delta(.8).nod).toBeGreaterThan(.35);
    expect(delta(2).nod).toBe(0);
    expect(hand.distanceTo(palm(rig,'right'))).toBeLessThan(.0001);
  });

  it('uses distinct resting sleeves and takes the speaking hand clear of them',()=>{
    const shifts=agentIds.map((id,i)=>{
      const {rig}=readActor(id);
      performActivity(rig,empty,'observe',.3,true,i,id);
      const left=palm(rig,'left');
      const rest=left.distanceTo(palm(rig,'right'));
      expect(rest).toBeGreaterThan(.042);
      performActivity(rig,empty,'talk',.3,true,i,id);
      expect(palm(rig,'left').distanceTo(palm(rig,'right'))).toBeGreaterThan(rest);
      return left.x;
    });
    expect(Math.max(...shifts)-Math.min(...shifts)).toBeGreaterThan(.045);
  });
});
