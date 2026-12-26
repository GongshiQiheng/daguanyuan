import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {GLTFLoader} from 'three-stdlib';
import {Mesh,MeshStandardMaterial,type Object3D} from 'three';
import {it,expect} from 'vitest';
import {deliveryScope} from '../src/loading/firstDelivery';
import {DownloadQueue} from '../src/loading/assetDelivery';
import {courtAssets,courtyardDoorURL} from '../src/scene/courtAssets';
import {setURL} from '../src/repertory/resources';
import {prepareSetPose} from '../src/repertory/setPose';
import {advance,emptyProgress} from '../src/fate/save';
import {threadProgram} from '../src/fate/program';
import type {Repertory} from '../src/repertory/data';
import delivery from '../config/runtime-delivery.json';
import playhouses from '../config/playhouses.json';

const castPath='models/playhouses/court/gate.glb',original='models/playhouses/gate.glb';
const sha=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
const canon=(id:string)=>JSON.parse(readFileSync('data/canon/'+id+'.json','utf8'));
const book:Repertory={...canon('repertory'),fiction:canon('repertory-variations')};
const first={...emptyProgress(),seen:true};
const runs=[first,advance(first,'shut'),advance(first,'open'),advance(first,'ask'),advance({...advance(first,'shut'),seen:true})]
  .map(page=>threadProgram(book,page,null).run);
const roles=['gate_left','gate_right','bolt'];

it('uses only the small door for the garden, including stage reservations and alternate shots',()=>{
  const bytes=readFileSync('public/'+castPath);
  expect(delivery.entries[castPath]).toEqual({bytes:bytes.length,sha256:sha(bytes)});
  expect(bytes.length).toBeLessThan(76000);
  expect(sha(readFileSync('public/'+original))).toBe(playhouses.sets.gate.sha256);
  expect(setURL('gate')).toBe(import.meta.env.BASE_URL+original);
  expect(courtyardDoorURL).toBe(import.meta.env.BASE_URL+castPath);
  expect(deliveryScope(castPath)).toBe('cast');
  const release=new DownloadQueue(2).reserveModel(castPath);
  expect(release).toBeTypeOf('function');
  release!();
  for(const {scores,shots} of runs)scores.forEach((score,i)=>{
    const urls=courtAssets(score,shots[i]);
    expect(urls.filter(s=>s.includes('/playhouses/'))).toEqual([courtyardDoorURL]);
  });
});

function trace(root:Object3D){
  root.updateMatrixWorld(true);
  const shapes:unknown[]=[];
  for(const name of roles)root.getObjectByName(name)!.traverse(n=>{
    const mesh=n instanceof Mesh?n:null;
    const material=mesh?.material as MeshStandardMaterial;
    const geometry=mesh?.geometry;
    const attr=(data:ArrayBufferView)=>sha(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
    shapes.push([n.name,n.userData,n.matrixWorld.toArray(),n.visible,geometry&&[
      material.name,material.roughness,material.metalness,material.color.toArray(),
      attr(geometry.index!.array),Object.keys(geometry.attributes).sort().map(k=>[k,attr(geometry.attributes[k].array)]),
    ]]);
  });
  return shapes;
}

it('preserves both pivots, the sliding bolt, all decoded surfaces and reverse scrubbing',async()=>{
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  async function open(path:string){
    const model=await io.read('public/'+path);
    for(const ext of model.getRoot().listExtensionsUsed())ext.dispose();
    const buffer=new Uint8Array(await io.writeBinary(model));
    return (await new GLTFLoader().parseAsync(buffer.buffer,'')).scene;
  }
  const full=await open(original),small=await open(castPath);
  expect(small.children.map(n=>n.name)).toEqual(roles);
  expect(trace(small)).toEqual(trace(full));
  const pose=prepareSetPose(small),reference=prepareSetPose(full);
  const marks=(root:Object3D)=>roles.map(name=>{
    const part=root.getObjectByName(name)!;
    return [part.visible,part.position.toArray(),part.quaternion.toArray()];
  });
  let moved=false,unlocked=false;
  for(const {scores} of runs)for(const score of scores)for(const t of [0,.3,.65,1,.4,0]){
    pose(score,t);reference(score,t);
    expect(marks(small)).toEqual(marks(full));
    moved||=Math.abs(small.getObjectByName('gate_left')!.rotation.y)>.15;
    unlocked||=!small.getObjectByName('bolt')!.visible;
  }
  expect(moved&&unlocked).toBe(true);
});
