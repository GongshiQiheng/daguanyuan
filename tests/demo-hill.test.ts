import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {Group,Mesh,PerspectiveCamera,Raycaster,Vector3,type Material,type Texture} from 'three';
import {makeHill} from '../src/demo/hill/hill';
import {evidenceAt,pickups} from '../src/demo/hill/gathering';
import {hillSite} from '../src/demo/hill/terrain';
import {driftingPetals} from '../src/demo/hill/drift';
import type {Side} from '../src/demo/hill/surface';

const shots:Side[]=['front','bend','back'];
const named=(g:Group,n:string)=>g.getObjectByName(n)!;
const bouquet=(g:Group,red=false)=>named(g,red?'bouquet-red':'bouquet-balsam');

describe.each([true,false])('flower hill · full %s',full=>{
  let hill:ReturnType<typeof makeHill>;
  beforeAll(()=>{hill=makeHill(full);});
  afterAll(()=>hill.dispose());

  it('leaves a clear y=0 floor for the fixed shoulder, turn and departure marks',()=>{
    for(const side of shots){
      const site=hillSite(side);
      for(let i=-19;i<=19;i++)for(let j=-11;j<=22;j++){
        if(site.height(i/10,j/10)!==0)throw Error('The acting floor is not level');
      }
      const batch=hill.get(side);
      for(const key of ['peach-grove','spring-foliage','meadow']){
        const p=(named(batch,key) as Mesh).geometry.getAttribute('position');
        let intrusions=0;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
          if(Math.abs(x)<1.9&&z>=-1.15&&z<=2.2&&y>.075&&y<1.83)intrusions++;
        }
        expect(intrusions,side+' / '+key).toBe(0);
      }
    }
  });

  it('hides the other side at eye height, opening a line of sight after the turn',()=>{
    for(const side of shots){
      const wall=named(hill.get(side),'peach-grove');
      const x=side==='back'?-3.5:3.5;
      for(const y of [1.28,1.48,1.67]){
        const ray=new Raycaster(new Vector3(0,y,0),new Vector3(x,0,-3.1).normalize(),.1,4.9);
        expect(ray.intersectObject(wall).length>0,side).toBe(side!=='bend');
      }
    }
    expect(hill.get('front').getObjectByName('flower-hoe')).toBeUndefined();
    expect(hill.get('bend').getObjectByName('flower-hoe')).toBeUndefined();
    expect(hill.get('back').getObjectByName('flower-hoe')).toBeDefined();
  });

  it('anchors the two picking marks to separate flower clusters',()=>{
    const g=hill.get('front');
    evidenceAt(g,'front',{beat:'petals'},0,0,pickups(),true);
    const eye=new PerspectiveCamera(35,16/9,.038,85);
    eye.position.set(-.53,.87,1.54);eye.lookAt(-.55,.02,.65);eye.updateMatrixWorld();
    const point=(red:boolean)=>bouquet(g,red).position.clone().project(eye);
    const a=point(false),b=point(true);
    expect(a.x).toBeLessThan(-.24);expect(b.x).toBeGreaterThan(.24);
    expect(Math.abs(a.y)).toBeLessThan(.35);
    expect(Math.abs(b.y)).toBeLessThan(.35);
    expect(a.z).toBeLessThan(1);expect(b.z).toBeLessThan(1);
  });

  it('holds the chosen flowers through close-up, then lifts them once without erasing their neighbour',()=>{
    const g=hill.get('front'),clock=pickups();
    const scene={beat:'petals',gathered:['balsam']};
    for(let i=0;i<33;i++)evidenceAt(g,'front',{...scene,focus:'balsam'},.9,.064,clock,false);
    expect(bouquet(g).position.y).toBe(0);
    expect(bouquet(g).visible).toBe(true);
    for(let i=0;i<7;i++)evidenceAt(g,'front',scene,.9,.064,clock,false);
    expect(bouquet(g).position.y).toBeGreaterThan(.19);
    expect(bouquet(g,true).position.y).toBe(0);
    for(let i=0;i<33;i++)evidenceAt(g,'front',scene,.9,.064,clock,false);
    expect(bouquet(g).visible).toBe(false);
    expect(bouquet(g,true).visible).toBe(true);
    evidenceAt(g,'front',{...scene,gathered:['balsam','red'],focus:'red'},1,0,clock,true);
    expect(bouquet(g,true).visible).toBe(true);
    evidenceAt(g,'front',{...scene,gathered:['balsam','red']},1,0,clock,true);
    expect(bouquet(g,true).visible).toBe(false);
    evidenceAt(g,'front',{beat:'petals',gathered:[]},0,0,clock,true);
    expect(bouquet(g,true).visible).toBe(true);
    expect(bouquet(g).visible).toBe(true);
  });

  it('separates an unmarked hill from a gift and its next-day imprint',()=>{
    const g=hill.get('back');
    const set=(beat:string,t=1,placed=false)=>evidenceAt(g,'back',{beat,placed},t,0,pickups(),false);
    set('who-else');
    expect(named(g,'leaf-pair').visible).toBe(false);
    expect(bouquet(g).visible).toBe(false);
    set('scatter',.1);
    expect(bouquet(g).position.y).toBeGreaterThan(.45);
    set('scatter');
    expect(bouquet(g).position.y).toBeLessThan(.08);
    expect(named(g,'leaf-pair').visible).toBe(true);
    set('rest',.44);
    const flight=named(g,'lifted-0');
    expect(flight.visible).toBe(true);expect(flight.position.y).toBeGreaterThan(.17);
    set('explain',1,true);
    expect(bouquet(g).visible).toBe(true);
    expect(flight.visible).toBe(false);
    set('return-flowers',1,true);
    expect(named(g,'leaf-pair').visible).toBe(true);
    expect(bouquet(g).visible||bouquet(g,true).visible).toBe(false);
    set('explain');
    expect(named(g,'leaf-pair').visible).toBe(false);
  });

  it('stays within the draw and triangle budgets and keeps airborne petals behind the actors',()=>{
    for(const side of shots){
      const drift=driftingPetals(side,full);
      const g=hill.get(side);
      expect(hill.get(side)).toBe(g);
      let calls=1,faces=drift.body.count*drift.body.geometry.index!.count/3;
      g.traverse(obj=>{
        if(!(obj instanceof Mesh))return;
        const geom=obj.geometry;
        calls++;faces+=geom.index!.count/3;
        for(const key of ['position','color','normal','uv']){
          expect(geom.getAttribute(key).array.every(Number.isFinite),key).toBe(true);
        }
      });
      expect(calls).toBeLessThanOrEqual(12);
      expect(faces).toBeLessThan(full?160000:77000);
      for(const t of [0,3.28,12.34,60.2]){
        drift.animate(t);
        for(let i=0;i<drift.body.count;i++){
          expect(drift.body.instanceMatrix.array[i*16+14]).toBeLessThan(-1.2);
        }
      }
      drift.dispose();
    }
  });
});

it('disposes every retained batch, including a hidden side, without releasing shared maps twice',()=>{
  const hill=makeHill(false);
  const all=new Set<Material>();
  const textures=new Set<Texture>();
  let surfaces=0,released=0,fabrics=0,maps=0;
  for(const side of shots)hill.get(side).traverse(node=>{
    if(!(node instanceof Mesh))return;
    surfaces++;
    node.geometry.addEventListener('dispose',()=>released++);
    all.add(node.material);
    if(node.material.map)textures.add(node.material.map);
  });
  for(const mat of all)mat.addEventListener('dispose',()=>fabrics++);
  for(const t of textures)t.addEventListener('dispose',()=>maps++);
  hill.dispose();
  expect(released).toBe(surfaces);
  expect(fabrics).toBe(all.size);
  expect(maps).toBe(2);
});
