import {useFrame} from '@react-three/fiber';
import {useLayoutEffect,useMemo} from 'react';
import type {StageShot} from './stagePhase';
import {pictureScene,winterPicture} from './pictureActions';
import {pictureStand} from './pictureStand';

function Painting({score,phase}:StageShot){
  const winter=score.scene.id===winterPicture;
  const parts=useMemo(()=>pictureStand(winter),[winter]);
  useLayoutEffect(()=>parts.dispose,[parts]);
  const pose=()=>parts.update(score.beat.id==='uncover'?phase.current:1);
  useLayoutEffect(pose);
  useFrame(pose);
  return <primitive object={parts.root} dispose={null}/>;
}
export function PictureProps(shot:StageShot){
  const id=shot.score.scene.id;
  return id===pictureScene||id===winterPicture?<Painting {...shot}/>:null;
}
