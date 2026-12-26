import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {NodeIO,type Node as ModelNode} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {expect,it} from 'vitest';
import * as T from 'three';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';
import type {Manifest} from '../src/data/types';
import {arrangeSilks} from '../src/scene/chamberSilk';
import {walkInterior} from '../src/scene/WalkInterior';
import {detailModel,finishModel} from '../src/loading/assetDelivery';
import {bambooCarving,bambooSoil} from '../src/scene/BambooWindows';
import {courtGarden} from '../src/scene/courtGarden';
import {fitCourtJoinery} from '../src/scene/gateScreens';
import {curvedPetals} from '../src/scene/courtPetals';
import {wornStones} from '../src/scene/courtStones';
import {courtyardTrails} from '../src/scene/courtyardTrails';
import {lodgeSetting} from '../src/scene/lodge';
import {scrollHolder,studyObjects} from '../src/scene/studyObjects';
import {fitStudio,fitStudy} from '../src/scene/studyScale';
import {trimGarden} from '../src/scene/trimGarden';
import {botanicalForm,seasonalPlants} from '../src/scene/seasonPlanting';
import {sight,walkLine,wrap} from '../src/scene/walkLine';
import {waterLevel,waterShape} from '../src/scene/waterGeometry';

const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const vec=(xyz:number[])=>v().fromArray(xyz);
const halls=['xiaoxiangguan','yihongyuan','qiushuangzhai','hengwuyuan','daoxiangcun','nuanxiangwu'];
const common=new Map<string,ModelNode[]>();
async function load(file:string,cache=false){
  if(common.has(file))return common.get(file)!;
  const roots=(await io.read('public/'+file)).getRoot().listScenes()[0].listChildren();
  if(cache)common.set(file,roots);
  return roots;
}

async function garden(id:string,compact:boolean){
  const place=manifest.places.find(p=>p.id===id)!;
  const world=new T.Group(),court=new T.Group(),shell=new T.Group();
  world.add(court);court.position.copy(vec(place.position));
  const surface=new T.MeshBasicMaterial({side:T.DoubleSide});
  const cleanup:(()=>void)[]=[()=>surface.dispose()];
  function add(parent:T.Object3D,name:string,geometry:T.BufferGeometry){
    const mesh=new T.Mesh(geometry,surface);
    mesh.name=name;parent.add(mesh);
    cleanup.push(()=>geometry.dispose());
    return mesh;
  }
  function attach(parent:T.Object3D,node:ModelNode,ornaments=false){
    for(const p of node.getMesh()?.listPrimitives()??[]){
      const g=new T.BufferGeometry(),idx=p.getIndices();
      g.setAttribute('position',new T.BufferAttribute(p.getAttribute('POSITION')!.getArray()!.slice(),3));
      if(idx)g.setIndex(new T.BufferAttribute(idx.getArray()!.slice(),1));
      const role=p.getMaterial()?.getName()??'';
      if(parent===shell)fitCourtJoinery(g,node.getName(),role);
      const rounded=ornaments&&role==='garden_edge'?wornStones(g):
        ornaments&&/^sunwen_(white|iris|pink)$/.test(role)?curvedPetals(g):null;
      const m=add(parent,node.getName(),rounded??g);
      m.userData.water=/water/i.test(role);
      m.matrixAutoUpdate=false;m.matrix.fromArray(node.getWorldMatrix());
    }
    for(const child of node.listChildren())attach(parent,child,ornaments);
  }
  // Use the actual site split, including Xiaoxiang's late bamboo canopy.
  const path=detailModel(compact?place.mobileModel!:place.model),finish=finishModel(path);
  for(const node of await load(path))attach(shell,node);
  trimGarden(shell,id);
  cleanup.push(arrangeSilks(shell,id,compact));
  const study=id==='qiushuangzhai'&&fitStudy(shell)?studyObjects():
    id==='nuanxiangwu'&&fitStudio(shell)?scrollHolder():null;
  if(study){court.add(study.root);cleanup.push(study.dispose)}
  court.add(shell);
  if(finish){
    const canopy=new T.Group();
    const scene=(await io.read('public/'+finish)).getRoot().listScenes()[0];
    canopy.userData=scene.getExtras();
    for(const node of scene.listChildren())attach(canopy,node);
    trimGarden(canopy,id);
    court.add(canopy);
  }
  if(id==='xiaoxiangguan'||id==='hengwuyuan')add(court,'garden-border',courtGarden(id,compact));
  if(id==='xiaoxiangguan'){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(bambooCarving().points,3));
    add(court,'bamboo-carving',g);add(court,'bamboo-soil',bambooSoil());
  }
  const lining=walkInterior(id,false)!;
  court.add(lining.root);cleanup.push(lining.dispose);
  const winter=lodgeSetting(id,compact);
  if(winter){court.add(winter.root);cleanup.push(winter.dispose)}
  // Check both the first architectural layer and its detailed replacement.
  // They occupy the same footprint once the structure has loaded.
  for(const file of ['overview-fast','sunwen-landscape-fast','sunwen-architecture-fast']){
    for(const node of await load('models/'+file+'.glb',true)){
      const owner=node.getExtras().placeId;
      if(!owner||owner===id&&file!=='overview-fast')attach(world,node);
    }
  }
  for(const node of await load('models/sunwen-fast/'+id+'.glb'))attach(world,node,true);
  const pond=new T.ShapeGeometry(waterShape(manifest.lake)).rotateX(-Math.PI/2).translate(0,waterLevel,0);
  add(world,'garden-lake',pond).userData.water=true;
  // Nearby ferns and flower beds are separate instanced models in World.
  const lane=new T.Box3().setFromPoints(courtyardTrails[id].flatMap(p=>[vec(p.eye),vec(p.aim)]));
  // The eight crown meshes fit inside a 3.8 m horizontal radius at unit
  // scale. The large trees and bank grass are outside all six corridors.
  for(const p of [...(manifest.vegetation??[]),...(manifest.groundCover??[])]){
    const radius=typeof p.scale==='number'?.12*p.scale:3.8*Math.max(...p.scale);
    if(lane.distanceToPoint(vec(p.position).setY(lane.min.y))<=radius+.4)
      throw Error('Check new planting at '+p.position);
  }
  for(const season of ['spring','autumn','winter'] as const){
    for(const p of seasonalPlants(manifest,season)){
      if(lane.distanceToPoint(vec(p.position))>5)continue;
      const tree=add(world,p.kind,botanicalForm(p.kind,p.placeId===id&&(!compact||p.kind!=='seedpod')));
      tree.position.copy(vec(p.position));tree.scale.setScalar(p.scale);tree.rotation.y=p.rotation;
    }
  }
  for(const plant of [...(manifest.understory??[]),...(manifest.sunwenPlanting??[])]){
    const pos=vec(plant.position);
    if(lane.distanceToPoint(pos)>5)continue;
    const kind='species' in plant?'fern-'+plant.species:plant.kind;
    const bed=new T.Group();
    bed.position.copy(pos);bed.scale.setScalar(plant.scale);bed.rotation.y=plant.rotation;
    for(const node of await load('models/vegetation/'+kind+'.glb',true))attach(bed,node,true);
    world.add(bed);
  }
  world.updateMatrixWorld(true);
  const meshes:T.Mesh[]=[],water:T.Mesh[]=[];
  world.traverseVisible(node=>{
    if(!(node instanceof T.Mesh)||node.name==='walk-contacts')return;
    const g:T.BufferGeometry=node.geometry;
    if(g.index?.count===0)return;
    g.boundsTree=new MeshBVH(g);
    for(const mat of Array.isArray(node.material)?node.material:[node.material])mat.side=T.DoubleSide;
    node.raycast=acceleratedRaycast;
    meshes.push(node);
    if(node.userData.water)water.push(node);
  });
  const solids=meshes.map(m=>({m,bounds:new T.Box3().setFromObject(m),inv:m.matrixWorld.clone().invert()}));
  const shade=lining.root.getObjectByName('walk-contacts');
  return {meshes,solids,water,shade,dispose(){for(const f of cleanup)f()}};
}

