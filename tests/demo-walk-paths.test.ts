import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {Box3,DoubleSide,Group,Line3,Mesh,PerspectiveCamera,Ray,Sphere,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {GLTFLoader} from 'three-stdlib';
import {makeCourt} from '../src/demo/court/garden';
import {makeHill} from '../src/demo/hill/hill';
import {pavilionGarden} from '../src/demo/pool/garden';
import {story,type Place} from '../src/demo/journey';
import {inReach} from '../src/demo/walk/album';
import {paths,walkAt,walkLength,walkStops} from '../src/demo/walk/paths';
import {finishSet} from '../src/repertory/finishSet';

const sites:Place[]=['gate','pavilion','peach'];
const v=(a:number[])=>new Vector3().fromArray(a);
const down=new Vector3(0,-1,0);
type Part={name:string;tree:MeshBVH;soft:boolean};

async function loadStage(place:'gate'|'pavilion'){
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const doc=await io.read('public/models/playhouses/'+place+'.glb');
  for(const ext of doc.getRoot().listExtensionsUsed())if(ext.extensionName==='KHR_draco_mesh_compression')ext.dispose();
  const bytes=await io.writeBinary(doc);
  return (await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'')).scene;
}

const sources={gate:await loadStage('gate'),pavilion:await loadStage('pavilion')};
afterAll(()=>{
  for(const group of Object.values(sources))group.traverse(o=>{
    if(o instanceof Mesh){o.geometry.dispose();o.material.dispose();}
  });
});

// Probe the final posed triangles, including their moving-parent matrices.
// Neither the source GLB nor the on-screen buffers are re-indexed by the BVH.
function scene(place:Place,full:boolean){
  const root=new Group(),parts:Part[]=[];
  const release:Array<()=>void>=[];
  if(place==='peach'){
    const hill=makeHill(full);
    root.add(hill.get('back'));
    release.push(hill.dispose);
  }else{
    const {model,dispose}=finishSet(sources[place],place==='gate');
    root.add(model);
    if(place==='gate'){
      const gate=makeCourt(true,full);
      gate.mount(model);root.add(gate.overlays);
      model.getObjectByName('gate_left')!.rotation.y=.921*1.41;
      model.getObjectByName('gate_right')!.rotation.y=-.921*1.41;
      model.getObjectByName('bolt')!.visible=false;
      release.push(gate.dispose);
    }else{
      const pool=pavilionGarden(full);
      root.add(pool.group);
      release.push(pool.mount(model),pool.dispose);
      model.getObjectByName('shutter')!.rotation.x=-.81*1.3;
    }
    release.push(dispose);
  }
  root.updateMatrixWorld(true);
  root.traverseVisible(o=>{
    if(!(o instanceof Mesh)||o.name==='lamp-halo')return;
    const copy=o.geometry.clone().applyMatrix4(o.matrixWorld);
    const soft=/willow|sprays|foliage|meadow|flowers|lotus/.test(o.name);
    parts.push({name:o.name,tree:new MeshBVH(copy),soft});
    release.push(()=>copy.dispose());
  });
  return {parts,dispose:()=>release.forEach(fn=>fn())};
}

function first(parts:Part[],ray:Ray,far=60){
  let distance=far,name='';
  for(const part of parts){
    const hit=part.tree.raycastFirst(ray,DoubleSide,.001,distance);
    if(hit&&hit.distance<distance){distance=hit.distance;name=part.name;}
  }
  return {distance,name};
}

