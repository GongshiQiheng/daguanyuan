import {createRequire} from 'node:module';
import {NodeIO,type Node} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial} from 'three';
import {prepareSetPose} from '../src/repertory/setPose';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

// Retain the hierarchy, including the pivots and named groups used by the
// live player. Read the same triangles that arrive in the browser.
export async function readSet(name:string){
  const doc=await io.read('public/models/playhouses/'+name+'.glb');
  const surface=new MeshBasicMaterial({side:DoubleSide});
  function group(node:Node){
    const g=new Group();
    g.name=node.getName();
    g.position.fromArray(node.getTranslation());
    g.scale.fromArray(node.getScale());
    g.quaternion.fromArray(node.getRotation());
    for(const p of node.getMesh()?.listPrimitives()??[]){
      const geo=new BufferGeometry();
      geo.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!,3));
      if(p.getIndices())geo.setIndex(new BufferAttribute(p.getIndices()!.getArray()!,1));
      const obj=new Mesh(geo,surface);
      obj.name=p.getMaterial()!.getName();
      g.add(obj);
    }
    for(const child of node.listChildren())g.add(group(child));
    return g;
  }
  const root=new Group();
  for(const node of doc.getRoot().listScenes()[0].listChildren())root.add(group(node));
  // GLTFLoader uses the node name on single-primitive Mesh leaves.
  for(const parent of ['gauze','dried-cloth']){
    const silk=root.getObjectByName(parent+'-silk');
    if(silk?.children.length===1){
      silk.name=parent+'-source';
      silk.children[0].name=parent+'-silk';
    }
  }
  const pose=prepareSetPose(root);
  return {root,pose,dispose(){
    root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()});
    surface.dispose();
  }};
}
