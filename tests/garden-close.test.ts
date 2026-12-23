import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,BoxGeometry,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {bambooCarving,bambooSoil,frontBeds} from '../src/scene/BambooWindows';
import {curvedPetals} from '../src/scene/courtPetals';
import {wornStones} from '../src/scene/courtStones';
import {finishMaterials} from '../src/scene/materials';

it('sets the front soil below the roots and feathers the edges below ground, clear of the path',()=>{
 const source=JSON.parse(readFileSync('config/sunwen.landscape.json','utf8')).beds;
 for(const [i,bed] of frontBeds.entries()){
  const {center,radii,angle}=source.find((row:{id:string})=>row.id==='xiaoxiangguan-bed-'+i);
  expect(bed).toEqual([expect.closeTo(center[0]+101,4),expect.closeTo(-center[1]-62,4),...radii,angle]);
 }
 const soil=bambooSoil(),pos=soil.getAttribute('position'),norm=soil.getAttribute('normal');
 let clearance=Infinity,minimum=Infinity,maximum=-Infinity;
 for(let i=0;i<pos.count;i++){
  clearance=Math.min(clearance,Math.abs(pos.getX(i)));
  minimum=Math.min(minimum,pos.getY(i));maximum=Math.max(maximum,pos.getY(i));
 }
 expect(soil.getIndex()!.count/3).toBe(4*48*13);
 expect(norm.array.every(Number.isFinite)).toBe(true);
 expect(norm.getY(0)).toBeGreaterThan(.99);
 expect(clearance).toBeGreaterThan(2.15);
 expect(minimum).toBeLessThan(.08);
 expect(maximum).toBeGreaterThan(.17);expect(maximum).toBeLessThan(.18);
 soil.dispose();
});

it('keeps the raised eave, open gateway and drawn plaque after compression',async()=>{
 const draco=createRequire(import.meta.url)('draco3dgltf');
 const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
 const root=(await io.read('public/models/overview-fast.glb')).getRoot();
 const tower=root.listNodes().filter(n=>n.getName().includes('daguanlou')).flatMap(n=>n.getMesh()?.listPrimitives()??[]);
 const points=(role:string)=>{
  const p=tower.find(p=>p.getMaterial()?.getName()===role)!.getAttribute('POSITION')!;
  return Array.from({length:p.getCount()},(_,i)=>p.getElement(i,[]));
 };
 const front=points('goldroof').filter(([,y,z])=>Math.abs(z-4.575)<.02&&y>14);
 const center=front.find(([x])=>Math.abs(x)<.02)![1];
 expect(front).toHaveLength(11);
 for(const side of [-1,1]){
  const tip=front.find(([x])=>Math.abs(x-side*13.9)<.02)![1];
  expect(tip-center).toBeCloseTo(.54,1);
 }
 const bases=points('stone').filter(([,y,z])=>Math.abs(y-.43)<.02&&Math.abs(z-26.35)<.02);
 expect(bases.map(([x])=>Math.round(x)).sort((a,b)=>a-b)).toEqual([-37,-14,14,37]);
 const lettering=points('gold').filter(([x,y,z])=>Math.abs(x)<2.1&&Math.abs(y-4.54)<.53&&Math.abs(z-6.715)<.012);
 expect(lettering.length).toBeGreaterThan(140);
});

it('keeps the ornamental relief inside both delivered bamboo frames',()=>{
 const {points,colors}=bambooCarving();
 expect(points.length).toBeGreaterThan(4000);
 expect(points.length%9).toBe(0);
 expect(colors.length).toBe(points.length);
 expect(colors.every(v=>v>=0&&v<=1)).toBe(true);
 for(let i=0;i<points.length;i+=3){
  expect(Math.abs(Math.abs(points[i])-4.4)).toBeLessThan(1.32);
  expect(Math.abs(points[i+1]-2.425)).toBeLessThan(1.14);
  expect(points[i+2]).toBeGreaterThan(-3.487);
 }
});