const walkProps=['harvest-bench','reading-desk','study-rollers','unfinished-study','tea-joinery','tea-vessels','tea-contact','silk-lantern'];

it('mounts only in the six halls and releases the books, screens and other fittings',()=>{
  for(const elsewhere of ['ouxiangxie','longcuian','luxuean'])expect(walkInterior(elsewhere,false)).toBeNull();
  for(const night of [false,true]){
    const props:string[]=[];
    for(const hall of halls){
      const room=walkInterior(hall,night)!;
      const resources=new Set<T.BufferGeometry|T.Material|T.Texture>();
      const patches=room.root.getObjectsByProperty('name','walk-contacts');
      expect(patches.length).toBe(hall==='hengwuyuan'?0:1);
      room.root.traverse(m=>{
        if(!(m instanceof T.Mesh))return;
        if(walkProps.includes(m.name))props.push(m.name);
        if(m.name==='walk-contacts'){
          expect(m.material.transparent).toBe(true);
          expect(m.material.depthWrite).toBe(false);
          expect(m.geometry.index.count).toBeLessThan(12000);
        }
        resources.add(m.geometry);
        resources.add(m.material);
        if(m.material.map)resources.add(m.material.map);
      });
      expect(resources.size).toBeGreaterThan(4);
      let disposed=0;
      for(const item of resources)item.addEventListener('dispose',()=>{disposed++});
      room.dispose();
      expect(disposed).toBe(resources.size);
    }
    expect(props.sort()).toEqual([...walkProps].sort());
  }
});

