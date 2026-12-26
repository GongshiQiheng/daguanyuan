import {createElement} from 'react';
import {createRoot,extend} from '@react-three/fiber';
import {Group,Mesh,PerspectiveCamera,Raycaster,Scene,Vector3} from 'three';
import {describe,expect,it,vi} from 'vitest';
import source from '../public/scene-manifest.json';
import type {CanonData,Manifest} from '../src/data/types';
import {historyOf,knownReturns,useHistoryPage} from '../src/fate/history';
import {emptyProgress,validateMainProgress,type Way} from '../src/fate/save';
import {startLater,type Result} from '../src/fate/sequel';
import {lifeEncounter} from '../src/journey/life/encounters';
import {beginLife,endLife,respondLife,useLife,viewReturn} from '../src/journey/life/visit';
import {useCourt} from '../src/repertory/court';
import {lensFov} from '../src/scene/cameraFraming';
import {lifeFrame} from '../src/scene/dailySchedule';
import LifeCourt from '../src/scene/life/LifeCourt';
import {returnYard,yardPlacement} from '../src/scene/life/returnYardModel';
import {workTop} from '../src/scene/life/returnYardWork';
import {useGarden} from '../src/state/store';

const outcomes:Result[]=['remain','free','shelter','elegy','refused'];
const id='yihongyuan';

// Keep the real lazy boundary, history, visit store and R3F lifecycle. The
// stand-in actors and gate make this an offline check without loading GLBs.
const requested=vi.hoisted(()=>vi.fn());
vi.mock('../src/scene/life/ReturnYard',async original=>{
  requested();
  return original<typeof import('../src/scene/life/ReturnYard')>();
});
vi.mock('../src/scene/GardenDaily',()=>({
  default:({answering}:{answering:boolean})=>createElement('group',{name:answering?'answering':'ordinary'}),
}));
vi.mock('../src/scene/life/LifeRoom',()=>({default:()=>null}));

it('defers the optional scene and releases it on inspection, nightfall and exit',async()=>{
  extend({Group});
  const scene=new Scene(),root=createRoot({} as HTMLCanvasElement);
  const gl={render(){},setPixelRatio(){},setSize(){},xr:new EventTarget()};
  await root.configure({scene,gl:()=>gl,frameloop:'never',dpr:1,size:{width:390,height:762,top:0,left:0}});
  const manifest=source as unknown as Manifest,find=()=>scene.getObjectByName('return-yard-remain') as Mesh|undefined;
  const prior=useHistoryPage.getState(),garden=useGarden.getState(),court=useCourt.getState();
  try{
    useGarden.setState({data:{manifest} as CanonData,selectedPlaceId:id,timeOfDay:'day',spoilerLimit:78});
    useCourt.setState({canvas:{status:'ready'}});
    expect(beginLife(id)).toBe(true);
    root.render(createElement(LifeCourt,{manifest,season:'autumn'}));
    await vi.waitFor(()=>expect(scene.getObjectByName('ordinary')).toBeDefined());
    expect(requested).not.toHaveBeenCalled();
    const picks:Way=['shut','pretend','silent','draft'];
    const saved=validateMainProgress({...emptyProgress(),step:'ending',picks,endings:[picks],seen:true,
      later:{...startLater(picks),acts:['admit','record','plead','remain'],seen:true,step:'end',
        collection:['free','remain'].map(end=>({origin:picks,acts:['admit','record','plead',end]}))}});
    useHistoryPage.setState({page:saved});
    expect(knownReturns(saved,78)).toEqual(['remain','free']);
    expect(knownReturns(saved,77)).toEqual([]);
    expect(historyOf(saved,77,'free').result).toBeUndefined();
    expect(historyOf(saved,null,'elegy').result).toBe('remain');
    expect(knownReturns({...saved,step:'gate'},null)).toEqual([]);
    viewReturn('elegy');
    expect(useLife.getState().preview).toBeUndefined();
    await vi.waitFor(()=>expect(find()).toBeDefined());
    const first=find()!,close=vi.spyOn(first.geometry,'dispose');
    respondLife('listen');
    await vi.waitFor(()=>expect(scene.getObjectByName('answering')).toBeDefined());
    expect(find()).toBe(first);
    respondLife('detail');
    await vi.waitFor(()=>expect(close).toHaveBeenCalledOnce());
    expect(find()).toBeUndefined();
    respondLife();
    await vi.waitFor(()=>expect(find()).toBeDefined());
    const change=vi.spyOn(find()!.geometry,'dispose');
    useGarden.setState({timeOfDay:'night'});
    await vi.waitFor(()=>expect(change).toHaveBeenCalledOnce());
    expect(scene.getObjectByName('ordinary')).toBeUndefined();
    const compare=vi.spyOn(find()!.geometry,'dispose');
    viewReturn('free');
    expect(useLife.getState().preview).toBe('free');
    expect(useHistoryPage.getState().page).toBe(saved);
    expect(historyOf(saved,null).result).toBe('remain');
    await vi.waitFor(()=>expect(compare).toHaveBeenCalledOnce());
    expect(find()).toBeUndefined();
    const alternate=scene.getObjectByName('return-yard-free') as Mesh;
    const exit=vi.spyOn(alternate.geometry,'dispose');
    endLife();
    await vi.waitFor(()=>expect(exit).toHaveBeenCalledOnce());
    expect(scene.getObjectByName('return-yard-free')).toBeUndefined();
    expect(requested).toHaveBeenCalledOnce();
    expect(useLife.getState().preview).toBeUndefined();
    expect(useHistoryPage.getState().page).toBe(saved);
  }finally{
    root.unmount();endLife();
    useHistoryPage.setState(prior,true);useGarden.setState(garden,true);useCourt.setState(court,true);
    vi.restoreAllMocks();
  }
});

