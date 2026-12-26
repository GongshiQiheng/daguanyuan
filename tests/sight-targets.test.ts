/// <reference types="node" />
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {expect,it} from 'vitest';
import {shots} from '../data/canon/garden-shots.json';
import {sights} from '../data/canon/garden-sights.json';
import type {Manifest} from '../src/data/types';
import {walkingFov} from '../src/journey/viewfinder';
import {detailModel,finishModel} from '../src/loading/assetDelivery';
import {arrangeSilks} from '../src/scene/chamberSilk';
import {courtGarden} from '../src/scene/courtGarden';
import {estateSetting} from '../src/scene/estateSetting';
import {gateGeometry} from '../src/scene/gateGeometry';
import {pathLamps} from '../src/scene/Lamplight';
import {lanternWork} from '../src/scene/lanternWork';
import {lodgeSetting} from '../src/scene/lodge';
import {finishMaterials} from '../src/scene/materials';
import {rockGeometry,screenOrigin,showRockery} from '../src/scene/rockery';
import {sightTargets} from '../src/scene/sightTargets';
import {placementFor} from '../src/scene/sitePlacements';
import {scrollHolder,studyObjects} from '../src/scene/studyObjects';
import {fitStudio,fitStudy} from '../src/scene/studyScale';
import {trimGarden} from '../src/scene/trimGarden';
import {walkingLines} from '../src/scene/walkingLines';
import {walkInterior} from '../src/scene/WalkInterior';
import {sight,walkLine,wrap} from '../src/scene/walkLine';
import {walkPavilionSetting} from '../src/scene/walkPavilionSetting';
import {waterLevel,waterShape} from '../src/scene/waterGeometry';

const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

it('suggests the same season and light as each linked scene',()=>{
  for(const {placeId,sceneId,beatId} of sights){
    const shot=shots.find(s=>s.sceneId===sceneId&&s.beatId===beatId&&s.placeId===placeId)!;
    const {season,night}=placementFor(shot);
    expect(sightTargets[placeId],placeId).toMatchObject({season,night});
  }
});

it('places every sight on its walking line within a short look of the initial heading',()=>{
  expect(Object.keys(sightTargets).sort()).toEqual(Object.keys(walkingLines).sort());
  for(const [id,{distance,aim,radius}] of Object.entries(sightTargets)){
    const line=walkLine(walkingLines[id]);
    expect(distance,id).toBeGreaterThanOrEqual(0);
    expect(distance,id).toBeLessThanOrEqual(line.length);
    expect(radius,id).toBeGreaterThanOrEqual(1.2);
    expect(radius,id).toBeLessThanOrEqual(2.2);
    const q=sight(line,{distance,turn:0,tilt:0}),d=vec(...aim).sub(vec(q.x,q.y,q.z));
    const turn=wrap(Math.atan2(d.x,-d.z)-q.pan),tilt=Math.atan2(d.y,Math.hypot(d.x,d.z))-q.pitch;
    // The crane crosses the original eye line at the water's edge.
    if(id!=='aojingxiguan')expect(Math.hypot(turn,tilt),id).toBeGreaterThan(.1);
    expect(Math.hypot(turn,tilt),id).toBeLessThan(.6);
  }
});

