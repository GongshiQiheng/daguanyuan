import {useLayoutEffect,useMemo} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {PerspectiveCamera} from 'three';
import {useRamble,type Trip} from '../journey/ramble';
import type {WalkPoint} from './courtyardTrails';
import {walkingFov} from '../journey/viewfinder';
import {moveAlong,sight,walkLine} from './walkLine';

export default function WalkingCamera({trip,line}:{trip:Trip;line:WalkPoint[]}){
 const {camera,invalidate,size}=useThree();
 const track=useMemo(()=>walkLine(line),[line]);
 useLayoutEffect(()=>{
   if(!(camera instanceof PerspectiveCamera))return;
   camera.clearViewOffset();camera.filmOffset=0;camera.zoom=1;
   camera.aspect=size.width/Math.max(size.height,1);
   camera.fov=walkingFov(camera.aspect);
   camera.near=.045;camera.far=2400;camera.updateProjectionMatrix();
   invalidate();
 },[camera,size.width,size.height,invalidate]);
 useLayoutEffect(()=>{
   if(!(camera instanceof PerspectiveCamera))return;
   const update=()=>{
     const {x,y,z,pan,pitch}=sight(track,trip.cursor.getState());
     camera.position.set(x,y,z);
     camera.lookAt(x+Math.sin(pan)*Math.cos(pitch),y+Math.sin(pitch),z-Math.cos(pan)*Math.cos(pitch));
     camera.updateMatrixWorld(true);
     invalidate();
   };
   update();
   const release=trip.cursor.subscribe(update);
   let finished=false;
   const painted=requestAnimationFrame(()=>{
     if(useRamble.getState().trip===trip){finished=true;useRamble.setState({ready:trip});}
   });
   return ()=>{
     cancelAnimationFrame(painted);release();
     trip.cursor.setState({advance:0,rotate:0});
     if(finished&&useRamble.getState().ready===trip)useRamble.setState({ready:undefined});
   };
 },[camera,track,trip,invalidate]);
 useFrame((_,dt)=>{
   const state=trip.cursor.getState();
   if(!state.advance&&!state.rotate)return;
   const next=moveAlong(state,track.length,dt);
   if(next.distance!==state.distance||next.turn!==state.turn)trip.cursor.setState(next);
 },-1);
 return null;
}
