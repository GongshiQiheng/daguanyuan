import {createRequire} from 'node:module';
import {NodeIO,type Primitive} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {it,expect,vi} from 'vitest';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import manifest from '../public/scene-manifest.json';
import type {Manifest} from '../src/data/types';
import {watersideTrails} from '../src/scene/watersideTrails';
import {sight,walkLine} from '../src/scene/walkLine';
import {bankFeet} from '../src/scene/GardenBanks';
import {seasonalPlants} from '../src/scene/seasonPlanting';
import {courtGarden} from '../src/scene/courtGarden';
import {walkPavilionSetting} from '../src/scene/walkPavilionSetting';
import {fitGardenFragments} from '../src/scene/gardenFragments';
import {finishMaterials} from '../src/scene/materials';
import {shelterUniforms} from '../src/scene/gardenShelter';
import {pathLamps} from '../src/scene/Lamplight';
import {lanternWork} from '../src/scene/lanternWork';
import {completeGallery} from '../src/scene/gardenGallery';
import {terraceHill} from '../src/scene/gardenSlope';
import {waterLevel,waterShape} from '../src/scene/waterGeometry';

// The visitor shares the pavilion joinery with the performance, but a
// walk alone must never import the director, even through a prop.
vi.mock('../src/repertory/director',()=>{throw Error('Director loaded for an unoccupied pavilion')});

const data=manifest as unknown as Manifest;
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const common=await Promise.all(['overview-shell-fast','overview-fast-accents',
  'sunwen-architecture-fast','sunwen-landscape-fast'].map(name=>io.read('public/models/'+name+'.glb')));
const water=new MeshBVH(new T.ShapeGeometry(waterShape(data.lake)).rotateX(-Math.PI/2).translate(0,waterLevel,0));
const planted=[...bankFeet,...manifest.vegetation,...manifest.groundCover,...manifest.understory,
  ...manifest.sunwenPlanting,...seasonalPlants(data,'spring'),...seasonalPlants(data,'autumn'),...seasonalPlants(data,'winter')];

function geometry(p:Primitive){
  const g=new T.BufferGeometry();
  for(const key of ['POSITION','NORMAL']){
    const a=p.getAttribute(key);
    if(a)g.setAttribute(key.toLowerCase(),new T.BufferAttribute(a.getArray()!.slice(),3));
  }
  const index=p.getIndices();
  if(index)g.setIndex(new T.BufferAttribute(index.getArray()!.slice(),1));
  const role=p.getMaterial()?.getName();
  if(role==='Baked_Mobile_landscape')return completeGallery(g);
  if(role==='earth')return terraceHill(g);
  return g;
}

async function scene(id:string,low:boolean){
  const place=data.places.find(p=>p.id===id)!;
  const detail=await io.read('public/'+(low?place.mobileModel:place.model));
  const sector=await io.read('public/models/sunwen-fast/'+id+'.glb');
  const meshes:{name:string;tree:MeshBVH;bounds:T.Box3}[]=[];
  const range=new T.Box3().setFromPoints(watersideTrails[id].map(p=>new T.Vector3(...p.eye))).expandByScalar(6);
  function add(g:T.BufferGeometry,name:string){
    g.computeBoundingBox();
    if(g.boundingBox!.intersectsBox(range))meshes.push({name,tree:new MeshBVH(g),bounds:g.boundingBox!});
  }
  for(const doc of [...common,sector,detail]){
    for(const node of doc.getRoot().listNodes()){
      const tags=node.getExtras();
      const owner=tags.placeId??tags.architecturalId??node.getParentNode()?.getExtras().placeId;
      if(common.includes(doc)&&owner===id)continue;
      for(const p of node.getMesh()?.listPrimitives()??[]){
        const g=fitGardenFragments(geometry(p),T.PropertyBinding.sanitizeNodeName(node.getName()));
        g.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()));
        if(doc===detail)g.translate(...place.position);
        add(g,p.getMaterial()?.getName()??node.getName());
      }
    }
  }
  for(const [x,y,z] of pathLamps(data.pathNodes)){
    if(range.distanceToPoint(new T.Vector3(x+2,y,z))>3)continue;
    for(const g of Object.values(lanternWork()))add(g.translate(x+2,y,z),'lamp');
  }
  if(id==='aojingxiguan'||id==='dicuiting')add(courtGarden(id,low).translate(...place.position),'reeds');
  // In winter, WinterLodge supplies the same interior independently.
  const setting=walkPavilionSetting(id,low,false,false)!;
  setting.root.updateMatrixWorld(true);
  setting.root.traverse(o=>{
    if(o instanceof T.Mesh)add(o.geometry.clone().applyMatrix4(o.matrixWorld).translate(...place.position),o.name);
  });
  setting.dispose();
  return meshes;
}