// Match the visitor's model tier and the scene's joinery and desk adjustments.
// The overview's near architecture is replaced when entering the courtyard.
async function model(path:string,overview=false){
  const root=new T.Group();
  const modelRoot=(await io.read('public/'+path)).getRoot();
  root.userData=modelRoot.listScenes()[0].getExtras();
  for(const node of modelRoot.listNodes()){
    const data=node.getExtras();
    if(overview&&(data.placeId||data.architecturalId||node.getParentNode()?.getExtras().placeId))continue;
    for(const p of node.getMesh()?.listPrimitives()??[]){
      const g=new T.BufferGeometry(),index=p.getIndices();
      for(const key of ['POSITION','NORMAL']){
        const a=p.getAttribute(key);
        if(a)g.setAttribute(key.toLowerCase(),new T.BufferAttribute(a.getArray()!.slice(),3));
      }
      if(index)g.setIndex(new T.BufferAttribute(index.getArray()!.slice(),1));
      const mat=new T.MeshBasicMaterial({name:p.getMaterial()?.getName()??''});
      mat.userData.deliveryPigment=overview;
      const mesh=new T.Mesh(g,mat);
      mesh.name=T.PropertyBinding.sanitizeNodeName(node.getName());
      mesh.matrixAutoUpdate=false;mesh.matrix.fromArray(node.getWorldMatrix());
      root.add(mesh);
    }
  }
  finishMaterials(root);
  return root;
}
const overview=await Promise.all(['overview-shell-fast','overview-fast-accents','sunwen-landscape-fast']
  .map(file=>model('models/'+file+'.glb',true)));
async function stage(id:string,low:boolean){
  const place=manifest.places.find(p=>p.id===id)!;
  const {night,season,aim}=sightTargets[id],winter=season==='winter';
  const world=await model('models/sunwen-fast/'+id+'.glb'),court=new T.Group();
  const core=detailModel(low?place.mobileModel!:place.model),finish=finishModel(core);
  const shell=await model(core);
  court.position.set(...place.position);court.add(shell);world.add(court);
  if(finish){
    const canopy=await model(finish);
    trimGarden(canopy,id);
    court.add(canopy);
  }
  trimGarden(shell,id);
  const cleanup=[arrangeSilks(shell,id,low)];
  const study=id==='qiushuangzhai'&&fitStudy(shell)?studyObjects():
    id==='nuanxiangwu'&&fitStudio(shell)?scrollHolder():null;
  for(const set of [study,walkInterior(id,night),estateSetting(id,low,night),
    walkPavilionSetting(id,low,winter,night),winter&&lodgeSetting(id,low)]){
    if(set){court.add(set.root);cleanup.push(set.dispose)}
  }
  if(['xiaoxiangguan','hengwuyuan','aojingxiguan','dicuiting'].includes(id))court.add(new T.Mesh(courtGarden(id,low)));
  if(id==='daguanyuan_gate')court.add(new T.Mesh(gateGeometry(low).geometry));
  for(const [x,y,z] of pathLamps(manifest.pathNodes)){
    if(Math.hypot(aim[0]-x,aim[2]-z)>18)continue;
    for(const [kind,g] of Object.entries(lanternWork())){
      const lamp=new T.Mesh(g);lamp.name='lamp-'+kind;lamp.position.set(x+2,y,z);world.add(lamp);
    }
  }
  if(id==='qujingtongyou'){
    cleanup.push(showRockery(shell,'detail',low));
    const arch=new T.Mesh(rockGeometry('overview',low));
    arch.name='stone-arch';arch.position.set(...screenOrigin);world.add(arch);
  }
  if(id==='aojingxiguan'){
    const water=new T.Mesh(new T.ShapeGeometry(waterShape(manifest.lake)).rotateX(-Math.PI/2));
    water.name='pond';water.position.y=waterLevel;world.add(water);
  }
  return {world,dispose(){for(const release of cleanup)release()}};
}

const surfaces:Record<string,RegExp>={
  daguanyuan_gate:/lamp-paper/,daguanlou:/daguanlou.*_wood/,longcuian:/tea-vessels/,
  xiaoxiangguan:/interior-joinery/,yihongyuan:/woven-damask/,hengwuyuan:/silk-lantern/,
  daoxiangcun:/lodge-branches/,nuanxiangwu:/unfinished-study/,ouxiangxie:/tea-vessels/,
  tubishanzhuang:/tubishanzhuang.*_wood/,luxuean:/檐下与室内木作/,
};

