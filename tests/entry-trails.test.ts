import * as T from 'three';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshBVH} from 'three-mesh-bvh';
import {expect,it} from 'vitest';
import layout from '../public/scene-manifest.json';
import {placements} from '../config/urban-instances-fast.json';
import {entryTrails} from '../src/scene/entryTrails';
import {walkingLines} from '../src/scene/walkingLines';
import {showRockery} from '../src/scene/rockery';
import {gateGeometry} from '../src/scene/gateGeometry';
import {fitCourtJoinery,fitGateScreens} from '../src/scene/gateScreens';
import {estateSetting} from '../src/scene/estateSetting';
import {sight,walkLine,wrap} from '../src/scene/walkLine';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const down=new T.Vector3(0,-1,0);
const ground=/^Urban_Clipped_Garden_Earth|^(Mobile_)?(landscape|Terrain)|^Sunwen.*(path|road|terrain|paving|_stone|grass)/i;

async function model(file:string,filter?:RegExp){
 const root=new T.Group();
 const doc=await io.read('public/models/'+file+'.glb');
 for(const node of doc.getRoot().listNodes()){
   if(filter&&!filter.test(node.getName()))continue;
   for(const primitive of node.getMesh()?.listPrimitives()??[]){
     const g=new T.BufferGeometry();
     for(const key of ['POSITION','NORMAL']){
       const a=primitive.getAttribute(key);
       if(a)g.setAttribute(key.toLowerCase(),new T.BufferAttribute(a.getArray()!.slice(),3));
     }
     const index=primitive.getIndices();
     if(index)g.setIndex(new T.BufferAttribute(index.getArray()!.slice(),1));
     const name=primitive.getMaterial()?.getName();
     if(file.endsWith('/daguanyuan_gate')&&(name==='wood'||name==='latticewood'))fitGateScreens(g,name==='latticewood');
     if(file.endsWith('/longcuian'))fitCourtJoinery(g,node.getName(),name??'');
     g.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()));
     const m=new T.Mesh(g);m.name=node.getName();root.add(m);
   }
 }
 return root;
}

function trees(root:T.Group){
 const objects:{name:string;bvh:MeshBVH;box:T.Box3}[]=[];
 root.updateMatrixWorld(true);
 root.traverseVisible(m=>{
   if(!(m instanceof T.Mesh)||/contact|shade/.test(m.name))return;
   const g=m.geometry.clone().applyMatrix4(m.matrixWorld);
   const bvh=new MeshBVH(g);
   objects.push({name:m.name,bvh,box:bvh.getBoundingBox(new T.Box3())});
 });
 return objects;
}
const streets=await model('urban-context',/^Urban_paving_paving/);
const street=placements.paving.find(row=>row[2]>450)!;
streets.position.fromArray(street);
streets.scale.fromArray(street,4);
const grounds=await Promise.all(['overview-shell-fast','overview-fast-accents','sunwen-landscape-fast'].map(async id=>trees(await model(id,ground))));

async function sceneGeometry(id:string,low:boolean){
 const p=new T.Vector3(...layout.places.find(l=>l.id===id)!.position);
 const world=await model('sunwen-fast/'+id);
 const detail=await model((low?'places-low':'places')+'/'+id);
 detail.position.copy(p);world.add(detail);
 if(id==='qujingtongyou'){
   showRockery(detail,'detail',low);
   // Replace the painted overview ridge with the runtime limestone pass.
   const g=new T.PlaneGeometry(1,1).translate(0,0,p.z);
   const mat=new T.MeshBasicMaterial();mat.name='limestone';
   const batch=new T.BatchedMesh(1,4,6,mat);
   batch.addInstance(batch.addGeometry(g));batch.userData.batchPlaceIds=[null];
   const root=new T.Group();root.add(batch);
   showRockery(root,'overview',low);
   batch.removeFromParent();world.add(root);
 }else{
   if(id==='daguanyuan_gate'){
     world.add(streets.clone());
     const screen=new T.Mesh(gateGeometry(low).geometry);
     screen.position.copy(p);world.add(screen);
   }
   const setting=estateSetting(id,low,false)!;
   setting.root.position.copy(p);
   world.add(setting.root);
   let faces=0,draws=0;
   setting.root.traverse(m=>{
     if(m instanceof T.Mesh){
       draws++;faces+=(m.geometry.index??m.geometry.attributes.position).count/3;
     }
   });
   expect(draws).toBeLessThanOrEqual(5);
   expect(faces).toBeLessThan(low?18500:21000);
   const r=trees(world);setting.dispose();
   return [...r,...grounds.flat()];
 }
 return [...trees(world),...grounds.flat().filter(m=>!m.name.includes('limestone'))];
}

it('has a measured path for every place with no immediate jump in view angle',()=>{
 expect(Object.keys(walkingLines).sort()).toEqual(layout.places.map(p=>p.id).sort());
 for(const points of Object.values(entryTrails)){
   const {nodes,length}=walkLine(points);
   expect(length).toBeGreaterThan(15);
   for(const [i,b] of nodes.slice(1).entries()){
     const a=nodes[i],radians=Math.hypot(wrap(b.pan-a.pan),b.pitch-a.pitch);
     expect(radians*180/Math.PI*1.72/(b.at-a.at),b.name).toBeLessThan(36);
   }
 }
});

// Check the interpolated camera, not only the labelled stops. At most
// eight centimetres between samples, with a 36 cm shoulder footprint.
for(const low of [false,true])it.each(Object.keys(entryTrails))('entry path clears the model, '+(low?'low':'high')+' · %s',async id=>{
 const world=await sceneGeometry(id,low);
 const ray=new T.Ray();
 function trace(p:T.Vector3,dir:T.Vector3,far:number){
   ray.set(p,dir);
   let hit:string|undefined;
   for(const {name,box,bvh} of world){
     if(!ray.intersectsBox(box))continue;
     const q=bvh.raycastFirst(ray,T.DoubleSide,0,far);
     if(q){hit=name;far=q.distance}
   }
   return {hit,far};
 }
 const route=walkLine(entryTrails[id]);
 const samples=Math.ceil(route.length/.08);
 const eye=new T.Vector3(),from=new T.Vector3(),direction=new T.Vector3();
 const warnings=new Set<string>();
 for(let j=0;j<=samples;j++){
   const {x,y,z,pan,pitch,station}=sight(route,{distance:route.length*j/samples,turn:0,tilt:0});
   eye.set(x,y,z);
   const floor=trace(eye,down,1.79);
   if(!floor.hit||floor.far<1.26)warnings.add(station.name+' floor '+floor.hit);
   direction.set(Math.sin(pan)*Math.cos(pitch),Math.sin(pitch),-Math.cos(pan)*Math.cos(pitch));
   const view=trace(eye,direction,1.35);
   if(view.hit)warnings.add(station.name+' gaze '+view.hit);
   for(let k=0;k<12;k++){
     const a=k*Math.PI/6;
     direction.set(Math.cos(a),0,Math.sin(a));
     from.set(x+.18*direction.x,y+.2,z+.18*direction.z);
     const head=trace(from,down,1.38);
     if(head.hit)warnings.add(station.name+' shoulder '+head.hit);
     for(const drop of [0,.61,1.14]){
       const q=trace(from.set(x,y-drop,z),direction,.26);
       if(q.hit)warnings.add(station.name+' brush '+q.hit);
     }
   }
 }
 expect([...warnings]).toEqual([]);
},15000);
