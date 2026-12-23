import {readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NodeIO,type Mesh,type Primitive} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferAttribute,BufferGeometry,DoubleSide,Line3,Matrix4,Ray,Triangle,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {describe,expect,it} from 'vitest';

const draco=createRequire(import.meta.url)('draco3dgltf');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const directory='public/models/characters-stream/';
const identity=new Matrix4();

function geometry(p:Primitive){
  const g=new BufferGeometry();
  // MeshBVH sorts indices. Keep the decoded accessor intact for the
  // next pose and for any primitive sharing this index buffer.
  g.setIndex(new BufferAttribute(p.getIndices()!.getArray()!.slice(),1));
  g.setAttribute('position',new BufferAttribute(p.getAttribute('POSITION')!.getArray()!.slice(),3));
  return g;
}

function crossesItself(p:Primitive){
  const tree=new MeshBVH(geometry(p)),line=new Line3();
  return tree.bvhcast(tree,identity,{
    intersectsTriangles(a,b,i,j){
      // The binding and piping have duplicated vertices at each change
      // of colour. A sewn edge is allowed to touch its neighbour.
      if(i>=j)return false;
      for(const v of [a.a,a.b,a.c]){
        if(v.distanceToSquared(b.a)<1e-10||v.distanceToSquared(b.b)<1e-10||v.distanceToSquared(b.c)<1e-10)return false;
      }
      // Ignore grazing contacts shorter than 0.08 mm after Draco decoding.
      return a.intersectsTriangle(b,line)&&line.distanceSq()>.00008**2;
    },
  });
}

describe('streamed costume fittings',()=>{
  it('keeps the turned lining inside each sleeve and woven panels in the shader’s metre frame',async()=>{
    const files=readdirSync(directory).filter(f=>f.endsWith('.glb'));
    expect(files).toContain('baoyu-low.glb');
    for(const file of files){
      const nodes=(await io.read(directory+file)).getRoot().listNodes();
      const sleeves=nodes.filter(n=>n.getName().endsWith('_continuousSleeve'));
      expect(sleeves,file).toHaveLength(2);
      for(const n of sleeves){
        const [p]=n.getMesh()!.listPrimitives();
        expect(crossesItself(p),file+' '+n.getName()).toBe(false);
      }
      const panels=nodes.filter(n=>/_(body|skirt)_Woven_silk$/.test(n.getName()));
      expect(panels.length,file).toBeGreaterThan(0);
      for(const n of panels)expect(n.getMatrix(),file+' '+n.getName()).toEqual(identity.toArray());
    }
  },30000);
});

// The full-cast checker samples at 1 mm intervals. A smile can expose
// the lining beyond the central mouth and a tooth can peek through a
// sub-millimetre gap. Inspect these four close-ups at 0.5 x 0.25 mm.
function inspectMouth(face:Mesh,lining:Mesh,speech:number,smile:number){
  const p=face.listPrimitives()[0],outer=geometry(p);
  const names=face.getExtras().targetNames as string[];
  const positions=outer.attributes.position.array;
  for(const [name,weight] of [['speak',speech],['smile',smile]] as const){
    const change=p.listTargets()[names.indexOf(name)].getAttribute('POSITION')!.getArray()!;
    for(let i=0;i<positions.length;i++)positions[i]+=change[i]*weight;
  }
  const cover=new MeshBVH(outer),inner=lining.listPrimitives()[0],behind=new MeshBVH(geometry(inner));
  const color=inner.getAttribute('COLOR_0')!,position=behind.geometry.attributes.position;
  const level=behind.geometry.boundingBox!.min.y+.023;
  const ray=new Ray(new Vector3(),new Vector3(0,0,-1));
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),mix=new Vector3();
  let light=0,gaps=0;
  for(let x=-25;x<=25;x+=.5)for(let y=-14;y<=13;y+=.25){
    ray.origin.set(x*.001,level+y*.001,.4);
    const front=cover.raycastFirst(ray,DoubleSide)?.point.z??0;
    const back=behind.raycastFirst(ray,DoubleSide);
    if(Math.max(front,back?.point.z??0)<.03)gaps++;
    if(!back||back.point.z<=front)continue;
    const f=back.face!;
    Triangle.getBarycoord(back.point,a.fromBufferAttribute(position,f.a),
      b.fromBufferAttribute(position,f.b),c.fromBufferAttribute(position,f.c),mix);
    const red=mix.x*color.getElement(f.a,[])[0]+mix.y*color.getElement(f.b,[])[0]+mix.z*color.getElement(f.c,[])[0];
    if(red>.18)light++;
  }
  return {gaps,light};
}

describe('lip corners in close-up',()=>{
  it.each(['jiadairu','jiajing','liulaolao','miaoyu'])('backs the smile and hides the incisors at rest for %s',async id=>{
    const nodes=(await io.read(directory+id+'-low.glb')).getRoot().listNodes();
    const part=(name:string)=>nodes.find(n=>n.getName()===id+'_'+name)!.getMesh()!;
    const sample=(speech:number,smile:number)=>inspectMouth(part('face'),part('lashes'),speech,smile);
    expect(sample(0,0)).toEqual({gaps:0,light:0});
    for(const pose of [sample(.18,0),sample(.43,.83)]){
      expect(pose.gaps).toBe(0);
      expect(pose.light).toBeGreaterThan(0);
    }
  });
});