it('rounds each authored bed stone once without displacing the flower beds',async()=>{
 const draco=createRequire(import.meta.url)('draco3dgltf');
 const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
   .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
 for(const [id,count] of Object.entries({daguanlou:454,daoxiangcun:112,hengwuyuan:165,qiushuangzhai:243,xiaoxiangguan:231,yihongyuan:128})){
  const root=(await io.read('public/models/sunwen-fast/'+id+'.glb')).getRoot();
  const p=root.listMeshes().flatMap(m=>m.listPrimitives()).find(q=>q.getMaterial()?.getName()==='garden_edge')!;
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
  g.setIndex(new BufferAttribute(p.getIndices()!.getArray()!,1));
  const rounded=wornStones(g)!;
  expect(rounded.userData.wornStones).toBe(count);
  expect(rounded.getIndex()!.count).toBe(count*64*3);
  rounded.computeBoundingBox();g.computeBoundingBox();
  expect(g.boundingBox!.expandByScalar(.095).containsBox(rounded.boundingBox!)).toBe(true);
  if(id==='xiaoxiangguan'){
   const white=root.listMeshes().flatMap(m=>m.listPrimitives()).find(q=>q.getMaterial()?.getName()==='sunwen_white')!;
   const bed=new BufferGeometry();
   bed.setAttribute('position',new BufferAttribute(white.getAttribute('POSITION')!.getArray()!,3));
   bed.setIndex(new BufferAttribute(white.getIndices()!.getArray()!,1));
   const petals=curvedPetals(bed)!;
   expect(petals.userData.courtPetals).toBe(1386);
   expect(petals.hasAttribute('uv')).toBe(false);
  }
 }
 expect(wornStones(new BoxGeometry())).toBeNull();
});

it('resolves original leaf and flower fans, preserving UVs and rejecting unrelated shapes',async()=>{
 const draco=createRequire(import.meta.url)('draco3dgltf');
 const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
   .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
 const samples:Record<string,Record<string,number>>={
  'places/fast/xiaoxiangguan':{leaf:1584,leafdark:2112},
  'vegetation/orchid':{sunwen_white:24},
  'vegetation/iris':{sunwen_iris:24},
  'vegetation/lotus':{sunwen_lotus:16,sunwen_pink_light:8},
  'vegetation/peony':{sunwen_pink:48,sunwen_pink_light:36},
 };
 for(const [model,expected] of Object.entries(samples)){
  const root=(await io.read('public/models/'+model+'.glb')).getRoot();
  const seen:Record<string,number>={};
  for(const p of root.listMeshes().flatMap(m=>m.listPrimitives())){
   const name=p.getMaterial()!.getName();
   if(!expected[name])continue;
   const g=new BufferGeometry();
   g.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
   g.setAttribute('uv',new BufferAttribute(p.getAttribute('TEXCOORD_0')!.getArray()!,2));
   g.setIndex(new BufferAttribute(p.getIndices()!.getArray()!,1));
   const foliage=name.startsWith('leaf');
   const refined=curvedPetals(g,foliage)!;
   seen[name]=refined.userData.courtPetals;
   expect(refined.getIndex()!.count).toBe(expected[name]*20*3);
   expect(g.getIndex()!.count).toBe(expected[name]*4*3);
   for(const key of ['color','position','normal','uv'])expect(refined.getAttribute(key).array.every(Number.isFinite)).toBe(true);
   const normal=refined.getAttribute('normal'),dir=new Vector3();
   let minimum=1;
   for(let i=0;i<normal.count;i++)minimum=Math.min(minimum,dir.fromBufferAttribute(normal,i).length());
   expect(minimum).toBeGreaterThan(.99);
   if(foliage){
    const mat=new MeshStandardMaterial({name});
    mat.userData=p.getMaterial()!.getExtras();
    const mesh=new Mesh(g,mat);
    finishMaterials(mesh);
    finishMaterials(mesh);
    expect(mesh.geometry.getIndex()!.count).toBe(refined.getIndex()!.count);
    expect(mat.vertexColors).toBe(true);
   }
  }
  expect(seen).toEqual(expected);
 }
 expect(curvedPetals(new BoxGeometry())).toBeNull();
});