it('only stages revealed endings at 怡红院, leaving the night lane empty',()=>{
  expect(lifeEncounter(id,'day',{},78)?.result).toBeUndefined();
  for(const result of outcomes){
    expect(lifeEncounter(id,'day',{result},77)?.result).toBeUndefined();
    expect(lifeEncounter('dicuiting','day',{result},78)?.result).toBeUndefined();
    const day=lifeEncounter(id,'day',{result},78)!,night=lifeEncounter(id,'night',{result},78)!;
    expect(day.result).toBe(result);
    expect(night.result).toBe(result);
    expect(night.station).toBeUndefined();
    if(result==='elegy'||result==='refused')expect(day.station).toBeUndefined();
    else expect(day.station?.objects).toEqual([result==='shelter'?'cup':'hoop']);
  }
});

describe.each([true,false])('晴雯篇 · 回望庭前 (low %s)',low=>{
  it('releases both static draws for every outcome without a map, light or shadow caster',()=>{
    for(const result of outcomes)for(const night of [false,true]){
      const {root,items,soft,dispose}=returnYard(result,night,low);
      expect(root.children).toEqual([items,soft]);
      let bytes=0,triangles=0;
      const releases=[items,soft].flatMap(({material,geometry,castShadow})=>{
        expect(castShadow).toBe(false);
        expect(material.map).toBeNull();
        expect(geometry.groups).toHaveLength(0);
        for(const attr of Object.values(geometry.attributes)){
          expect(attr.array.every(Number.isFinite)).toBe(true);
          bytes+=attr.array.byteLength;
        }
        bytes+=geometry.index?.array.byteLength??0;
        triangles+=(geometry.index?.count??geometry.attributes.position.count)/3;
        return [vi.spyOn(material,'dispose'),vi.spyOn(geometry,'dispose')];
      });
      expect(triangles).toBeLessThan(low?6200:9400);
      expect(bytes).toBeLessThan(low?175000:245000);
      expect(soft.material.depthWrite).toBe(false);
      expect(soft.material.forceSinglePass).toBe(true);
      expect(items.material.emissive.getHex()).toBe(0);
      dispose();
      for(const release of releases)expect(release).toHaveBeenCalledOnce();
    }
  });

  it('moves the embroidery home, takes the wrapped garment away and clears the tea service',()=>{
    const probe=(result:Result,night:boolean,x:number,z:number)=>{
      const {items,dispose}=returnYard(result,night,low);
      // Ignore the fallen petals below the edge of the hanging cloth.
      const down=new Raycaster(new Vector3(x,1.9,z),new Vector3(0,-1,0),0,1.7);
      const h=down.intersectObject(items,false)[0]?.point.y;
      dispose();
      return h;
    };
    expect(probe('remain',false,-.09,0)).toBeLessThan(workTop+.04);
    expect(probe('remain',true,-.09,0)).toBeGreaterThan(workTop+.18);
    expect(probe('free',false,-.09,0)).toBeGreaterThan(workTop+.18);
    expect(probe('free',true,-.09,0)).toBeCloseTo(workTop);
    expect(probe('shelter',false,.11,0)).toBeGreaterThan(workTop+.11);
    expect(probe('shelter',true,.11,0)).toBeLessThan(workTop+.06);
    expect(probe('elegy',false,-.147,.274)).toBeLessThan(workTop);
    expect(probe('refused',false,-.147,.274)).toBeUndefined();
  });

  it('keeps the blossoms, work stand and scattered petals on screen outside the walking lane',()=>{
    const manifest=source as unknown as Manifest;
    const origin=new Vector3(...manifest.places.find(p=>p.id===id)!.position);
    for(const result of ['remain','refused'] as const){
      const {items,dispose}=returnYard(result,false,low);
      const positions=items.geometry.attributes.position;
      for(const [w,h] of [[320,770],[390,762],[768,1080],[1440,774],[1240,520]]){
        const fov=lensFov(w,h),frame=lifeFrame(manifest,id,w,h,fov,false)!;
        const camera=new PerspectiveCamera(fov,w/h,.08,2400);
        camera.position.set(...frame.position);
        camera.lookAt(...frame.target);
        camera.updateMatrixWorld();
        const {x,y,z,yaw,scale}=yardPlacement(w,h);
        const offset=new Vector3(x,y,z),up=new Vector3(0,1,0),p=new Vector3();
        let left=Infinity,floor=Infinity,max=0,below=0;
        for(let i=0;i<positions.count;i++){
          p.fromBufferAttribute(positions,i).applyAxisAngle(up,yaw).multiplyScalar(scale).add(offset);
          left=Math.min(left,p.x);
          floor=Math.min(floor,p.y);
          p.add(origin).project(camera);
          max=Math.max(max,Math.abs(p.x),Math.abs(p.y));
          if(w===1440&&w*(p.x+1)*.5>955)below=Math.max(below,h*(1-p.y)*.5);
        }
        expect(left).toBeGreaterThan(.16);
        expect(floor).toBeCloseTo(.137,4);
        expect(max).toBeLessThan(1);
        // The two-line night panel in the 1440×846 view starts at y=667.
        if(w===1440)expect(below+72).toBeLessThan(667);
      }
      dispose();
    }
  });
});
