import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {BufferGeometry,DoubleSide,Group,Mesh,MeshStandardMaterial,PerspectiveCamera,Ray,Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three-stdlib';
import {MeshBVH} from 'three-mesh-bvh';
import {steps} from '../src/demo/journey';
import {item} from '../src/demo/pins';
import {frameFor,scoreFor} from '../src/demo/score';
import {pavilionGarden} from '../src/demo/pool/garden';
import {walks} from '../src/demo/pool/timber';
import {actorMark} from '../src/repertory/director';
import {finishSet} from '../src/repertory/finishSet';
import {prepareSetPose} from '../src/repertory/setPose';

vi.mock('virtual:demo-book',async()=>{
  const {demoBook}=await vi.importActual<{demoBook:()=>unknown}>('../scripts/demo/book.mjs');
  return {default:demoBook()};
});

// Exercise the real compressed stage and its hinge, including node names
// and the split between the moving papers and the fixed surrounding screen.
async function originalStage(){
  const draco=createRequire(import.meta.url)('draco3dgltf');
  const io=new NodeIO().registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  const doc=await io.read('public/models/playhouses/pavilion.glb');
  for(const ext of doc.getRoot().listExtensionsUsed())if(ext.extensionName==='KHR_draco_mesh_compression')ext.dispose();
  const bytes=await io.writeBinary(doc);
  return (await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'')).scene;
}
const mesh=(g:Group,id:string)=>g.getObjectByName(id) as Mesh<BufferGeometry,MeshStandardMaterial>;
const shots=steps.map(node=>({node,score:scoreFor(node)})).filter(({score})=>score.set==='pavilion');
const source=await originalStage();
afterAll(()=>{
  source.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();o.material.dispose();}});
});

it('keeps both paper and bridge inspection pins on their 3D subjects, without edge clamping',()=>{
  const {node,score}=shots.find(({node})=>node.shot==='paper')!;
  for(const aspect of [1458/775,16/9,4/3])for(const t of [0,.49,1]){
    const pose=frameFor(node,score,t,aspect,undefined,'normal');
    const eye=new PerspectiveCamera(pose.fov,aspect,.038,85);
    eye.position.fromArray(pose.eye);eye.lookAt(...pose.aim);eye.updateMatrixWorld();
    for(const focus of ['bridge','paper']){
      const p=new Vector3().fromArray(item(focus,t,0)).project(eye);
      expect(Math.abs(p.x)).toBeLessThan(.88);
      expect(p.y).toBeGreaterThan(-.38);
      expect(p.y).toBeLessThan(.56);
      expect(p.z).toBeLessThan(1);
    }
  }
});

