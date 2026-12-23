import {describe,expect,it} from 'vitest';
import {BoxGeometry, Frustum, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, Vector3} from 'three';
import {cityCulling,urbanBlock} from '../src/scene/urbanVisibility';
import {waterLevel} from '../src/scene/waterGeometry';
import {gardenLighting} from '../src/scene/GardenLights';
import {pathLamps} from '../src/scene/Lamplight';
import type {Manifest} from '../src/data/types';
import site from '../public/scene-manifest.json';

function houses(at:number[][],crown=false){
  const part=new BoxGeometry(1,1,1);
  const trunk=new InstancedMesh(part,new MeshBasicMaterial(),at.length);
  const roof=new InstancedMesh(part,new MeshBasicMaterial(),at.length);
  const base=new Matrix4(),basis=crown?new Matrix4().makeScale(.57,.57,.57).setPosition(0,2.13,0):base;
  if(!crown)roof.instanceMatrix=trunk.instanceMatrix;
  for(const [index,p] of at.entries()){
    const m=new Matrix4().setPosition(new Vector3(...p));
    trunk.setMatrixAt(index,m);roof.setMatrixAt(index,m.multiply(basis));
  }
  const block=urbanBlock([{mesh:roof,basis},{mesh:trunk,basis:base}],at);
  return {block,roof,trunk,refresh:cityCulling([block])};
}
function numbers(m:InstancedMesh){
  return Array.from({length:m.count},(_,i)=>{
    const x=new Matrix4();m.getMatrixAt(i,x);
    return x.elements.slice(12,15).map(a=>Math.round(a*100)/100);
  });
}
function view(x:number,y:number,z:number){
  const c=new PerspectiveCamera(22,1,.05,2400);
  c.position.set(x,y,z);
  return c;
}
describe('urban instancing',()=>{
  it('restores world transforms after any number of compactions, including an empty frame',()=>{
    const a=[-18,0,-40],b=[10,0,-42],c=[-17,0,-50];
    const {roof,trunk,refresh}=houses([a,b,c]);
    const camera=view(10,0,0);
    refresh(camera);
    expect(numbers(roof)).toEqual([b]);
    expect(roof.count).toEqual(trunk.count);
    const version=trunk.instanceMatrix.version;
    refresh(camera);expect(roof.instanceMatrix.version).toBe(version);
    camera.position.x=29;refresh(camera);expect(roof.count).toBe(0);
    camera.position.x=-17;
    for(let i=0;i<20;i++){
      refresh(camera);
      expect(numbers(trunk)).toEqual(i%2?[b]:[a,c]);
      camera.position.x=i%2?-17:10;
    }
    expect(trunk.instanceMatrix.count).toBe(3);
  });
  it('keeps the crown and trunk in a shared envelope and respects offscreen shadow casters',()=>{
    const {block,trunk,roof}=houses([[0,0,-9],[100,0,-10]],true);
    expect(block.bounds[0].containsPoint(new Vector3(0,-.5,-9))).toBe(true);
    expect(block.bounds[0].containsPoint(new Vector3(0,2.4,-9))).toBe(true);
    const f=(x:number)=>{
      const c=view(x,0,0);c.updateMatrixWorld();
      return new Frustum().setFromProjectionMatrix(c.projectionMatrix.multiply(c.matrixWorldInverse));
    };
    block.cull(f(100),f(0));expect(roof.count).toBe(2);
    expect(numbers(trunk)).toEqual([[100,0,-10],[0,0,-9]]);
    block.cull(f(100));
    expect(numbers(trunk)).toEqual([[100,0,-10]]);
    expect(numbers(roof)).toEqual([[100,2.13,-10]]);
  });
  it('keeps the real reflection of an offscreen roof and clips buildings entirely behind the fog',()=>{
    const mirror=[0,4,-11];
    const {refresh,trunk}=houses([mirror,[0,4,-650]]);
    const c=view(0,2,0);c.lookAt(0,2*waterLevel-4,-11);
    refresh(c);expect(numbers(trunk)).toEqual([mirror]);
    c.lookAt(0,2,-650);refresh(c);expect(numbers(trunk)).toEqual([mirror]);
    c.position.set(0,2,-620);refresh(c);expect(numbers(trunk)).toEqual([[0,4,-650]]);
  });
});
describe('the fixed pair of courtyard lights',()=>{
  const manifest=site as unknown as Manifest;
  it('can use either light for a carried lantern without allocating a new shadow caster',()=>{
    for(const selected of [null,...manifest.places.map(p=>p.id)]){
      const day=gardenLighting(manifest,selected,'day',true);
      const night=gardenLighting(manifest,selected,'night',true);
      expect(day.carried).toBe(false);
      expect(night.carried).toBe(['yihongyuan','hengwuyuan','qiushuangzhai','daoxiangcun'].includes(selected??''));
      for(const l of [night.first,night.second,day.first,day.second]){
        expect(l.at.every(Number.isFinite)).toBe(true);
        expect(l.intensity).toBeGreaterThanOrEqual(0);expect(l.reach).toBeGreaterThan(0);
      }
    }
  });
  it('matches placed route lanterns without stacking two flares at the front gate',()=>{
    const keys=pathLamps(manifest.pathNodes).map(v=>v.join(','));
    expect(keys.length).toBeGreaterThan(4);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.filter(k=>k==='0,0.22,142')).toHaveLength(1);
  });
});