describe.each(sites)('walk through %s',place=>{
  it('follows the same arc in either direction without stalling at bends or snapping the view',()=>{
    const stops=walkStops(place);
    expect(stops.length).toBe(paths[place].length);
    expect(walkLength(place)).toBeGreaterThan(place==='peach'?9:14);
    expect(walkAt(place,-1).eye).toEqual(paths[place][0].eye);
    expect(walkAt(place,2).aim).toEqual(paths[place].at(-1)!.aim);
    for(let i=stops.length-1;i>=0;i--){
      const stop=paths[place][i],pose=walkAt(place,stops[i]);
      expect(stop.name).toBeTruthy();
      expect(v(pose.eye).distanceTo(v(stop.eye))).toBeLessThan(.00001);
      expect(v(pose.aim).distanceTo(v(stop.aim))).toBeLessThan(.00001);
    }
    const n=1024,unit=walkLength(place)/n;
    let previous=walkAt(place,0),speedError=0,turn=0;
    for(let i=1;i<=n;i++){
      const pose=walkAt(place,i/n);
      speedError=Math.max(speedError,Math.abs(v(pose.eye).distanceTo(v(previous.eye))/unit-1));
      const a=v(previous.aim).sub(v(previous.eye)),b=v(pose.aim).sub(v(pose.eye));
      turn=Math.max(turn,a.angleTo(b)/unit);
      previous=pose;
    }
    expect(speedError).toBeLessThan(.015);
    expect(turn).toBeLessThan(1.08);
  });

  describe.each([true,false])('full %s',full=>{
    let set:ReturnType<typeof scene>;
    beforeAll(()=>{set=scene(place,full);});
    afterAll(()=>set.dispose());

    it('carries the player across the threshold, to the open window or beside the mound',()=>{
      function sees(u:number,target:number[],name:string){
        const {eye,aim}=walkAt(place,u);
        const camera=new PerspectiveCamera(52,16/9,.032,85);
        camera.position.fromArray(eye);camera.lookAt(...aim);camera.updateMatrixWorld();
        const projected=v(target).project(camera);
        expect(Math.max(Math.abs(projected.x),Math.abs(projected.y)),name).toBeLessThan(.66);
        const ray=new Ray(v(eye),v(target).sub(v(eye)).normalize());
        expect(first(set.parts,ray).name).toBe(name);
      }
      if(place==='gate'){
        expect(walkAt(place,0).eye[2]).toBeGreaterThan(3);
        expect(walkAt(place,1).eye[2]).toBeLessThan(-3);
        sees(.308,[.024,1.35,-5.098],'set-paper');
        const threshold=v(walkAt(place,.477).eye);
        expect(Math.abs(threshold.z)).toBeLessThan(.06);
        expect(first(set.parts,new Ray(threshold,down)).name).toBe('set-cedar');
      }else if(place==='pavilion'){
        expect(walkAt(place,0).eye[2]).toBeLessThan(-8);
        sees(.755,[1.82,0,3.483],'dicui-boards');
        sees(.755,[.17,-.288,4.773],'dicui-pool');
        sees(.808,[.49,1.35,8.133],'dicui-arcades');
      }else{
        sees(.923,[1.466,.727,-1.448],'fallen-flowers');
        sees(.982,[1.166,.29,-1.791],'peach-grove');
        expect(v(walkAt(place,1).eye).distanceTo(new Vector3(1.11,.3,-1.77))).toBeLessThan(1.5);
      }
    });

    it('keeps both feet over paving or earth and clears trunks, door leaves, rails and low foliage',()=>{
      const floor=set.parts.filter(p=>['set-masonry','set-cedar','dicui-boards','dicui-arcades','peach-grove'].includes(p.name));
      const axis=new Line3(),bounds=new Box3(),head=new Sphere(new Vector3(),.15);
      const step=walkLength(place)/768;
      const feet=[[0,0],[.124,0],[-.124,0],[0,.124],[0,-.124]];
      // The deck has real 4 mm joints. Admit these only if the adjacent
      // board lies within a centimetre and has the same support height.
      const shifts=[[0,0],[.009,0],[-.009,0],[0,.009],[0,-.009]];
      for(let i=0;i<=768;i++){
        const u=i/768,{eye,aim}=walkAt(place,u);
        const p=v(eye);
        for(const [x,z] of feet){
          const supported=shifts.some(([a,b])=>{
            const ray=new Ray(new Vector3(p.x+x+a,p.y,p.z+z+b),down);
            const h=first(floor,ray,1.8).distance;
            return h>=1.24&&h<1.67&&p.y-h>-.024&&p.y-h<.119;
          });
          if(!supported)throw Error('No ground at '+u+' near '+x+','+z);
        }
        axis.start.copy(p).setY(.323);axis.end.copy(p);
        // At most half a sample to the next probe. Include that distance
        // in the 19 cm body radius and leave slack for the moving fronds.
        const radius=.19+step/2;
        bounds.setFromPoints([axis.start,axis.end]).expandByScalar(radius);
        head.center.copy(p);
        for(const part of set.parts){
          const blocked=part.soft?part.tree.intersectsSphere(head):part.tree.shapecast({
            intersectsBounds:box=>bounds.intersectsBox(box),
            intersectsTriangle:triangle=>triangle.closestPointToSegment(axis)<radius,
          });
          if(blocked)throw Error(part.name+' intersects the walk at '+u);
        }
        const center=first(set.parts,new Ray(p,v(aim).sub(p).normalize()));
        if(center.distance<.68||!center.name)throw Error('Obstructed or empty view at '+u+' by '+center.name);
      }
    });

    it('frames all album subjects in the 52° lens and keeps them visible across their capture intervals',()=>{
      const targets=story.rambles[place].targets;
      expect(targets.length).toBe(3);
      for(const [key,,u,target] of targets){
        const pose=walkAt(place,u);
        const camera=new PerspectiveCamera(52,16/9,.038,85);
        camera.position.fromArray(pose.eye);camera.lookAt(...pose.aim);camera.updateMatrixWorld();
        const screen=v(target).project(camera);
        expect(Math.abs(screen.x),key).toBeLessThan(.41);
        expect(Math.abs(screen.y),key).toBeLessThan(.41);
        expect(screen.z,key).toBeLessThan(1);
        for(let i=-50;i<=50;i++){
          const t=u+i/1000;
          if(t<0||t>1||!inReach(t,u))continue;
          const eye=v(walkAt(place,t).eye),dir=v(target).sub(eye);
          const dist=dir.length(),hit=first(set.parts,new Ray(eye,dir.normalize()));
          if(hit.distance<dist-.032)throw Error(hit.name+' hides '+key+' at '+t);
          if(i===0)expect(Math.abs(hit.distance-dist),key).toBeLessThan(.032);
        }
      }
    });
  });
});
