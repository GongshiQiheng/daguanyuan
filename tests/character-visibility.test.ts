import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {Frustum,Group,Matrix4,Mesh,OrthographicCamera,PerspectiveCamera,Sphere,Vector3,type Camera} from 'three';
import {GLTFLoader} from 'three-stdlib';
import {expect,it} from 'vitest';
import {cloneActorRig} from '../src/repertory/actorRig';
import {rigOf} from '../src/repertory/rig';
import {performActivity} from '../src/scene/characterActivity';
import {prepareCharacterVisibility} from '../src/scene/characterVisibility';
import {agentIds} from '../src/simulation/types';

const loader=new GLTFLoader();
const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});

// Decode the deployed Draco buffers locally. Only remove image dependencies
// before Three reads the actual vertex, skin and morph data.
async function load(file:string) {
  const doc=await io.read('public/models/characters-stream/'+file+'.glb');
  const root=doc.getRoot();
  for(const item of [...root.listMaterials(),...root.listTextures(),...root.listExtensionsUsed()])item.dispose();
  const bytes=await io.writeBinary(doc);
  return (await loader.parseAsync(new Uint8Array(bytes).buffer,'')).scene;
}

function view(camera:Camera,x:number) {
  camera.position.set(x,1,4);
  camera.lookAt(x,1,0);
  camera.updateMatrixWorld(true);
  return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
}

it.each(agentIds)('culls distant %s meshes independently for camera and shadow passes at both LODs',async id=>{
  const camera=view(new PerspectiveCamera(34,1,.02,60),0);
  const light=view(new OrthographicCamera(-3,3,3,-3,.01,30),18);
  for(const suffix of ['-low','']){
    const source=await load(id+suffix);
    const actor=cloneActorRig(source);
    const rig=rigOf(actor,id);
    const parts:Mesh[]=[];
    actor.traverse(o=>{if(o instanceof Mesh&&!o.frustumCulled)parts.push(o)});
    expect(parts).toHaveLength(7);
    prepareCharacterVisibility(actor);
    const book=new Group(),board=new Group(),brush=new Group(),cup=new Group();
    actor.add(book,board,cup);board.add(brush);
    const point=new Vector3();
    actor.rotation.y=1.23;
    for(const [index,pose] of ['read','talk','write','rest','move','wait'].entries()){
      actor.position.x=index%2?18:0;
      performActivity(rig,{book:pose==='read'?book:null,board:pose==='write'?board:null,
        brush:pose==='write'?brush:null,cup:pose==='rest'?cup:null},pose,index+.65,true,agentIds.indexOf(id));
      actor.updateMatrixWorld(true);
      for(const part of parts){
        const sphere=(part as Mesh & {boundingSphere:Sphere}).boundingSphere;
        expect(sphere,part.name).toBeInstanceOf(Sphere);
        expect(part.frustumCulled&&part.castShadow&&part.receiveShadow).toBe(true);
        expect(camera.intersectsObject(part),part.name).toBe(actor.position.x===0);
        expect(light.intersectsObject(part),part.name).toBe(actor.position.x===18);
        if(part.morphTargetInfluences)part.morphTargetInfluences.fill(index%2);
        let max=0;
        for(let i=0;i<part.geometry.attributes.position.count;i++){
          max=Math.max(max,part.getVertexPosition(i,point).distanceTo(sphere.center));
        }
        expect(max,part.name+' '+pose).toBeLessThan(sphere.radius);
        expect(part.geometry.boundingSphere).not.toBe(sphere);
      }
    }
  }
});