it('keeps the lanes clear of planted trees, seasonal planting and shore rocks',()=>{
  expect(Object.keys(watersideTrails).sort()).toEqual(['aojingxiguan','dicuiting','luxuean','ouxiangxie','tubishanzhuang']);
  const roots=planted.map(p=>new T.Vector3().fromArray(p.position).setY(0));
  for(const path of Object.values(watersideTrails)){
    let clearance=Infinity;
    for(const [i,p] of path.entries()){
      expect(p.name).toMatch(/^[\p{Script=Han}]{2,6}$/u);
      if(!i)continue;
      const a=new T.Vector3(...path[i-1].eye).setY(0),b=new T.Vector3(...p.eye).setY(0);
      const lane=new T.Line3(a,b),closest=new T.Vector3();
      for(const root of roots)clearance=Math.min(clearance,root.distanceTo(lane.closestPointToPoint(root,true,closest)));
    }
    expect(clearance).toBeGreaterThan(2.5);
  }
});

it('binds the shelter uniforms for every ground program, including the bridge and stairs',()=>{
  for(const name of ['earth','Sunwen21_Root_Surface','paving','courtbase','bankstone','gardenstone',
    'garden_edge','limestone','Baked_Mobile_landscape']){
    const material=new T.MeshStandardMaterial({name});
    material.userData.deliveryPigment=true;
    const mesh=new T.Mesh(new T.BufferGeometry(),material);
    finishMaterials(mesh);
    const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shader,{} as T.WebGLRenderer);
    expect(shader.fragmentShader,name).toContain('vec2 shelterUV(vec2 point)');
    expect(shader.fragmentShader,name).toContain('shelterUV(seasonWorld.xz)');
    expect(shader.uniforms.gardenShelterMap).toBe(shelterUniforms.gardenShelterMap);
    expect(shader.uniforms.gardenLightSlope).toBe(shelterUniforms.gardenLightSlope);
    if(name==='bankstone')expect(material.roughness).toBeGreaterThan(.84);
    mesh.geometry.dispose();material.dispose();
  }
});

it('shares the lantern batch, filters the detached caps and leaves the decoded source reusable',()=>{
  const targets={
    landscape_lantern001:[1548,13902],
    Mobile_aojingxiguan_plants:[432,3],
    Mobile_landscape_paving:[33252,28986],
    Mobile_landscape_bankstone:[9666,9666],
  };
  const found:string[]=[];
  for(const doc of common)for(const node of doc.getRoot().listNodes()){
    const name=T.PropertyBinding.sanitizeNodeName(node.getName());
    if(!(name in targets)||!node.getMesh())continue;
    const [a,b]=targets[name as keyof typeof targets];
    const source=geometry(node.getMesh()!.listPrimitives()[0]),fitted=fitGardenFragments(source,name);
    expect(fitted).not.toBe(source);
    expect(source.index!.count).toBe(a);
    expect(fitted.index!.count,name).toBe(b);
    expect(fitGardenFragments(source,name)).toBe(fitted);
    expect(fitGardenFragments(fitted,name)).toBe(fitted);
    if(name==='Mobile_landscape_bankstone'){
      const p=source.attributes.position,q=fitted.attributes.position;
      let seated=0;
      for(let j=0;j<p.count;j++)if(p.getY(j)!==q.getY(j)){
        expect(p.getY(j)).toBeCloseTo(.109,2);
        expect(q.getY(j)).toBeLessThan(0);
        seated++;
      }
      expect(seated).toBe(46);
    }
    if(name.startsWith('landscape_lantern')){
      const tree=new MeshBVH(fitted);
      const lamps=new Set<string>();
      const point=(id:string)=>new T.Vector3(...data.pathNodes.find(p=>p.id===id)!.position);
      for(const {from,to} of data.pathEdges.filter(e=>e.kind==='gallery')){
        const a=point(from),b=point(to),dx=b.x-a.x,dz=b.z-a.z;
        const length=Math.hypot(dx,dz),bays=Math.max(2,Math.floor(length/3));
        for(let j=0;j<bays+Number(to==='ouright-3');j++)for(const s of [-1,1]){
          const x=a.x+dx*j/bays-s*.64*dz/length,z=a.z+dz*j/bays+s*.64*dx/length;
          const probe=new T.Ray(new T.Vector3(x,3.41,z-.297),new T.Vector3(0,0,1));
          const hit=tree.raycastFirst(probe,T.DoubleSide,0,.6);
          expect(hit?.distance,from+' '+j+' '+s).toBeLessThan(.23);
          lamps.add(x+','+z);
        }
      }
      expect(lamps.size).toBe(44);
    }
    found.push(name);
    source.dispose();fitted.dispose();
  }
  expect(found.sort()).toEqual(Object.keys(targets).sort());
});

