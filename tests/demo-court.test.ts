import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {
  BufferGeometry,DoubleSide,Material,Mesh,MeshStandardMaterial,Ray,ShaderLib,Texture,Vector3,
  type Group,type WebGLRenderer,
} from 'three';
import {GLTFLoader} from 'three-stdlib';
import {MeshBVH} from 'three-mesh-bvh';
import {afterAll,describe,expect,it,vi} from 'vitest';
import {makeCourt} from '../src/demo/court/garden';
import {steps} from '../src/demo/journey';
import {frameFor,scoreFor} from '../src/demo/score';
import {actorMark} from '../src/repertory/director';
import {answerContacts,boltAt} from '../src/repertory/alternateDoor';
import {finishSet} from '../src/repertory/finishSet';
import {prepareSetPose} from '../src/repertory/setPose';

// Use the same reviewed scene and variation selection as the desktop build.
vi.mock('virtual:demo-book',async()=>{
  const {demoBook}=await vi.importActual<{demoBook:()=>unknown}>('../scripts/demo/book.mjs');
  return {default:demoBook()};
});

async function gateSource(){
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const doc=await io.read('public/models/playhouses/gate.glb');
  for(const ext of doc.getRoot().listExtensionsUsed()){
    if(ext.extensionName==='KHR_draco_mesh_compression')ext.dispose();
  }
  const bytes=await io.writeBinary(doc);
  return (await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'')).scene;
}
const source=await gateSource();
const gate=steps.filter(n=>['gate','shadow','visit'].includes(n.section))
  .map(n=>({node:n,score:scoreFor(n)})).filter(o=>o.score.set==='gate');
const mesh=(root:Group,id:string)=>root.getObjectByName(id) as Mesh<BufferGeometry,MeshStandardMaterial>;
function probes(o:Mesh){
  const g=new BufferGeometry().setAttribute('position',o.geometry.attributes.position);
  g.setIndex(o.geometry.index!.clone());
  return new MeshBVH(g);
}
const shaderFor=(m:MeshStandardMaterial)=>{
  const shader={...ShaderLib.standard,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
  m.onBeforeCompile(shader,{} as WebGLRenderer);
  return shader;
};

afterAll(()=>{
  source.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();o.material.dispose();}});
});