// Match the full footprint to an actual floor, desktop or bench. The
// floorboards have open 4 mm seams, so sample either side of a gap too.
function checkShades(id:string,{meshes,shade}:Awaited<ReturnType<typeof garden>>){
  if(id==='hengwuyuan'){
    expect(shade).toBeUndefined();
    return;
  }
  if(!(shade instanceof T.Mesh))throw Error('Missing contact shadows in '+id);
  const {position,color}=shade.geometry.attributes;
  const ray=new T.Raycaster(v(),v(0,-1,0),.0002,.011);
  for(let i=0;i<position.count;i++){
    if(color.getW(i)<.05)continue;
    const p=v().fromBufferAttribute(position,i).applyMatrix4(shade.matrixWorld);
    const supported=[[0,0],[.005,0],[-.005,0],[0,.005],[0,-.005]].some(([dx,dz])=>{
      ray.ray.origin.set(p.x+dx,p.y,p.z+dz);
      return ray.intersectObjects(meshes,false).length>0;
    });
    if(!supported)throw Error('Floating contact shadow '+id+' '+p.toArray().join(','));
  }
}

function checkProps({solids}:Awaited<ReturnType<typeof garden>>){
  for(const {m,bounds} of solids){
    if(!walkProps.includes(m.name))continue;
    for(const {m:other,bounds:box,inv} of solids){
      if(walkProps.includes(other.name)||!bounds.intersectsBox(box))continue;
      const relative=inv.clone().multiply(m.matrixWorld);
      if(other.geometry.boundsTree!.intersectsGeometry(m.geometry,relative))
        throw Error(m.name+' crosses '+other.name);
    }
  }
}

it('keeps the six paths at walking scale and paces turns through the doorways',()=>{
  expect(Object.keys(courtyardTrails).sort()).toEqual([...halls].sort());
  for(const id of halls){
    const points=courtyardTrails[id],{length,nodes}=walkLine(points);
    expect(points.length).toBeGreaterThanOrEqual(6);
    expect(points.length).toBeLessThanOrEqual(12);
    expect(length).toBeGreaterThanOrEqual(12);
    expect(length).toBeLessThanOrEqual(32);
    for(const [i,b] of nodes.entries()){
      expect(b.name).toMatch(/^[\u3400-\u9fff]{2,6}$/u);
      if(!i)continue;
      const a=nodes[i-1],step=b.at-a.at;
      expect(step).toBeGreaterThan(.45);
      expect(Math.abs(b.eye[1]-a.eye[1])/step).toBeLessThan(.28);
      expect(Math.abs(wrap(b.pan-a.pan))/step).toBeLessThan(.36);
    }
  }
});

it.each(halls)('keeps the body, unassisted view and ground clear in both versions of %s',async id=>{
  const points=courtyardTrails[id],track=walkLine(points);
  const ray=new T.Raycaster();
  ray.firstHitOnly=true;
  for(const compact of [false,true]){
    const set=await garden(id,compact);
    try{
      checkProps(set);
      checkShades(id,set);
      for(let i=1;i<points.length;i++){
        const a=track.nodes[i-1],b=track.nodes[i];
        const start=vec(a.eye).distanceTo(vec(points[i-1].aim)),end=vec(b.eye).distanceTo(vec(points[i].aim));
        const frames=Math.ceil((b.at-a.at)/.051);
        for(let j=0;j<=frames;j++){
          const t=j/frames,distance=a.at+(b.at-a.at)*t;
          const {x,y,z,pan,pitch}=sight(track,{distance,turn:0,tilt:0});
          const eye=v(x,y,z),where=[id,compact?'low':'high',distance.toFixed(3)].join(' ');
          // Eye height follows the stairs smoothly. The lowest 20 cm
          // include the step itself or a raised wooden sill.
          // The two feet must find paving too, even around the flower beds.
          for(const dx of [-.174,.174]){
            ray.set(v(x+dx*Math.cos(pan),y,z+dx*Math.sin(pan)),v(0,-1,0));ray.far=2.2;
            const step=ray.intersectObjects(set.meshes,false)[0];
            if(!step||step.distance<1.37||step.distance>1.775||ray.intersectObjects(set.water,false).length)
              throw Error('Unstable step '+where+' '+dx);
          }
          ray.set(eye,v(0,-1,0));ray.far=2.2;
          const floor=ray.intersectObjects(set.meshes,false)[0];
          if(!floor||floor.distance<1.39||floor.distance>1.73)
            throw Error('Missing footing or unexpected rise '+where+' '+floor?.object.name);
          if(ray.intersectObjects(set.water,false).length)throw Error('Crossing water '+where);
          // Leave room to look straight back as well as to either side.
          const body=new T.Box3(v(x-.245,y-1.374,z-.245),v(x+.245,y+.271,z+.245));
          const head=new T.Sphere(eye,.41);
          for(const {m,bounds,inv} of set.solids){
            const tree=m.geometry.boundsTree!;
            if(bounds.intersectsBox(body)&&tree.intersectsBox(body,inv)||
              bounds.intersectsSphere(head)&&tree.intersectsSphere(head.clone().applyMatrix4(inv)))
              throw Error('Narrow passage '+where+' '+m.name);
          }
          const forward=v(Math.sin(pan)*Math.cos(pitch),Math.sin(pitch),-Math.cos(pan)*Math.cos(pitch));
          ray.set(eye,forward);
          ray.far=Math.max(2,start+(end-start)*t);
          const obstacle=ray.intersectObjects(set.meshes,false)[0];
          if(obstacle)throw Error('Blocked view '+where+' '+obstacle.object.name);
        }
      }
    }finally{set.dispose()}
  }
},15000);