describe.each([true,false])('Dicui Pavilion · full %s',full=>{
  const {model,dispose}=finishSet(source,false);
  let garden:ReturnType<typeof pavilionGarden>;
  beforeAll(()=>{
    garden=pavilionGarden(full);
    garden.group.updateMatrixWorld(true);
  });
  afterAll(()=>{garden.dispose();dispose();});

  it('replaces only outlying GLB scenery and restores the exact original on teardown',()=>{
    const timber=mesh(model,'set-cedar'),tiles=mesh(model,'set-masonry'),paper=mesh(model,'shutter-paper');
    const boards=timber.geometry,roof=tiles.geometry,panels=paper.geometry,mat=paper.material;
    const retained=mesh(model,'shutter-metal').geometry;
    const orig=[boards,roof].map(g=>g.index!.array.slice());
    for(let n=0;n<2;n++){
      const undo=garden.mount(model);
      try{
        expect(mesh(model,'set-plaster').visible).toBe(false);
        expect(mesh(model,'set-leaf').visible).toBe(false);
        expect(tiles.geometry.index!.count).toBeLessThan(roof.index!.count*.25);
        expect(timber.geometry.index!.count).toBeGreaterThan(boards.index!.count*.9);
        for(const part of [tiles,timber]){
          const v=part.geometry.getAttribute('position');
          for(const id of part.geometry.index!.array){
            if(Math.abs(v.getX(id))>4.25||Math.abs(v.getZ(id))>4.25)throw Error('Old bank still visible');
          }
        }
        expect(paper.geometry).toBe(panels);
        expect(mesh(model,'shutter-metal').geometry).toBe(retained);
        expect(mesh(model,'dicui-rings').parent?.name).toBe('shutter');
      }finally{undo();}
      expect(timber.geometry).toBe(boards);
      expect(tiles.geometry).toBe(roof);
      expect(paper.material).toBe(mat);
      expect(mesh(model,'set-plaster').visible).toBe(true);
      expect(mesh(model,'set-leaf').visible).toBe(true);
      expect(model.getObjectByName('dicui-rings')).toBeUndefined();
    }
    for(const [i,g] of [boards,roof].entries()){
      expect(g.index!.array.every((v,k)=>v===orig[i][k])).toBe(true);
    }
  });

  it('blocks both directions with opaque paper until the actual screen rises',()=>{
    const undo=garden.mount(model);
    const hinge=model.getObjectByName('shutter')!;
    try{
      const paper=mesh(model,'shutter-paper');
      expect(paper.material.transparent).toBe(false);
      expect(paper.material.opacity).toBe(1);
      expect(paper.material.depthWrite).toBe(true);
      for(const x of [-1.297,1.297]){
        const ray=new Raycaster(new Vector3(x,1.455,1.6),new Vector3(0,0,-1),.01,3.3);
        expect(ray.intersectObject(mesh(garden.group,'dicui-bridges')).length).toBeGreaterThan(0);
      }
      for(const amount of [0,.744,1,0]){
        hinge.rotation.x=-amount*1.3;
        model.updateMatrixWorld(true);
        for(const x of [-.613,-.273,.133,.546])for(const direction of [-1,1]){
          const ray=new Raycaster(new Vector3(x,1.27,direction*1.64),new Vector3(0,0,-direction),.01,3.22);
          expect(ray.intersectObject(paper).length>0).toBe(amount===0);
          if(amount)expect(ray.intersectObject(hinge).length).toBe(0);
        }
      }
    }finally{hinge.rotation.x=0;undo();}
  });

  it('keeps the planted banks clear of faces and inspectable objects through the camera moves',()=>{
    const barriers=['dicui-willows','dicui-banks','dicui-bridges','dicui-young-lotus'].map(id=>{
      const original=mesh(garden.group,id).geometry;
      const probe=new BufferGeometry().setAttribute('position',original.getAttribute('position'));
      probe.setIndex(original.index!.clone());
      return {id,tree:new MeshBVH(probe)};
    });
    const check=(from:number[],to:number[],tag:string)=>{
      const eye=new Vector3().fromArray(from);
      const delta=new Vector3().fromArray(to).sub(eye);
      const distance=delta.length();
      const ray=new Ray(eye,delta.normalize());
      for(const {id,tree} of barriers){
        const hit=tree.raycastFirst(ray,DoubleSide,.038,distance-.038);
        if(hit)throw Error(id+' obscures '+tag+' at '+hit.point.toArray().map(v=>v.toFixed(2)));
      }
    };
    let checks=0,targets=0;
    for(const {node,score} of shots){
      for(const target of node.inspect??[]){
        if(!target.focus)continue;
        const pose=frameFor(node,score,.5,16/9,target.focus,'normal');
        check(pose.eye,pose.aim,node.id+'/'+target.focus);
        targets++;
      }
      for(let i=0;i<=16;i++)for(const angle of ['normal','wide'] as const){
        const t=i/16;
        const pose=frameFor(node,score,t,16/9,undefined,angle);
        for(const actor of score.visible){
          const {x,z}=actorMark(score,actor,t);
          for(const h of [1.321,1.471,1.609])check(pose.eye,[x,h,z],node.id+'/'+actor.id+' '+angle+' at '+t);
          checks++;
        }
      }
    }
    expect(checks).toBeGreaterThan(600);
    expect(targets).toBeGreaterThanOrEqual(6);
  });

  it('reveals the near planks and water, with leaf cover around the actual return bend',()=>{
    const {node,score}=shots.find(({node})=>node.shot==='watch')!;
    const pose=prepareSetPose(model),undo=garden.mount(model);
    const willow=mesh(garden.group,'dicui-willows');
    const atlas=willow.material.map!.image as {data:Uint8Array;width:number;height:number};
    const visible:Mesh[]=[];
    for(const g of [model,garden.group])g.traverseVisible(o=>{if(o instanceof Mesh)visible.push(o);});
    try{
      for(const t of [0,1]){
        pose(score,t);model.updateMatrixWorld(true);
        const camera=frameFor(node,score,t,16/9,undefined,'normal');
        const eye=new Vector3().fromArray(camera.eye);
        const toward=(x:number,y:number,z:number)=>{
          const delta=new Vector3(x,y,z).sub(eye),distance=delta.length();
          return new Raycaster(eye,delta.normalize(),.038,distance+.021);
        };
        expect(toward(1.82,0,3.483).intersectObjects(visible,false)[0]?.object.name).toBe('dicui-boards');
        expect(toward(.17,-.288,4.773).intersectObjects(visible,false)[0]?.object.name).toBe('dicui-pool');
        // Sample the cutout texture, not just the rectangular spray bounds.
        let leaves=0;
        for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++){
          const hits=toward(2.04+i*.043,1.45+j*.047,7.63).intersectObject(willow);
          if(hits.some(({uv})=>{
            const x=Math.floor(uv!.x*atlas.width),y=Math.floor(uv!.y*atlas.height);
            return atlas.data[4*(y*atlas.width+x)+3]>95;
          }))leaves++;
        }
        expect(leaves).toBeGreaterThan(18);
      }
    }finally{model.getObjectByName('shutter')!.rotation.x=0;undo();}
  });

  it('keeps actor, handkerchief and dolly clear of rocks and moving foliage',()=>{
    for(const key of ['dicui-bridges','dicui-banks','dicui-young-lotus','dicui-willows','dicui-arcades']){
      const p=mesh(garden.group,key).geometry.getAttribute('position');
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(y>.07&&y<1.96&&Math.abs(x)<2.15&&Math.abs(z)<2.16&&Math.abs(z)>.145){
          throw Error(key+' intrudes on the actor space');
        }
        if(y>.96&&y<2&&x>-1.52&&x<1.11&&z>4.29&&z<5.71){
          throw Error(key+' obscures the approach');
        }
      }
    }
  });

  it('connects the pavilion floor with both mitred walks above the waterline',()=>{
    const floor=mesh(garden.group,'dicui-boards');
    const above=(x:number,z:number)=>{
      const ray=new Raycaster(new Vector3(x,.13,z),new Vector3(0,-1,0),0,.21);
      return ray.intersectObject(floor)[0]?.point.y;
    };
    const support=(x:number,z:number)=>[0,.009,-.009].some(dx=>[0,.009,-.009].some(dz=>Math.abs(above(x+dx,z+dz))<.001));
    for(const [x,z] of [[1.015,.986],[-.45,-.756],[.419,-.725],[-1.8,1.65],[1.95,.724]]){
      expect(support(x,z)).toBe(true);
    }
    for(const path of walks){
      for(let i=1;i<path.length;i++){
        const [x,z]=path[i-1],[u,v]=path[i];
        for(let j=0;j<=12;j++)expect(support(x+(u-x)*j/12,z+(v-z)*j/12)).toBe(true);
      }
    }
    expect(support(4.7,1.7)).toBe(false);
    const pond=mesh(garden.group,'dicui-pool');
    expect(pond.position.y).toBeGreaterThan(-.296);
    expect(pond.position.y).toBeLessThan(-.27);
  });

  it('bounds additional geometry and frees private buffers and shader textures',()=>{
    const extra=pavilionGarden(full),undo=extra.mount(model);
    const parts=[...extra.group.children,mesh(model,'dicui-rings')] as Mesh[];
    expect(parts.length).toBeLessThanOrEqual(10);
    const texture=mesh(extra.group,'dicui-willows').material.map!;
    const resources=[...parts.map(m=>m.geometry),texture];
    let disposed=0,count=0;
    for(const res of resources)res.addEventListener('dispose',()=>disposed++);
    for(const part of parts){
      count+=part.geometry.index!.count/3;
      for(const attribute of Object.values(part.geometry.attributes))expect(attribute.array.every(Number.isFinite)).toBe(true);
    }
    expect(count).toBeLessThan(full?130000:69000);
    let visible=0,triangles=0;
    for(const group of [model,extra.group])group.traverseVisible(part=>{
      if(part instanceof Mesh){visible++;triangles+=part.geometry.index.count/3;}
    });
    expect(visible).toBeLessThanOrEqual(19);
    expect(triangles).toBeLessThan(full?160000:103000);
    undo();
    extra.dispose();
    expect(disposed).toBe(resources.length);
  });
});