describe.each([true,false])('怡红院 · full %s',full=>{
  const scene=finishSet(source,true);
  const {model}=scene;
  const pose=prepareSetPose(model);
  const court=makeCourt(true,full);
  const {overlays}=court;
  court.mount(model);
  afterAll(()=>{court.dispose();scene.dispose();});

  it('budgets the entire dressed gate including its moving panels and four lanterns',()=>{
    let triangles=0,draws=0;
    for(const root of [model,overlays])root.traverseVisible(o=>{
      if(!(o instanceof Mesh))return;
      const g:BufferGeometry=o.geometry;
      const positions=g.getAttribute('position');
      // A Draco view may interleave packed colours into the same raw
      // Float32 buffer. Check the components rather than its padding.
      for(const attr of [positions,g.getAttribute('normal')])for(let i=0;i<attr.count;i++){
        if(!Number.isFinite(attr.getX(i)+attr.getY(i)+attr.getZ(i)))throw Error(o.name);
      }
      expect(g.index!.array.every(i=>i<positions.count),o.name).toBe(true);
      triangles+=g.index!.count/3;draws++;
    });
    expect(triangles).toBeLessThan(full?150000:104000);
    expect(draws).toBeLessThanOrEqual(24);
    expect(overlays.getObjectsByProperty('name','lamp-halo')).toHaveLength(4);
    expect(mesh(model,'set-leaf').visible).toBe(false);
    expect(mesh(model,'set-petal').visible).toBe(false);
    for(const name of ['set-cedar','set-masonry','gate_left-metal','gate_right-metal']){
      const now=mesh(model,name).geometry,raw=mesh(source,name).geometry;
      expect(now.index!.count).toBeLessThan(raw.index!.count);
      expect(now.attributes.position).toBe(raw.attributes.position);
    }
    const door=shaderFor(mesh(model,'gate_right-cedar').material);
    expect(door.uniforms.courtClock.value).toBe(0);
    expect(door.vertexShader).toContain('courtPos=position');
    expect(door.fragmentShader).toContain('float seam');
    expect(shaderFor(mesh(model,'bronze-rosette').material).fragmentShader).toContain('glint(');
  });

  it('keeps faces and the six inspection targets clear of foreground planting',()=>{
    const screens=['garden-limestone','arched-crabapple','garden-sprays','garden-flowers']
      .map(id=>probes(mesh(overlays,id)));
    let checks=0,focus=0;
    function unobstructed(shot:string,eye:number[],aim:number[]){
      const start=new Vector3().fromArray(eye),delta=new Vector3().fromArray(aim).sub(start);
      const length=delta.length(),ray=new Ray(start,delta.normalize());
      for(const tree of screens){
        if(tree.raycastFirst(ray,DoubleSide,.038,length-.04))throw Error('Blocked '+shot);
      }
      checks++;
    }
    for(const {node,score} of gate){
      for(const {focus:key} of node.inspect??[]){
        if(!key)continue;
        const f=frameFor(node,score,.5,16/9,key,'normal');
        // The eave composition aims into the blossom behind the lantern.
        // Test its actual front subject (lamp.outer in the stage builder).
        unobstructed(node.id+'/'+key,f.eye,key==='eave'?[1.32,2.14,.64]:f.aim);focus++;
      }
      for(const t of [0,.21,.38,.59,.76,.96])for(const lens of ['normal','wide'] as const){
        const f=frameFor(node,score,t,16/9,undefined,lens);
        for(const a of score.visible){
          const {x,z}=actorMark(score,a,t);
          unobstructed(node.id+'/'+a.id+' at '+t+' '+lens,f.eye,[x,1.455,z]);
        }
      }
    }
    expect(checks).toBeGreaterThan(240);
    expect(focus).toBeGreaterThanOrEqual(6);
  });

  it('preserves grip clearance while rewinding the crossbar and both leaves',()=>{
    const bolt=mesh(model,'bar-brass-bindings');
    const fittings=[bolt,...model.getObjectsByProperty('name','bronze-rosette') as Mesh[]]
      .map(o=>({o,tree:probes(o)}));
    let contacts=0,gap=Infinity;
    const shots=gate.filter(({node})=>node.shot.startsWith('door.if-'));
    expect(shots.some(({node})=>node.shot==='door.if-unbolt')).toBe(true);
    for(const {score,node} of shots)for(let k=0;k<=40;k++){
      const t=(k*13%41)/40;
      pose(score,t);model.updateMatrixWorld(true);
      if(node.shot==='door.if-unbolt'){
        const movement=boltAt(t);
        expect(bolt.parent!.visible).toBe(movement.visible);
        expect(bolt.matrixWorld.elements[13]).toBeCloseTo(movement.y,6);
        expect(bolt.matrixWorld.elements[14]).toBeCloseTo(movement.z,6);
      }
      for(const a of score.visible)for(const c of answerContacts(score,a.id,t)){
        if(c.weight<.99)continue;
        for(const {o,tree} of fittings){
          if(!o.parent!.visible)continue;
          const contact=o.worldToLocal(new Vector3(...c.point));
          gap=Math.min(gap,tree.closestPointToPoint(contact)!.distance);
        }
        contacts++;
      }
    }
    expect(contacts).toBeGreaterThan(43);
    expect(gap).toBeGreaterThan(.043);
    pose(gate[0].score,0);
  });
});

it('restores the displayed copy and releases only local buffers and maps on a quality change',()=>{
  const scene=finishSet(source,true);
  const {model}=scene;
  const original=mesh(model,'set-cedar'),wood=original.geometry,material=original.material;
  const overlay=makeCourt(false,false);
  const releases=new Map<BufferGeometry|Material|Texture,number>();
  const track=(r:BufferGeometry|Material|Texture)=>{
    if(releases.has(r))return;
    releases.set(r,0);
    r.addEventListener('dispose',()=>releases.set(r,releases.get(r)!+1));
  };
  expect(overlay.overlays.getObjectByName('lamp-halo')).toBeUndefined();
  overlay.mount(model);
  for(const root of [model,overlay.overlays])root.traverse(m=>{
    if(!(m instanceof Mesh))return;
    if(root!==model||!source.getObjectByName(m.name)){
      track(m.geometry);track(m.material);
      if(m.material.map)track(m.material.map);
    }
  });
  track(original.geometry);track(original.material);
  const shader=shaderFor(original.material);
  track(shader.uniforms.courtShade.value);track(shader.uniforms.courtGrain.value);
  expect(mesh(source,'set-leaf').visible).toBe(true);
  expect(source.getObjectByName('bronze-rosette')).toBeUndefined();
  overlay.dispose();overlay.dispose();
  expect(releases.size).toBeGreaterThanOrEqual(17);
  expect([...releases.values()].every(count=>count===1)).toBe(true);
  expect(model.getObjectByName('bronze-rosette')).toBeUndefined();
  expect(mesh(model,'set-leaf').visible).toBe(true);
  expect(original.material).toBe(material);
  expect(original.geometry).toBe(wood);
  overlay.mount(model);
  expect(model.getObjectsByProperty('name','bronze-rosette')).toHaveLength(2);
  overlay.dispose();scene.dispose();
});