it('limits the mounted set to the active visit and leaves the winter room to WinterLodge',()=>{
  expect(walkPavilionSetting('daguanlou',false,false,false)).toBeNull();
  for(const id of Object.keys(watersideTrails))for(const low of [false,true])for(const winter of [false,true]){
    const set=walkPavilionSetting(id,low,winter,winter)!;
    let triangles=0,draws=0;
    set.root.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const g:T.BufferGeometry=o.geometry;
      triangles+=(g.index?.count??g.attributes.position.count)/3;
      draws++;
    });
    expect(draws,id).toBeLessThanOrEqual(5);
    expect(triangles,id).toBeLessThan(low?18000:24000);
    expect(!!set.root.getObjectByName('lodge-joinery')).toBe(id==='luxuean'&&!winter);
    if(id==='luxuean'){
      const map=set.glazing?.map;
      expect(map?.image.width).toBe(256);
      expect(map?.image.height).toBe(256);
    }
    set.dispose();
  }
});

const floor=/^(?:paving|cutstone|stone|darkwood|floorwood|wood|earth|Baked_Mobile_landscape)$/;
const cases=Object.keys(watersideTrails).flatMap(id=>[true,false].map(low=>({id,low})));
it.each(cases)('walks on solid ground with clear body and forward view · $id · low=$low',async({id,low})=>{
  const path=watersideTrails[id],line=walkLine(path),meshes=await scene(id,low);
  expect(line.length).toBeGreaterThan(12);
  expect(line.length).toBeLessThan(32);
  const identity=new T.Matrix4(),downAxis=new T.Vector3(0,-1,0);
  let overWater=0,lowest=Infinity,highest=0,turnRate=0,nearest=Infinity;
  for(let k=1;k<path.length;k++){
    const a=line.nodes[k-1],span=line.nodes[k].at-a.at;
    const steps=Math.ceil(span/.032);
    const start=new T.Vector3(...path[k-1].eye).distanceTo(new T.Vector3(...path[k-1].aim));
    const end=new T.Vector3(...path[k].eye).distanceTo(new T.Vector3(...path[k].aim));
    let previous:T.Vector3|undefined;
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      const {x,y,z,pan,pitch}=sight(line,{distance:a.at+span*t,turn:0,tilt:0});
      const eye=new T.Vector3(x,y,z),down=new T.Ray(eye,downAxis);
      const direction=new T.Vector3(Math.cos(pitch)*Math.sin(pan),Math.sin(pitch),-Math.cos(pitch)*Math.cos(pan));
      if(previous)turnRate=Math.max(turnRate,previous.angleTo(direction)*steps/span);
      previous=direction;
      const forward=new T.Ray(eye,direction);
      const focus=start+(end-start)*t;
      nearest=Math.min(nearest,focus);
      let height=Infinity;
      const body=new T.Box3(new T.Vector3(x-.245,y-1.374,z-.245),new T.Vector3(x+.245,y+.271,z+.245));
      const head=new T.Sphere(eye,.41);
      for(const {bounds,tree,name} of meshes){
        if(bounds.distanceToPoint(eye)>focus)continue;
        if(forward.intersectsBox(bounds)){
          const hit=tree.raycastFirst(forward,T.DoubleSide,.001,focus);
          if(hit)throw new Error(path[k].name+' blocked by '+name+' at '+hit.point.toArray());
        }
        if(down.intersectsBox(bounds)){
          const h=tree.raycastFirst(down,T.DoubleSide,0,1.8);
          if(h&&h.distance<1.39)throw new Error('Unexpected obstacle '+name+' at '+h.point.toArray());
          if(h&&floor.test(name)&&Math.abs(h.face!.normal.y)>.67)height=Math.min(height,h.distance);
        }
        if((bounds.intersectsBox(body)&&tree.intersectsBox(body,identity))||
          (bounds.intersectsSphere(head)&&tree.intersectsSphere(head))){
          throw new Error('Narrow passage by '+name+' at '+eye.toArray());
        }
      }
      lowest=Math.min(lowest,height);
      highest=Math.max(highest,height);
      if(water.raycastFirst(down,T.DoubleSide)){
        if(y-height<waterLevel+.5)throw new Error('Missing bridge at '+eye.toArray());
        overWater++;
      }
    }
  }
  expect(overWater>0).toBe(['dicuiting','ouxiangxie'].includes(id));
  expect(lowest).toBeGreaterThan(1.41);
  expect(highest).toBeLessThan(1.74);
  expect(nearest).toBeGreaterThan(2);
  expect(T.MathUtils.radToDeg(turnRate)).toBeLessThan(20);
});
