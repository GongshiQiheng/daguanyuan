import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import type {CanonData} from '../src/data/types';
import {carryThread} from '../src/fate/echoWorld';
import {emptyProgress,type Way} from '../src/fate/save';
import {applyLens} from '../src/scene/cameraFraming';
import {threadCue,threadFrame,threadStage,threadPart} from '../src/scene/threadExchange';
import {chooseEncounter,encounterFor,forkMoment} from '../src/simulation/participation';
import {forkStory} from '../src/simulation/story';
import {newThreadLine,threadTurn} from '../src/simulation/threadEncore';
import type {Journal} from '../src/simulation/types';
import {createJournal,currentWorld,readJournal,restoreTick} from '../src/simulation/world';
import script from '../data/canon/thread-encore.json';

const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const data=Object.fromEntries([
  ...['places','characters','events','sources','routes','relations','editionCatalog'].map(k=>[k,read('data/canon/'+k+'.json')]),
  ['manifest',read('public/scene-manifest.json')],
]) as unknown as CanonData;
const way:Way=['shut','pretend','silent','draft'];
const start=()=>carryThread(createJournal(data),data,{...emptyProgress(),step:'ending',seen:true,picks:way,endings:[way]});
function choose(j:Journal,choice:string){
  const w=currentWorld(j),id=threadTurn(w)!;
  return chooseEncounter(j,data,id,encounterFor(w,id,data)!.id,choice);
}
const view=(j:Journal,sceneRevision=1)=>({world:currentWorld(j),sceneRevision});
const people=['daiyu','baoyu','baochai'] as const;

describe('散社以后 · live staging',()=>{
  it('follows the four actual speakers, including the promised visit with Baochai',()=>{
    let j=start();
    const turns=[
      ['door','daiyu','baoyu',script.door.shut.say],
      ['answer','baoyu','daiyu',script.door.shut.answer],
      ['speak','baochai','daiyu',script.window.pretend.say],
      ['together','daiyu','baochai',script.endings.name.together.say],
    ] as const;
    for(const [choice,speaker,listener,line] of turns){
      const next=choose(j,choice),saved=JSON.stringify(next);
      expect(newThreadLine(currentWorld(j),currentWorld(next))).toEqual({speaker,listener,words:line.split('“')[1].split('”')[0]});
      const cue=threadCue(view(j),view(next));
      expect(cue?.line?.marks.length).toBeGreaterThan(0);
      expect(threadPart(cue,speaker)).toMatchObject({pose:'talk',listening:false,partner:listener,line:cue!.line});
      for(const id of people)if(id!==speaker)
        expect(threadPart(cue,id)).toMatchObject({pose:'listen',listening:true,partner:speaker,line:undefined});
      expect(threadPart(cue,'wangxifeng')).toBeUndefined();
      expect(JSON.stringify(next)).toBe(saved);
      j=next;
    }
  });

  it('never voices the silent gestures, and distinguishes the other spoken farewells',()=>{
    let j=start();
    for(const choice of ['quiet','wait','keep','apart']){
      const next=choose(j,choice),cue=threadCue(view(j),view(next));
      expect(cue).toBeDefined();
      expect(threadPart(cue,cue!.speaker)).toMatchObject({lower:true,pose:'listen',line:undefined});
      expect(people.every(id=>threadPart(cue,id)?.pose!=='talk')).toBe(true);
      j=next;
    }
    const spoken=['linen','answer','keep'].reduce(choose,start());
    const cue=threadCue(view(spoken),view(choose(spoken,'apart')));
    expect(threadPart(cue,'daiyu')).toMatchObject({partner:'baoyu',pose:'talk'});
  });

  it('does not perform a save, rewind, forward review, fork, hidden or reduced-motion view',()=>{
    const before=start(),next=choose(before,'door'),saved=readJournal(JSON.stringify(next),data);
    const rewind=restoreTick(next,0),forward=restoreTick(rewind,1);
    expect(threadCue(view(next),view(rewind,2))).toBeUndefined();
    expect(threadCue(view(rewind,2),view(forward,3))).toBeUndefined();
    expect(threadCue(view(before),view(saved,2))).toBeUndefined();
    expect(threadCue(view(saved),view(saved))).toBeUndefined();
    expect(threadCue(view(before),view(forkMoment(next)))).toBeUndefined();
    expect(threadCue({sceneRevision:1},view(saved))).toBeUndefined();
    expect(threadCue(view(before),{sceneRevision:1})).toBeUndefined();
    expect(threadCue(view(rewind),view(choose(rewind,'linen')))?.speaker).toBe('daiyu');
    expect(threadStage(currentWorld(createJournal(data)))).toBeUndefined();
    currentWorld(saved).agents.baochai.alive=false;
    expect(threadStage(currentWorld(saved))).toBeUndefined();
    expect(threadCue(view(before),view(saved))).toBeUndefined();
  });

  it('leaves the private courtyard on switching to main or to the ordinary poetry scene',()=>{
    const j=start();
    const stage=threadStage(currentWorld(j))!;
    expect(stage.origin).toEqual(data.manifest.pathNodes.find(n=>n.id==='qiushuangzhai')!.position);
    expect(stage.marks.daiyu!.position[2]-stage.origin[2]).toBeCloseTo(.46);
    expect(threadStage(currentWorld(choose(j,'quiet')))).toEqual(stage);
    expect(threadStage(currentWorld({...j,active:'main'}))).toBeUndefined();
    expect(threadStage(currentWorld(forkStory(j,data,'poetry-37')))).toBeUndefined();
  });

  it.each([[1280,720,85,155],[390,844,96,338],[879,773,84,233],[390,307,60,78]])('frames three distinct marks at %i × %i, without moving the saved agents',(width,height,top,bottom)=>{
    const j=start(),saved=JSON.stringify(j),{marks}=threadStage(currentWorld(j))!;
    const camera=new PerspectiveCamera();
    applyLens(camera,width,height,'character');
    const frame=threadFrame(marks,width,height,camera.fov,{top,bottom});
    camera.position.fromArray(frame.position);camera.lookAt(...frame.target);camera.updateMatrixWorld();
    const xs=people.map(id=>{
      const pos=new Vector3(...marks[id]!.position);
      const feet=pos.clone().project(camera),face=pos.clone().add(new Vector3(0,1.76,0)).project(camera);
      expect(Math.abs(face.x)).toBeLessThan(1);
      expect((1-face.y)*height/2).toBeGreaterThan(top);
      expect((1-feet.y)*height/2).toBeLessThan(height-bottom);
      return face.x*width/2;
    }).sort((a,b)=>a-b);
    expect(Math.min(xs[1]-xs[0],xs[2]-xs[1])).toBeGreaterThan(72);
    expect(marks.wangxifeng).toBeUndefined();
    expect(JSON.stringify(j)).toBe(saved);
  });
});
