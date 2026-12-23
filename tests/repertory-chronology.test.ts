import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {expect,it} from 'vitest';
import type {Repertory} from '../src/repertory/data';
import {actorMark,propState,stagePlan,viewAt} from '../src/repertory/director';
import {holdsVolume} from '../src/repertory/movement';
import {speechAt} from '../src/repertory/speech';
import {stillPhase} from '../src/repertory/stagePhase';

const canon=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const data:Repertory=canon('repertory');
const available=new Set(data.characters.filter(c=>c.modelId).map(c=>c.id));
const chapters:{paragraphs:{text:string}[]}[]=canon('corpus/manifest').chapters;
const raw=(chapter:number,paragraph:number)=>chapters[chapter-1].paragraphs[paragraph-1].text;
function plan(code:string,compact=false){
  const s=data.scenes.find(s=>s.id.endsWith('.'+code))!;
  return stagePlan(s,s.beats[0],available,compact)!;
}
function focus(code:string){
  const {beat,scene}=plan(code);
  const h=beat.highlight!;
  return raw(scene.chapter,Number(h.paragraphId.slice(-4))).slice(h.start,h.end);
}

it('separates the hour of an incident from the next scene in the same chapter',()=>{
  const times:[string,number,string,boolean][]=[
    ['037.plan-chrysanthemum',34,'湘雲燈下計議如何設東擬題',true],
    ['065.ceremony',1,'至次日五更天',true],
    ['074.pouch',4,'太太來了',false],
    ['074.search-chest',7,'至晚飯後，待賈母安寢了',true],
    ['074.confirmation',11,'將昨晚之事',false],
    ['075.rice',3,'田上的米都不能按數交的',false],
    ['075.revisit',7,'那天將有三更時分',true],
    ['080.grievance',8,'已待過晚飯',true],
    ['080.revisit',8,'一連住了三日',false],
    ['097.veil',20,'一手持燈',true],
    ['098.revisit',9,'月影移牆',true],
    ['111.revisit',7,'那日賈母一早出殯',false],
    ['119.news',14,'那一夜五更多天',true],
  ];
  for(const [code,index,witness,night] of times){
    const {scene}=plan(code);
    expect(raw(scene.chapter,index),code).toContain(witness);
    for(const compact of [false,true])for(const beat of scene.beats){
      expect(stagePlan(scene,beat,available,compact)?.night,code+'/'+beat.id).toBe(night);
    }
  }
  // The pouch comes before Qingwen is summoned from a nap. The search
  // happens after the gate closes. Miaoyu visits before a later night game.
  expect(raw(74,6)).toContain('睡中覺才起來');
  expect(raw(74,7)).toContain('等到晚上園門關了');
  expect(raw(111,8)).toContain('說了半天，那時已是初更時候');
  expect(raw(98,9)).toContain('正是寶玉娶寶釵的這個時辰');
});

it('continues the handoff at Qinfang without duplicating the poem or changing the chapter of its evidence',()=>{
  const meeting=plan('049.invitation');
  expect(raw(48,20)).toContain('剛到沁芳亭');
  expect(raw(49,1)).toContain('把詩遞與黛玉及眾人看');
  expect(meeting.scene.location).toBe('沁芳亭（承第48回末）');
  expect(meeting.scene.placeId).toBeNull();
  expect(meeting.scene.paragraphIds.every(id=>id.startsWith('collated-049-'))).toBe(true);
  expect(meeting.set).toBe('bridge');
  expect(meeting.visible.filter(a=>holdsVolume(meeting,a)).map(a=>a.id)).toEqual(['daiyu']);
  expect(plan('049.snow-gathering').scene.title).toBe('踏雪议社');
  expect(focus('049.snow-gathering')).toContain('二人一齊踏雪行來');
});

it('keeps the three speakers on small screens without removing the fourth listener from the full scene',()=>{
  const compact=plan('075.rice',true);
  expect(compact.visible.map(a=>a.id)).toEqual(['jiamu','yuanyang','wangfuren']);
  expect(compact.away).toEqual(['youshi']);
  expect(plan('075.rice').visible.map(a=>a.id)).toContain('youshi');
  for(const [index,t] of [.2,.55,.8].entries()){
    expect(compact.visible.filter(a=>speechAt(compact,a,t).voice>0)).toEqual([compact.visible[index]]);
  }
});

it('keeps Daiyu outside as the door closes and in frame in narrow stills',()=>{
  for(const compact of [false,true]){
    const p=plan('027.farewell',compact);
    expect(p.away).toEqual(compact?['xiren']:[]);
    expect(propState(p,0).gate).toBe(1);
    expect(propState(p,1).gate).toBe(0);
    const actor=p.visible.find(a=>a.id==='daiyu')!;
    for(const aspect of [.47,.65,1,16/9])for(const lens of ['director','wide'] as const){
      for(const t of [0,stillPhase(p),.79,.92,1]){
        const mark=actorMark(p,actor,t),view=viewAt(p,t,aspect,lens);
        expect(mark.z).toBeGreaterThan(0);
        const camera=new PerspectiveCamera(view.fov,aspect,.02,50);
        camera.position.fromArray(view.eye);
        camera.lookAt(...view.aim);
        camera.updateMatrixWorld();
        const eye=new Vector3(mark.x,1.46,mark.z).project(camera);
        expect(Math.abs(eye.x)).toBeLessThan(lens==='director'&&t===1?.22:.85);
        expect(Math.abs(eye.y)).toBeLessThan(.8);
      }
    }
  }
});

it('retains the two stays and the final departure as narration rather than staging the Sun household in the garden',()=>{
  const {beat,scene}=plan('080.revisit');
  expect(beat.text).toMatch(/旧馆.*三日.*邢夫人.*两日.*孙家.*接/);
  expect(beat.direction).toContain('孙家来人不进画面');
  expect(scene.characterIds).toEqual(['yingchun']);
  expect(beat.actors.map(a=>a.id)).toEqual(['yingchun']);
  expect(focus('080.revisit')).toContain('又在邢夫人處住了兩日，就有孫紹祖的人來接去');
  expect(focus('080.revisit')).toContain('勉強忍情作辭');
});
