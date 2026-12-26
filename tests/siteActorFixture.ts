import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,Float32BufferAttribute,Matrix4,Mesh,Texture,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {GLTFLoader} from 'three-stdlib';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

// Exercise the shipped web LODs, including instance morph names and UVs.
// As in the performer fixtures, the shader inputs do not need a DOM image.
export async function readModel(key:string){
  const bytes=readFileSync('public/models/characters-stream/'+key+'.glb');
  const size=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+size).toString());
  const resources:Record<string,Uint8Array>={'@glb.bin':new Uint8Array(bytes.subarray(28+size))};
  for(const {uri} of json.images)resources[uri]=new Uint8Array(readFileSync('public/'+uri.slice(6)));
  const doc=await io.readJSON({json,resources});
  for(const ext of doc.getRoot().listExtensionsUsed()){
    if(['KHR_draco_mesh_compression','EXT_texture_webp'].includes(ext.extensionName))ext.dispose();
  }
  const loader=new GLTFLoader();
  loader.register(()=>({name:'WebActorTest',loadTexture:async()=>new Texture()}));
  return (await loader.parseAsync(new Uint8Array(await io.writeBinary(doc)).buffer,'')).scene;
}

// Evaluate the skin and the curl together. Joint separation alone misses
// a thumb passing through a cuff while the arms unfold.
export function surface(mesh:Mesh,keep?:(a:number,b:number,c:number)=>boolean){
  const g=new BufferGeometry();
  const p=new Float32BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count*3),3);
  const triangles=mesh.geometry.index!;
  g.setAttribute('position',p);
  if(keep){
    const selected:number[]=[];
    for(let i=0;i<triangles.count;i+=3){
      const a=triangles.getX(i),b=triangles.getX(i+1),c=triangles.getX(i+2);
      if(keep(a,b,c))selected.push(a,b,c);
    }
    g.setIndex(selected);
  }else g.setIndex(triangles.clone());
  const v=new Vector3();
  let tree:MeshBVH;
  return {
    g,
    pose(){
      for(let i=0;i<p.count;i++){
        mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
        p.setXYZ(i,v.x,v.y,v.z);
      }
      if(tree)tree.refit();
      else{tree=new MeshBVH(g);g.boundsTree=tree}
      g.computeBoundingBox();
    },
    distance(other:BufferGeometry){return tree.closestPointToGeometry(other,new Matrix4())!.distance},
    touches(other:BufferGeometry){return tree.intersectsGeometry(other,new Matrix4())},
  };
}
