import {expect,it,vi} from 'vitest';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import manifest from '../public/scene-manifest.json';
import type {Manifest} from '../src/data/types';
import {walkingFov} from '../src/journey/viewfinder';
import {courtGarden} from '../src/scene/courtGarden';
import {sightTargets} from '../src/scene/sightTargets';
import {sightWildlife} from '../src/scene/sightWildlifeModel';
import {sight,walkLine} from '../src/scene/walkLine';
import {walkPavilionSetting} from '../src/scene/walkPavilionSetting';
import {watersideTrails} from '../src/scene/watersideTrails';
import {waterLevel,waterShape} from '../src/scene/waterGeometry';

vi.mock('../src/repertory/director',()=>{throw Error('Wildlife must not start the theatre')});
vi.mock('../src/repertory/poseActor',()=>{throw Error('Wildlife must not load the cast')});

const data=manifest as unknown as Manifest;
const sites=['dicuiting','aojingxiguan'];
const water=new MeshBVH(new T.ShapeGeometry(waterShape(data.lake)).rotateX(-Math.PI/2).translate(0,waterLevel,0));
function walkingView(id:string){
  const mark=sightTargets[id],line=walkLine(watersideTrails[id]);
  const {x,y,z,pan,pitch}=sight(line,{distance:mark.distance,turn:0,tilt:0});
  const eye=new T.Vector3(x,y,z);
  const cameras=[390/844,1458/820].map(aspect=>{
    const camera=new T.PerspectiveCamera(walkingFov(aspect),aspect,.045,2400);
    camera.position.copy(eye);camera.lookAt(...mark.aim);camera.updateMatrixWorld();
    return camera;
  });
  const straight=cameras[0].clone();
  straight.lookAt(x+Math.sin(pan)*Math.cos(pitch),y+Math.sin(pitch),z-Math.cos(pan)*Math.cos(pitch));
  straight.updateMatrixWorld();
  return {eye,cameras,straight};
}

function obstacles(id:string,low:boolean){
  const place=data.places.find(p=>p.id===id)!;
  const trees=[new MeshBVH(courtGarden(id,low).translate(...place.position))];
  const room=walkPavilionSetting(id,low,false,false)!;
  room.root.updateMatrixWorld(true);
  room.root.traverse(m=>{
    if(m instanceof T.Mesh){
      trees.push(new MeshBVH(m.geometry.clone().applyMatrix4(m.matrixWorld).translate(...place.position)));
    }
  });
  room.dispose();
  return trees;
}

it.each(sites)('keeps the whole flight clear of screens, reeds, water and the walking line at %s',id=>{
  const {eye,cameras,straight}=walkingView(id),butterflies=id==='dicuiting';
  const points=watersideTrails[id].map(p=>new T.Vector3(...p.eye));
  const lane=points.slice(1).map((p,i)=>new T.Line3(points[i],p));
  const ray=new T.Ray(),temp=new T.Vector3(),down=new T.Vector3(0,-1,0);
  const box=new T.Box3(),orb=new T.Sphere(new T.Vector3(),butterflies?.16:1.43);
  for(const low of [true,false]){
    const model=sightWildlife(id,low)!,trees=obstacles(id,low);
    const subjects=model.root.children.filter(m=>m instanceof T.Group);
    expect(subjects).toHaveLength(butterflies?2:1);
    const previous=subjects.map(m=>m.position.clone());
    let strikes=0,blocked=0,dry=0,empty=0,frame=0,speed=0,lowest=Infinity,apart=Infinity,clearance=Infinity;
    const steps=300;
    for(let i=0;i<=steps;i++){
      model.pose(i*model.period/steps,low);
      model.root.updateMatrixWorld(true);
      if(butterflies)apart=Math.min(apart,subjects[0].position.distanceTo(subjects[1].position));
      // Even before turning to the outlined frame, a phone visitor should
      // see the crane or at least one butterfly beckoning at the last stop.
      if(!subjects.some(o=>{
        temp.copy(o.position).project(straight);
        return Math.max(Math.abs(temp.x),Math.abs(temp.y))<.9&&temp.z<1;
      }))empty++;
      for(const [j,subject] of subjects.entries()){
        const p=subject.position;
        speed=Math.max(speed,p.distanceTo(previous[j])*steps/model.period);
        previous[j].copy(p);
        for(const seg of lane)clearance=Math.min(clearance,seg.closestPointToPoint(p,true,temp).distanceTo(p));
        for(const camera of cameras){
          temp.copy(p).project(camera);
          frame=Math.max(frame,Math.abs(temp.x),Math.abs(temp.y));
        }
        orb.center.copy(p);
        ray.set(eye,temp.copy(p).sub(eye).normalize());
        for(const tree of trees){
          if(tree.intersectsSphere(orb))strikes++;
          if(tree.raycastFirst(ray,T.DoubleSide,0,eye.distanceTo(p)))blocked++;
        }
        box.setFromObject(subject,true);
        lowest=Math.min(lowest,box.min.y-waterLevel);
        if(!butterflies){
          for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z]){
            ray.set(temp.set(x,p.y,z),down);
            if(!water.raycastFirst(ray,T.DoubleSide))dry++;
          }
        }
      }
    }
    expect({strikes,blocked,dry,empty}).toEqual({strikes:0,blocked:0,dry:0,empty:0});
    expect(clearance).toBeGreaterThan(1.2);
    expect(frame).toBeLessThan(.9);
    if(butterflies)expect(apart).toBeGreaterThan(.32);
    expect(lowest).toBeGreaterThan(.25);
    expect(speed).toBeLessThan(butterflies?1.8:2.7);
    for(const tree of trees)tree.geometry.dispose();
    model.dispose();
  }
});

