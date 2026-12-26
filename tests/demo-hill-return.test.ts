import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {BufferGeometry,DoubleSide,Mesh,PerspectiveCamera,Ray,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {steps} from '../src/demo/journey';
import {scoreFor,frameFor} from '../src/demo/score';
import {makeHill} from '../src/demo/hill/hill';
import {actorMark} from '../src/repertory/director';

vi.mock('virtual:demo-book',async()=>{
  const {demoBook}=await vi.importActual<{demoBook:()=>unknown}>('../scripts/demo/book.mjs');
  return {default:demoBook()};
});

const road=steps.filter(node=>node.road).map(node=>({node,score:scoreFor(node)}));

describe.each([true,false])('return to Yihong · full %s',full=>{
  let hill:ReturnType<typeof makeHill>;
  const trees=new Map<string,MeshBVH>();
  beforeAll(()=>{
    hill=makeHill(full);
    const group=hill.get('return');
    for(const mesh of group.children as Mesh[]){
      const copy=new BufferGeometry().setAttribute('position',mesh.geometry.getAttribute('position'));
      copy.setIndex(mesh.geometry.index!.clone());
      trees.set(mesh.name,new MeshBVH(copy));
    }
  });
  afterAll(()=>{trees.clear();hill.dispose();});

  it('retains the same five batches between lines, without grave props or evidence',()=>{
    const group=hill.get('return');
    expect(group.name).toBe('return-road');
    expect(hill.get('return')).toBe(group);
    expect(group.children).toHaveLength(5);
    expect(group.getObjectByName('flower-hoe')).toBeUndefined();
    expect(group.getObjectByName('leaf-pair')).toBeUndefined();
    expect(group.getObjectByName('fallen-flowers')).toBeUndefined();
    let count=0;
    for(const mesh of group.children as Mesh[]){
      count+=mesh.geometry.index!.count/3;
      for(const attr of ['position','color','normal','uv']){
        expect(mesh.geometry.getAttribute(attr).array.every(Number.isFinite),mesh.name+'/'+attr).toBe(true);
      }
      const p=mesh.geometry.getAttribute('position');
      const flex=mesh.geometry.getAttribute('flex');
      for(let i=0;i<p.count;i++){
        const y=p.getY(i);
        if(y<=.05||y>=1.86)continue;
        // Include the full wind displacement from bringToLife.
        const gust=flex?.getX(i)??0;
        if(Math.abs(p.getX(i))<1.9+.044*gust&&p.getZ(i)>-1.15-.017*gust&&p.getZ(i)<2.2+.017*gust){
          throw Error(mesh.name+' intrudes into the acting area at '+[p.getX(i),y,p.getZ(i)]);
        }
      }
      expect(mesh.receiveShadow).toBe(full);
    }
    expect(count).toBeLessThan(full?105000:56000);
  });

  it('keeps both faces, sleeves and shoes clear throughout every shot on the road',()=>{
    const paving=trees.get('flagstone-path')!;
    expect(road.length).toBeGreaterThanOrEqual(17);
    for(const {node,score} of road){
      expect(score.set).toBe('peach');
      for(let i=0;i<=16;i++){
        const t=i/16;
        const pose=frameFor(node,score,t,16/9,undefined,'normal');
        const eye=new Vector3(...pose.eye);
        for(const actor of score.visible){
          const {x,z}=actorMark(score,actor,t);
          const label=node.id+' / '+actor.id+' / '+t;
          for(const dx of [-.119,0,.119]){
            const down=new Ray(new Vector3(x+dx,.29,z),new Vector3(0,-1,0));
            const floor=paving.raycastFirst(down,DoubleSide,0,.3);
            if(!floor||Math.abs(floor.point.y)>.0051)throw Error(label+' misses the flagstones');
            for(const h of [.091,1.064,1.365,1.607]){
              const r=new Vector3(x+dx,h,z).sub(eye);
              const far=r.length()-.038;
              const ray=new Ray(eye,r.normalize());
              for(const [id,tree] of trees){
                const hit=tree.raycastFirst(ray,DoubleSide,.038,far);
                if(hit)throw Error(id+' obscures '+label+' at '+hit.point.toArray());
              }
            }
          }
        }
      }
    }
  });

  it('backs the two reverse shots with the west wall and the east gallery',()=>{
    for(const [id,subject] of [['one','moon-gate'],['two','vermilion-gallery']]){
      const {node,score}=road.find(step=>step.node.id===id)!;
      const scenery=trees.get(subject)!;
      for(const t of [0,.5,1]){
        const pose=frameFor(node,score,t,16/9,undefined,'normal');
        const eye=new Vector3(...pose.eye);
        // Sample just outside each actor's shoulder. The centre of the
        // frame is occupied by the face in both directions.
        const aim=new Vector3(...pose.aim).sub(eye).normalize();
        const cross=aim.clone().cross(new Vector3(0,1,0));
        const ray=new Ray(eye,aim.addScaledVector(cross,id==='one'?-.18:.18).normalize());
        const hit=scenery.raycastFirst(ray,DoubleSide,2,10);
        expect(hit,subject).not.toBeNull();
        expect(Math.sign(hit!.point.x)).toBe(id==='one'?-1:1);
      }
    }
  });

  it('looks through an actual round opening to a deeper gallery at the turn',()=>{
    const wall=trees.get('moon-gate')!,gallery=trees.get('vermilion-gallery')!;
    const towardsDoor=(x:number,y:number)=>new Ray(new Vector3(x,y,.28),new Vector3(0,0,-1));
    for(const [x,y] of [[.38,1.28],[.38,2.6],[-.92,1.28],[1.67,1.28]]){
      expect(wall.raycastFirst(towardsDoor(x,y),DoubleSide,0,5)).toBeNull();
      expect(gallery.raycastFirst(towardsDoor(x,y),DoubleSide,5,10)).not.toBeNull();
    }
    for(const [x,y] of [[.38,2.72],[-1.04,1.28],[1.82,1.28]]){
      expect(wall.raycastFirst(towardsDoor(x,y),DoubleSide,3.8,4.5)).not.toBeNull();
    }
    for(const id of ['pledge','later']){
      const {node,score}=road.find(step=>step.node.id===id)!;
      const pose=frameFor(node,score,0,16/9,undefined,'normal');
      const camera=new PerspectiveCamera(pose.fov,16/9,.038,85);
      camera.position.fromArray(pose.eye);camera.lookAt(...pose.aim);camera.updateMatrixWorld();
      const point=new Vector3(.38,1.28,-3.94).project(camera);
      expect(Math.abs(point.x)).toBeLessThan(.75);
      expect(Math.abs(point.y)).toBeLessThan(.75);
      const delta=new Vector3(.38,1.28,-3.94).sub(camera.position);
      const far=delta.length();
      for(const tree of trees.values()){
        expect(tree.raycastFirst(new Ray(camera.position,delta.normalize()),DoubleSide,.038,far+.35)).toBeNull();
      }
    }
  });
});

it('drops the old landscape on departure and recreates a clean mound when revisiting',()=>{
  const hill=makeHill(false);
  const before=hill.get('back'),after=hill.get('return');
  const path=after.getObjectByName('flagstone-path') as Mesh;
  const grove=before.getObjectByName('peach-grove') as Mesh;
  let released=0;
  for(const m of [path,grove])m.geometry.addEventListener('dispose',()=>released++);
  expect(path.material).toBe(grove.material);
  hill.releaseOthers(true);
  expect(released).toBe(1);
  expect(hill.get('return')).toBe(after);
  const visit=hill.get('back');
  expect(visit).not.toBe(before);
  expect(visit.getObjectByName('flower-hoe')).toBeDefined();
  hill.releaseOthers(false);
  expect(released).toBe(2);
  hill.dispose();
  expect(released).toBe(2);
});
