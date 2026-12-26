import {afterEach,expect,it,vi} from 'vitest';
import {PerspectiveCamera,Vector3} from 'three';
import {readFileSync} from 'node:fs';
import type {CanonData} from '../src/data/types';
import {aimAt,bearing,guidePose,interpolatePose,walkingFov} from '../src/journey/viewfinder';
import {sight,walkLine} from '../src/scene/walkLine';
import {sightTargets} from '../src/scene/sightTargets';
import {walkingLines} from '../src/scene/walkingLines';
import {decodeSights,markSight,sights,useSights} from '../src/journey/sights';
import {useGarden} from '../src/state/store';
import {finishWalk,initialCursor,beginWalk,seekGarden,stopSeeking,useRamble} from '../src/journey/ramble';

const garden=useGarden.getState();
const ledger=useSights.getState();
const original=useRamble.getState();
afterEach(()=>{
  useGarden.setState(garden,true);
  useRamble.setState(original,true);
  useSights.setState(ledger,true);
  vi.unstubAllGlobals();
});

it.each([16/9,390/844,1,568/320])('projects the lens marker using the walk camera for aspect %f',aspect=>{
  for(const [id,mark] of Object.entries(sightTargets)){
    const path=walkLine(walkingLines[id]);
    const start=initialCursor();
    const where=guidePose(path,mark,start);
    expect(bearing(path,mark,start,aspect).near).toBe(false);
    expect(where).toMatchObject({distance:mark.distance,turn:0,tilt:0});
    const target=guidePose(path,mark,where);
    expect(bearing(path,mark,target,aspect)).toMatchObject({near:true,aligned:true,behind:false});
    const wrongSide={...target,turn:target.turn+Math.PI,tilt:-target.tilt};
    expect(bearing(path,mark,wrongSide,aspect)).toMatchObject({near:true,aligned:false,behind:true});
    const early=mark.distance-mark.radius-.21;
    expect(bearing(path,mark,aimAt(path,mark,early),aspect).aligned).toBe(false);
    for(const delta of [-.34,.19,0]){
      const pose={...target,turn:target.turn+delta,tilt:target.tilt-delta*.4};
      const {x,y,z,pan,pitch}=sight(path,pose);
      const camera=new PerspectiveCamera(walkingFov(aspect),aspect,.045,2400);
      camera.position.set(x,y,z);
      camera.lookAt(x+Math.sin(pan)*Math.cos(pitch),y+Math.sin(pitch),z-Math.cos(pan)*Math.cos(pitch));
      camera.updateMatrixWorld(true);
      const projected=new Vector3(...mark.aim).project(camera);
      const screen=bearing(path,mark,pose,aspect);
      expect(screen.offsetX).toBeCloseTo(projected.x,7);
      expect(screen.offsetY).toBeCloseTo(-projected.y,7);
      expect(screen.aligned).toBe(Math.hypot(projected.x*aspect,projected.y)<Math.min(1,aspect)*.28);
    }
  }
});

it('interpolates only along the path and takes the shorter turn across north',()=>{
  const start={distance:2,tilt:-.6,turn:Math.PI-.3},end={distance:8,tilt:.6,turn:-Math.PI+.3};
  expect(interpolatePose(start,end,-1)).toEqual(start);
  expect(interpolatePose(start,end,.5)).toEqual({distance:5,tilt:0,turn:Math.PI});
  expect(interpolatePose(start,end,2).turn).toBeCloseTo(end.turn);
});

it('restores the borrowed season and light across a long visit and on either exit',()=>{
  const manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
  const data:CanonData={manifest,places:[],routes:[],relations:[],characters:[],events:[],sources:[]};
  vi.stubGlobal('document',{body:{style:{cursor:'pointer'}}});
  useGarden.setState({data,season:'winter',timeOfDay:'night'});
  seekGarden('unknown');
  expect(useRamble.getState().hunt).toBeUndefined();
  seekGarden('dicuiting');
  useGarden.setState({season:'spring',timeOfDay:'day'});
  beginWalk('luxuean');
  expect(useRamble.getState().hunt).toEqual({season:'winter',timeOfDay:'night'});
  stopSeeking();
  expect(useGarden.getState()).toMatchObject({season:'winter',timeOfDay:'night'});
  expect(useRamble.getState().trip?.id).toBe('luxuean');
  seekGarden();
  useGarden.setState({season:'summer',timeOfDay:'day'});
  finishWalk();
  expect(useGarden.getState()).toMatchObject({season:'winter',timeOfDay:'night'});
  expect(useRamble.getState().trip).toBeUndefined();
  expect(useRamble.getState().hunt).toBeUndefined();
});

it('merges only known place IDs across tabs and keeps a temporary book when writes fail',()=>{
  const [a,b,c]=sights;
  const store={getItem:vi.fn(()=>JSON.stringify([a.placeId,null,'__proto__',a.placeId])),setItem:vi.fn()};
  vi.stubGlobal('localStorage',store);
  expect(decodeSights('[')).toEqual([]);
  expect(decodeSights(' '.repeat(4096)+'["dicuiting"]')).toEqual([]);
  markSight(b,b.shot.chapter-1);
  markSight({...b},null);
  expect(store.setItem).not.toHaveBeenCalled();
  markSight(b,b.shot.chapter);
  expect(store.setItem).toHaveBeenCalledWith('garden.sights.1',JSON.stringify([a.placeId,b.placeId]));
  store.setItem.mockImplementation(()=>{throw Error('quota');});
  markSight(c,null);
  expect(useSights.getState()).toEqual({found:[a.placeId,b.placeId,c.placeId],temporary:true});
});
