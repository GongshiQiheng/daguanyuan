import type {ScenePlace} from '../data/types';

// A close view can exist without a literary hotspot. Presets are in the
// local axes of the shipped building. Four halls have no furnished room.
// Use the approach, not the obsolete camera behind a plaster wall.
const approaches:Record<string,NonNullable<ScenePlace['interiorCamera']>>={
  daoxiangcun:{position:[6.5,3.45,9.7],target:[-1,1.22,.65],fov:59},
  luxuean:{position:[-4.3,2.55,8],target:[1,2.12,-2.96],fov:60},
  tubishanzhuang:{position:[-7.9,3.25,9.4],target:[.6,2.32,-1.3],fov:60},
  aojingxiguan:{position:[6.4,2.04,8.4],target:[-.7,1.94,-.63],fov:60},
};
const names:Record<string,string>={
  daguanyuan_gate:'门厅近观',daoxiangcun:'田舍近观',ouxiangxie:'水榭近观',
  luxuean:'茅檐近观',tubishanzhuang:'山庄近观',aojingxiguan:'溪馆近观',daguanlou:'层楼细看',
};
export function viewName(p:ScenePlace){
  return p.interiorCamera?names[p.id]??'屋内陈设':null;
}
export function roomAt(p:ScenePlace|undefined,hotspot:string|null,cutaway:boolean){
  if(!p?.interiorCamera||cutaway||hotspot!==p.id+'-study')return;
  return approaches[p.id]??p.interiorCamera;
}