it.each(sites)('joins poses and wing motion continuously, including the water silhouette at %s',id=>{
  const model=sightWildlife(id)!;
  function sample(seconds:number){
    model.pose(seconds);model.root.updateMatrixWorld(true);
    const result:number[]=[];
    model.root.traverse(o=>{
      result.push(...o.matrixWorld.elements);
      if(o instanceof T.Mesh&&o.geometry.attributes.position.usage===T.DynamicDrawUsage){
        result.push(...o.geometry.attributes.position.array);
      }
    });
    return result;
  }
  const delta=1e-5,first=sample(0),end=sample(model.period);
  const left=sample(model.period-delta),right=sample(delta);
  expect(first).toEqual(end);
  expect(Math.max(...first.map((v,i)=>Math.abs(2*v-left[i]-right[i])))).toBeLessThan(.00002);
  expect(sample(model.period/8)).not.toEqual(first);
  model.dispose();
});

it('keeps the crown and bill in view at rest and places the reflected body on open water',()=>{
  const id='aojingxiguan',model=sightWildlife(id)!,{eye,cameras}=walkingView(id);
  const bird=model.root.children[0],mirror=model.root.children[1] as T.Mesh;
  const head=bird.getObjectByName('crane-neck')!;
  const crown=new T.Vector3(.469,.153,0).applyMatrix4(head.matrixWorld);
  const bill=new T.Vector3(.69,.1,0).applyMatrix4(head.matrixWorld);
  const wings=['crane-upper-wing','crane-primaries'].flatMap(name=>bird.getObjectsByProperty('name',name));
  const aim=new T.Raycaster(eye,crown.clone().sub(eye).normalize(),0,eye.distanceTo(crown));
  expect(aim.intersectObjects(wings,false)).toHaveLength(0);
  for(const camera of cameras){
    const a=crown.clone().project(camera),b=bill.clone().project(camera);
    expect(Math.abs(a.x-b.x)*camera.aspect).toBeGreaterThan(.017);
  }
  const image=bird.position.clone().setY(2*waterLevel-bird.position.y);
  const p=eye.clone().lerp(image,(eye.y-waterLevel)/(eye.y-image.y));
  expect(p.z).toBeGreaterThan(-95.66);
  expect(water.raycastFirst(new T.Ray(p.clone().setY(1),new T.Vector3(0,-1,0)),T.DoubleSide)).toBeTruthy();
  expect(mirror.material).toMatchObject({transparent:true,depthWrite:false,forceSinglePass:true});
  const before=mirror.geometry.attributes.position.array.slice();
  model.pose(.37,true);
  expect(mirror.geometry.attributes.position.array).not.toEqual(before);
  model.dispose();
});

it('limits draw cost, shares the wing tiles, and releases every local resource once',()=>{
  expect(sightWildlife('yihongyuan')).toBeNull();
  for(const id of sites)for(const low of [true,false]){
    const model=sightWildlife(id,low)!;
    const resources=new Set<T.Material|T.BufferGeometry|T.Texture>();
    let draws=0,triangles=0;
    model.root.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      draws++;triangles+=(o.geometry.index??o.geometry.attributes.position).count/3;
      resources.add(o.geometry);resources.add(o.material);
      if(o.material.map)resources.add(o.material.map);
    });
    const butterfly=id==='dicuiting';
    expect(draws).toBeLessThanOrEqual(butterfly?6:9);
    expect(triangles).toBeLessThan(butterfly?2000:low?12000:28000);
    const maps=[...resources].filter(o=>o instanceof T.DataTexture);
    expect(maps).toHaveLength(butterfly?2:0);
    for(const tile of maps)expect(tile.image.width).toBe(low?64:128);
    const cleanup=[...resources].map(r=>vi.spyOn(r,'dispose'));
    model.dispose();
    for(const spy of cleanup)expect(spy).toHaveBeenCalledTimes(1);
  }
});