const trees=new WeakMap<T.Mesh,MeshBVH>();
for(const low of [false,true])it.each(Object.keys(sightTargets))('visible over the capture interval · '+(low?'low':'high')+' · %s',async id=>{
  const {world,dispose}=await stage(id,low);
  const {distance,radius,aim}=sightTargets[id],target=vec(...aim),line=walkLine(walkingLines[id]);
  const eye=(distance:number)=>{
    const {x,y,z}=sight(line,{distance,turn:0,tilt:0});
    return vec(x,y,z);
  };
  // Check every 8 cm including both ends, not just the suggested station.
  const steps=Math.ceil(radius/.08),samples:{at:number;origin:T.Vector3}[]=[];
  for(let i=-steps;i<=steps;i++){
    const at=Math.min(line.length,distance+i*radius/steps);
    samples.push({at,origin:eye(at)});
    if(at===line.length)break;
  }
  const from=eye(distance),span=new T.Box3().setFromPoints([target,...samples.map(s=>s.origin)]);
  if(id==='dicuiting')span.expandByPoint(vec(-31,2.23,60.46));
  if(id==='aojingxiguan')span.expandByPoint(vec(target.x,waterLevel,target.z));
  span.expandByScalar(.5);
  const obstacles:{name:string;tree:MeshBVH}[]=[];
  for(const root of [...overview,world]){
    root.updateMatrixWorld(true);
    root.traverseVisible(node=>{
      if(!(node instanceof T.Mesh)||/shade|contact/.test(node.name)||node.geometry.index?.count===0)return;
      if(id==='qujingtongyou'&&node.material.name==='limestone')return;
      if(!span.intersectsBox(new T.Box3().setFromObject(node)))return;
      let tree=trees.get(node);
      if(!tree){
        tree=new MeshBVH(node.geometry.clone().applyMatrix4(node.matrixWorld));
        trees.set(node,tree);
      }
      obstacles.push({name:node.name,tree});
    });
  }
  function trace(origin:T.Vector3,point:T.Vector3,beyond=.1){
    const ray=new T.Ray(origin,point.clone().sub(origin).normalize());
    const length=origin.distanceTo(point);
    let far=length+beyond,name='';
    for(const o of obstacles){
      const hit=o.tree.raycastFirst(ray,T.DoubleSide,0,far);
      if(hit){far=hit.distance;name=o.name}
    }
    return {name,gap:length-far};
  }
  try{
    for(const {at,origin} of samples){
      const hit=trace(origin,target);
      expect(hit.gap,at+' m · '+hit.name).toBeLessThan(.025);
    }
    // Four sights frame an opening, a pair of objects or a moving subject.
    if(id==='qujingtongyou')expect(trace(target,target.clone().add(vec(0,.5,0))).name).toBe('stone-arch');
    else if(id==='qiushuangzhai'){
      for(const dx of [-.305,.305])expect(trace(from,target.clone().add(vec(dx,-.107,0))).name).toBe('autumn-study');
    }else if(id==='aojingxiguan')expect(trace(target,vec(target.x,waterLevel,target.z)).name).toBe('pond');
    else if(id==='dicuiting'){
      const sash=vec(-31,2.23,60.46);
      expect(trace(from,sash,.2).name).toBe('pavilion-shutter');
      expect(sash.sub(from).angleTo(target.sub(from))).toBeLessThan(.3);
    }else expect(trace(from,target).name).toMatch(surfaces[id]);
    if(id==='nuanxiangwu'){
      // Both ends of the open painting must fit the narrow portrait frame.
      const aspect=360/800,camera=new T.PerspectiveCamera(walkingFov(aspect),aspect,.045,2400);
      camera.position.copy(from);camera.lookAt(target);camera.updateMatrixWorld(true);
      const frame=new T.Box3().setFromObject(world.getObjectByName('study-rollers')!);
      frame.applyMatrix4(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse));
      expect(Math.max(-frame.min.x,frame.max.x)).toBeLessThan(1);
    }
  }finally{dispose()}
});
