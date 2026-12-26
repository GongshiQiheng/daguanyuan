import {DoubleSide,Group,Mesh,MeshLambertMaterial,MeshStandardMaterial,type Material} from 'three';
import {shadowPrint} from '../court/finishes.ts';
import {grain,sprays} from '../hill/atlas.ts';
import {bringToLife} from '../hill/hill.ts';
import {Surface} from '../hill/surface.ts';
import {banks} from './banks.ts';
import {cedar,fitPavilion,screenFittings} from './finishes.ts';
import {pond} from './pool.ts';
import {bridges,casement,corridors,platform} from './timber.ts';

export function pavilionGarden(full:boolean){
  const time={value:0};
  const stone=grain(),leaves=sprays(),shadow=shadowPrint();
  stone.anisotropy=full?4:1;
  const foliage=bringToLife(time,leaves);
  const weathered=new MeshStandardMaterial({map:stone,vertexColors:true,roughness:.89,side:DoubleSide});
  const land=new MeshLambertMaterial({map:stone,vertexColors:true,side:DoubleSide});
  const brass=new MeshStandardMaterial({vertexColors:true,metalness:.359,roughness:.492,side:DoubleSide});
  const timber=cedar(stone,shadow,time);
  const planks=new Surface(),rails=new Surface(),gallery=new Surface();
  const earth=new Surface(),growth=new Surface(),waterline=new Surface(),hardware=new Surface();
  platform(planks,rails,full);
  casement(rails,full);
  bridges(planks,rails,full);
  corridors(gallery,full);
  banks(earth,growth,full);
  screenFittings(hardware,full);
  const {lake,field}=pond(waterline,time,stone,full);
  const group=new Group();
  group.name='dicui-garden';
  group.add(lake);
  function layer(src:Surface,id:string,m:Material,cast:boolean,receive:boolean){
    const mesh=new Mesh(src.geometry(id,m===foliage),m);
    mesh.name=id;
    mesh.castShadow=cast&&full;mesh.receiveShadow=receive&&full;
    group.add(mesh);
  }
  layer(planks,'dicui-boards',timber,false,true);
  layer(rails,'dicui-bridges',weathered,true,true);
  layer(gallery,'dicui-arcades',land,false,false);
  layer(earth,'dicui-banks',land,false,false);
  layer(growth,'dicui-willows',foliage,false,false);
  layer(waterline,'dicui-young-lotus',weathered,false,true);
  const ornament=new Mesh(hardware.geometry('dicui-rings'),brass);
  ornament.name='dicui-rings';
  function mount(model:Group){return fitPavilion(model,ornament,time,stone,shadow);}
  function dispose(){
    for(const mesh of group.children)if(mesh instanceof Mesh)mesh.geometry.dispose();
    ornament.geometry.dispose();
    for(const item of [leaves,stone,shadow,field,foliage,weathered,land,timber,brass,lake.material])item.dispose();
  }
  return {group,mount,dispose,time};
}
