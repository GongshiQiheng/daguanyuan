import {describe,expect,it,vi} from 'vitest';
import {BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, Texture} from 'three';
import {viewResources} from '../src/repertory/viewResources';

function fixture(){
  const pixels={width:32,height:32,close:vi.fn()};
  const map=new Texture(pixels as unknown as ImageBitmap);
  const material=new MeshStandardMaterial({map,alphaMap:map});
  const g=new BufferGeometry();
  const positions=new BufferAttribute(new Float32Array([1,0,0,0,1,0,0,0,1]),3);
  g.setAttribute('position',positions);g.setIndex([0,1,2]);
  g.addGroup(0,3,0);g.setDrawRange(0,3);g.computeBoundingBox();g.computeBoundingSphere();
  g.morphAttributes.position=[positions.clone()];g.morphTargetsRelative=true;
  const root=new Group();
  root.add(new Mesh(g,material),new Mesh(g,[material,material]));
  const mount=()=>{
    const clone=root.clone();
    const handles=viewResources();
    handles.prepare(clone);
    const a=clone.children[0] as Mesh<BufferGeometry, MeshStandardMaterial>;
    const b=clone.children[1] as Mesh<BufferGeometry, MeshStandardMaterial[]>;
    return {a,b,handles};
  };
  return {pixels,map,material,g,mount};
}

describe('renderer ownership of reusable actors and sets',()=>{
  it('shares decoded data without sharing GPU disposal events',()=>{
    const {g,material,map,mount}=fixture();
    const {a,b,handles}=mount();
    expect(a.geometry).not.toBe(g);
    expect(b.geometry).toBe(a.geometry);
    expect(handles.geometry(g)).toBe(a.geometry);
    expect(a.geometry.index).toBe(g.index);
    expect(a.geometry.attributes.position).toBe(g.attributes.position);
    expect(a.geometry.morphAttributes.position![0]).toBe(g.morphAttributes.position![0]);
    expect(a.geometry.morphTargetsRelative).toBe(true);
    expect(a.geometry.groups).toEqual(g.groups);
    expect(a.geometry.drawRange).toEqual(g.drawRange);
    expect(a.geometry.boundingBox).toEqual(g.boundingBox);
    expect(a.geometry.boundingSphere).not.toBe(g.boundingSphere);
    expect(a.geometry.boundingSphere).toEqual(g.boundingSphere);
    expect(a.material).not.toBe(material);
    expect(a.material.map).not.toBe(map);
    expect(a.material.map?.source).toBe(map.source);
    expect(a.material.map).toBe(a.material.alphaMap);
    for (const slot of b.material)expect(slot).toBe(a.material);
    handles.dispose();
  });
  it('disposes one set of wrappers per view, leaving another canvas and the cached rig intact',()=>{
    const {pixels,g,material,map,mount}=fixture();
    const persistent=mount();
    const released=vi.fn();
    for(const res of [g, material,map, persistent.a.geometry,persistent.a.material,persistent.a.material.map!]){
      res.addEventListener('dispose',released);
    }
    for(let i=0;i<7;i++){
      const {a,handles}=mount();
      const transient=vi.fn();
      for(const res of [a.geometry,a.material,a.material.map!])res.addEventListener('dispose',transient);
      handles.dispose();
      expect(transient).toHaveBeenCalledTimes(3);
      expect(released).not.toHaveBeenCalled();
    }
    persistent.handles.dispose();
    expect(released).toHaveBeenCalledTimes(3);
    expect(pixels.close).not.toHaveBeenCalled();
  });
});
