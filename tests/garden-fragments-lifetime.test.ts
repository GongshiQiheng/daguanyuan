/// <reference types="node" />
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,Float32BufferAttribute,Group,Mesh,PropertyBinding} from 'three';
import {expect,it,vi} from 'vitest';
import {DetailResources} from '../src/scene/detailResources';
import {fitGardenFragments} from '../src/scene/gardenFragments';
import {finishMaterials} from '../src/scene/materials';

const reed='luxuean_bamboo001';
function reeds(){
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute([0,0,8, 0,1,8, 1,1,8, 3,0,8, 3,1,8, 4,1,8],3));
  return g.setIndex([0,1,2,3,4,5]);
}

it('keeps shared source attributes independent and can refit after either object is disposed',()=>{
  const source=reeds(),sibling=new BufferGeometry();
  sibling.setAttribute('position',source.attributes.position);
  sibling.setIndex(source.index);
  const raw=Array.from(source.attributes.position.array);
  const fitted=fitGardenFragments(source,reed);
  expect(fitted.index?.count).toBe(3);
  expect(fitted.attributes.position.array).not.toBe(sibling.attributes.position.array);
  expect(fitted.index).not.toBe(sibling.index);
  const free=vi.fn(),other=vi.fn();
  fitted.addEventListener('dispose',free);
  sibling.addEventListener('dispose',other);
  fitted.dispose();
  const second=fitGardenFragments(source,reed);
  expect(second).not.toBe(fitted);
  const next=vi.fn();
  second.addEventListener('dispose',next);
  source.dispose();source.dispose();
  expect(free).toHaveBeenCalledTimes(1);
  expect(next).toHaveBeenCalledTimes(1);
  expect(other).not.toHaveBeenCalled();
  expect(Array.from(sibling.attributes.position.array)).toEqual(raw);
  expect(sibling.index?.count).toBe(6);
  const third=fitGardenFragments(source,reed);
  expect(third).not.toBe(second);
  expect(fitGardenFragments(source,reed)).toBe(third);
  source.dispose();sibling.dispose();
});

it('never gives unmodified geometry a second disposal path',()=>{
  const g=reeds(),free=vi.fn();
  g.translate(9,0,0);
  g.addEventListener('dispose',free);
  expect(fitGardenFragments(g,reed)).toBe(g);
  g.dispose();
  expect(free).toHaveBeenCalledTimes(1);
});

// Exercise the real GLB names and geometry. DetailResources holds the decoded
// source while the renderer mounts a fitted clone, including on a cache hit.
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
it.each(['places','places-low'])('evicts every fitted reed once with the source in %s',async tier=>{
  const url='models/'+tier+'/luxuean.glb';
  const scene=new Group(),cache=new DetailResources(()=>{});
  const doc=await io.read('public/'+url);
  for(const node of doc.getRoot().listNodes()){
    const name=PropertyBinding.sanitizeNodeName(node.getName());
    if(!name.includes('luxuean'))continue;
    for(const p of node.getMesh()?.listPrimitives()??[]){
      const g=new BufferGeometry(),index=p.getIndices();
      g.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
      if(index)g.setIndex(new BufferAttribute(index.getArray()!,1));
      const mesh=new Mesh(g);mesh.name=name;scene.add(mesh);
    }
  }
  const mount=()=>{
    const view=scene.clone(true);
    finishMaterials(view);
    return view.children.map(o=>(o as Mesh).geometry);
  };
  const leave=cache.retain(url,scene,1),first=mount(),second=mount();
  const released=first.flatMap((g,i)=>{
    const original=(scene.children[i] as Mesh).geometry;
    expect(second[i]).toBe(g);
    if(g===original)return [];
    expect(g.index!.count).toBeLessThan(original.index!.count);
    const spy=vi.fn();g.addEventListener('dispose',spy);
    return [spy];
  });
  expect(released.length).toBeGreaterThan(0);
  leave();await Promise.resolve();
  for(const spy of released)expect(spy).not.toHaveBeenCalled();
  const again=cache.retain(url,scene,1);
  mount().forEach((g,i)=>expect(g).toBe(first[i]));
  const leaveOther=cache.retain('another.glb',new Group(),1);
  for(const spy of released)expect(spy).not.toHaveBeenCalled();
  again();await Promise.resolve();
  for(const spy of released)expect(spy).toHaveBeenCalledTimes(1);
  leaveOther();cache.resize(0);
});
