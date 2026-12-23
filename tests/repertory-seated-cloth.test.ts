import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,Line3,Matrix4,Mesh,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {expect,it} from 'vitest';
import {readActor} from './performerFixture';
import type {Repertory} from '../src/repertory/data';
import {stagePlan} from '../src/repertory/director';
import {drapeSeated,foldedLegs,seatDrop} from '../src/repertory/movement';
import {floorPose} from '../src/repertory/floorPose';
import {costume} from '../src/repertory/staging';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const script:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));

async function fitting(look:string,high=false){
  const id=look.split('-')[0],{root}=readActor(id,look,high);
  const path='public/models/characters-stream/'+look+(high?'.glb':'-low.glb');
  const nodes=(await io.read(path)).getRoot().listNodes();
  const items=nodes.filter(n=>/_(?:body_Woven_silk|skirt_Woven_silk|ming_11_front1?|(?:left|right)Leg_Woven_silk)$/.test(n.getName()));
  const parts=items.map(n=>{
    const old=root.getObjectByName(n.getName())!,g=new BufferGeometry();
    const p=n.getMesh()!.listPrimitives()[0];
    g.setIndex(new BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
    for(const [key,name] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv']]){
      const a=p.getAttribute(key)!;
      g.setAttribute(name,new BufferAttribute(a.getArray()!.slice(),a.getElementSize(),a.getNormalized()));
    }
    const mesh=new Mesh(g);
    mesh.name=old.name;
    mesh.position.copy(old.position);mesh.quaternion.copy(old.quaternion);mesh.scale.copy(old.scale);
    old.parent!.add(mesh);old.removeFromParent();
    return {mesh,g};
  });
  const dispose=drapeSeated(root,id);
  const surface=(part:string)=>{
    const {mesh}=parts.find(({mesh})=>mesh.name===id+'_'+part)!;
    return mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).translate(0,-seatDrop,0);
  };
  return {surface,parts,dispose};
}

// The green band shares a material and index buffer with the patterned
// skirt. Separate that small island of the reviewed garment atlas for
// contact tests while leaving the draw calls of the live model intact.
function split(panel:BufferGeometry,ribbon:boolean){
  const g=new BufferGeometry(),uv=panel.attributes.uv,indices=panel.index!,keep:number[]=[];
  for(let i=0;i<indices.count;i+=3){
    const a=indices.getX(i);
    if((uv.getX(a)<.18&&uv.getY(a)<.02)===ribbon)keep.push(a,indices.getX(i+1),indices.getX(i+2));
  }
  expect(keep.length).toBeGreaterThan(0);
  g.setAttribute('position',panel.attributes.position);g.setIndex(keep);
  return g;
}

it.each(['daiyu','baochai','wangxifeng','daiyu-early','daiyu-winter','baochai-winter'])(
  'carries both satin bands over the bent knee of %s without clipping the skirt',async look=>{
    for(const high of look.includes('-')?[false]:[false,true]){
      const {surface,dispose}=await fitting(look,high);
      const panel=surface('ming_11_front1'),lining=surface('body_Woven_silk');
      lining.computeBoundingBox();
      expect(lining.boundingBox!.min.y).toBeGreaterThan(.04);
      const layers=[new MeshBVH(split(panel,false)),new MeshBVH(lining)];
      const segment=new Line3(),mid=new Vector3();
      for(const g of [surface('ming_11_front'),split(panel,true)]){
        const band=new MeshBVH(g);
        for(const layer of layers){
          const crossing=layer.bvhcast(band,new Matrix4(),{
            intersectsTriangles(a,b){
              if(!a.intersectsTriangle(b,segment)||segment.distance()<.0001)return false;
              segment.getCenter(mid);
              // The top is sewn into the jacket. Inspect the exposed
              // stretch over the lap, knees and front of the shins.
              return mid.y>.075&&mid.y<.528&&mid.z>.139;
            },
          });
          expect(crossing,look+' '+(high?'high':'low')).toBe(false);
        }
      }
      dispose();
    }
  });

it.each([
  ['cheng120.097.revisit','burn-cloth','daiyu'],
  ['cheng120.092.revisit','moment','jiamu'],
  ...['jiashe','jiamu','jiazheng'].map(id=>['original80.075.round','call',id]),
  ...['wangfuren','jiamu','youshi'].map(id=>['original80.076.flute','listen',id]),
])('keeps the soles rigid and on the ground in %s/%s for %s',async(key,beat,id)=>{
    const scene=script.scenes.find(s=>s.id===key)!;
    const b=scene.beats.find(b=>b.id===beat)!;
    const plan=stagePlan(scene,b,new Set(b.actors.map(a=>a.id)),false)!;
    expect(floorPose(plan,id)).toBeNull();
    expect(foldedLegs(plan,plan.visible.find(a=>a.id===id)!)).toBe(seatDrop);
    const {surface,parts,dispose}=await fitting(costume(scene,b.id,id));
    let released=0;
    for(const side of ['left','right']){
      const part=side+'Leg_Woven_silk';
      const {mesh,g}=parts.find(o=>o.mesh.name===id+'_'+part)!;
      const shoe=surface(part),original=g.clone().applyMatrix4(mesh.matrixWorld);
      expect(mesh.geometry).not.toBe(g);
      shoe.computeBoundingBox();
      expect(shoe.boundingBox!.min.y).toBeGreaterThan(0);
      expect(shoe.boundingBox!.min.y).toBeLessThan(.005);
      const a=new Vector3(),b=new Vector3(),translation=new Vector3();
      let error=0;
      for(let i=0;i<shoe.attributes.position.count;i++){
        a.fromBufferAttribute(shoe.attributes.position,i);
        b.fromBufferAttribute(original.attributes.position,i);
        if(!i)translation.subVectors(a,b);
        error=Math.max(error,a.sub(b).distanceTo(translation));
      }
      expect(error).toBeLessThan(1e-6);
      mesh.geometry.addEventListener('dispose',()=>released++);
    }
    dispose();
    expect(released).toBe(2);
  });
