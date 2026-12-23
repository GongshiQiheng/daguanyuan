import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Object3D,PointLight} from 'three';
import type {Manifest,Vec3} from '../data/types';
import {useGarden} from '../state/store';
import {dailyStop} from './dailySchedule';
import {liveShot,useCourt} from '../repertory/court';
import {placementFor,sitePoint,toGarden} from './sitePlacements';
import {lampCenter,lanterns} from './teaLight';
import Lamplight from './Lamplight';

type Lamp={at:Vec3;intensity:number;reach:number;shade:string};
type Time='day'|'night';

export function gardenLighting(manifest:Manifest,selected:string|null,time:Time,daily:boolean){
  const night=time==='night';
  const place=manifest.places.find(p=>p.id===selected);
  const stop=daily&&dailyStop(selected,time);
  const where=place??manifest.places.find(p=>p.id==='daguanlou');
  const tower=where?.id==='daguanlou';
  const [x,y,z]=where?.position??[0,0,0];
  const lamp=(dx:number,h:number,dz:number,intensity:number,reach:number,shade:string):Lamp=>
    ({at:[x+dx,y+h,z+dz],intensity,reach,shade});
  const centre=stop&&stop.companion?stop.companion:stop?stop.end:null;
  const fill=stop&&centre?lamp(
    (stop.end[0]+centre[0])*.5+1.56*Math.sin(stop.angle-.44),stop.start[1]+2.38,
    (stop.end[2]+centre[2])*.5+1.56*Math.cos(stop.angle-.44),night?5.1:selected==='daguanyuan_gate'?6.4:1.35,5.5,night?'#ffc283':'#ffe8c5'
  ):null;
  // Keep the *number and type* of lights fixed. Toggling 20 independent
  // point lamps would recompile every lit material just as new actors arrive.
  const first=fill??(tower?lamp(-6.3,12.92,7.02,night?88:0,26,'#ffb76b'):
    lamp(-1.4,4,3,night?20:0,15,'#ffbb73'));
  const second=tower&&night?lamp(6.3,12.92,7.02,88,26,'#ffb76b'):
    lamp(-3,3.3,-7,night?12:place?18:0,13,night?'#ffa963':'#ffe6bc');
  return {first,second,carried:!!stop&&night&&stop.objects.includes('lantern')};
}

export function GardenLights({manifest,daily}:{manifest:Manifest;daily:boolean}){
  const time=useGarden(s=>s.timeOfDay),selected=useGarden(s=>s.selectedPlaceId);
  const acting=useCourt(liveShot);
  const scheme=useMemo(()=>{
    const ordinary=gardenLighting(manifest,selected,time,daily);
    const place=manifest.places.find(p=>p.id===selected);
    if(!acting||!place)return ordinary;
    const {aim,eye,night}=placementFor(acting);
    const [x,y,z]=toGarden(place,aim);
    const theta=Math.atan2(eye[0]-aim[0],eye[2]-aim[2])-.58;
    const forward=[Math.sin(theta),Math.cos(theta)];
    const lamp=(d:number,height:number,strength:number,shade:string):Lamp=>({
      at:[x+d*forward[0],y+height,z+d*forward[1]],intensity:strength,reach:7.7,shade
    });
    if(acting.sceneId==='original80.026.closed-door'||acting.sceneId==='original80.027.farewell'){
      const inside=acting.beatId==='call-2';
      const shade=acting.beatId==='laughter'||acting.beatId==='part';
      return {
        first:shade?{at:sitePoint(place,acting,[2.3,2.04,3.11]),intensity:5.06,reach:6.16,shade:'#ffe6cc'}:
          lamp(2.18,1.26,inside?7.89:6.8,'#e1eaff'),
        second:{at:sitePoint(place,acting,lanterns[inside?2:0]),intensity:inside?3.27:shade?3.22:5.69,reach:4.4,shade:'#ffae61'},carried:false
      };
    }
    if(acting.sceneId==='original80.018.guide')return {
      first:{at:sitePoint(place,acting,[1.1,2.156,1.112]),intensity:7.5,reach:5.2,shade:'#ffd5a3'},
      second:{at:sitePoint(place,acting,[-1.25,2.313,-1.756]),intensity:8.4,reach:5.1,shade:'#ffc279'},carried:false
    };
    if(place.id==='tubishanzhuang')return {
      first:{at:sitePoint(place,acting,[-1.316,1.947,1.198]),intensity:10.29,reach:5.6,shade:'#ffce94'},
      second:{at:sitePoint(place,acting,[1.147,2.123,-1.434]),intensity:5.423,reach:4.8,shade:'#b1d1ff'},carried:false
    };
    if(acting.sceneId==='original80.037.plan-chrysanthemum')return {
      first:lamp(2.1,1.7,6.8,'#ffdea8'),carried:false,
      second:{at:sitePoint(place,acting,lampCenter),intensity:.76,reach:2.08,shade:'#ffaf56'}
    };
    if(placementFor(acting).indoor)return {
      first:lamp(1.83,1.41,night?10.86:6.11,night?'#ffcd8f':'#ffe9bf'),
      second:lamp(-1.42,.882,night?3.38:1.98,night?'#8baecb':'#d1ecff'),carried:false
    };
    if(place.id==='aojingxiguan')return {
      first:lamp(2.46,1.32,6.6,'#ecc398'),
      second:lamp(-1.66,1.73,8.9,'#aacfff'),carried:false
    };
    return {first:lamp(2.08,1.47,night?11.6:3.2,'#ffdaa2'),
      second:lamp(-1.89,2.25,night?7.7:2.12,night?'#bcddff':'#fff3d4'),carried:false};
  },[manifest,selected,time,daily,acting]);
  const {first,second,carried}=scheme;
  const local=useRef<PointLight>(null);
  const source=useMemo(()=>({node:null as Object3D|null}),[scheme]);
  useLayoutEffect(()=>{
    // React reconciles prop values, not imperative movement of the light.
    // Restore it even between two different rooms using the same intensity.
    const light=local.current;
    if(!light)return;
    light.position.fromArray(second.at);
    light.intensity=second.intensity;light.distance=second.reach;
  },[second]);
  useFrame(({scene})=>{
    const light=local.current;
    if(!light||!carried)return;
    const node=source.node??=scene.getObjectByName('daily-lantern')??null;
    if(!node)return;
    node.getWorldPosition(light.position);
    light.intensity=.64;light.distance=2.61;
  },-1);
  return <>
    <pointLight position={first.at} color={first.shade} intensity={first.intensity} distance={first.reach} decay={2}/>
    <pointLight ref={local} position={second.at} color={second.shade} intensity={second.intensity} distance={second.reach} decay={2}/>
    <Lamplight manifest={manifest} night={time==='night'}/>
  </>;
}
