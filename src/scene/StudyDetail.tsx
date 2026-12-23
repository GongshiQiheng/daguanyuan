import {useLayoutEffect,useMemo} from 'react';
import type {Object3D} from 'three';
import {fitStudy,fitStudio} from './studyScale';
import {scrollHolder,studyObjects} from './studyObjects';

export default function StudyDetail({scene,studio}:{scene:Object3D;studio:boolean}){
  const setting=useMemo(()=>studio?(fitStudio(scene)?scrollHolder():null):fitStudy(scene)?studyObjects():null,[scene,studio]);
  useLayoutEffect(()=>setting?.dispose,[setting]);
  return setting?<primitive object={setting.root} dispose={null}/>:null;
}
