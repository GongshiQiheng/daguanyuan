import {Mesh,Vector3,type Object3D} from 'three';
import {describe,expect,it,vi} from 'vitest';
import {cloneActorRig,disposeActorRig} from '../src/repertory/actorRig';
import {prepareIndoorFolds} from '../src/repertory/indoorPose';
import {readModel} from './siteActorFixture';

const mesh=(model:Object3D,name:string)=>model.getObjectByName(name) as Mesh;

describe('fixed indoor seat on the shipped rigs',()=>{
  it.each(['wangxifeng-low','wangxifeng','xiangyun-low','jiamu-low','qingwen-low','baoyu-low'])(
    'matches the full-weight seated shape without changing the source or another performer (%s)',async key=>{
      const id=key.split('-')[0],source=await readModel(key);
      const sitter=cloneActorRig(source),other=cloneActorRig(source);
      const names=(id==='wangxifeng'?['body_Woven_silk','ming_11_front','ming_11_front1']:['skirt_Woven_silk'])
        .map(part=>id+'_'+part);
      const data=names.map(name=>{
        const original=mesh(source,name).geometry;
        expect(mesh(sitter,name).geometry).toBe(original);
        const base=original.attributes.position;
        return {name,original,snapshot:base.array.slice(),release:vi.spyOn(original,'dispose')};
      });
      // The animated laugh starts with the same drop, knee and zero lean
      // as the old single-key sitter. Its first key is still a GPU morph.
      const animated=prepareIndoorFolds(other,id,'laughSeated');
      animated.update('laugh',0);
      const fixed=prepareIndoorFolds(sitter,id,'seated');
      for(const t of [0,.82,.12,1])fixed.update('open',t);
      const disposed=data.map(({name,original})=>{
        const still=mesh(sitter,name),moving=mesh(other,name),g=still.geometry;
        expect(g).not.toBe(original);
        expect(g).not.toBe(moving.geometry);
        expect(g.morphAttributes.position).toBeUndefined();
        expect(still.morphTargetInfluences).toBeUndefined();
        expect(moving.morphTargetInfluences).toEqual([1,0]);
        const v=new Vector3(),baked=g.attributes.position,rest=original.attributes.position;
        expect(baked.array.buffer).not.toBe(rest.array.buffer);
        let maxError=0,shift=0;
        for(let i=0;i<rest.count;i++){
          moving.getVertexPosition(i,v);
          maxError=Math.max(maxError,Math.abs(baked.getX(i)-Math.fround(v.x)),
            Math.abs(baked.getY(i)-Math.fround(v.y)),Math.abs(baked.getZ(i)-Math.fround(v.z)));
          shift=Math.max(shift,Math.abs(baked.getY(i)-rest.getY(i)));
        }
        expect(maxError).toBe(0);
        expect(shift).toBeGreaterThan(.001);
        return vi.spyOn(g,'dispose');
      });
      fixed.dispose();
      animated.update('laugh',.5);
      expect(mesh(other,names[0]).morphTargetInfluences).toEqual([0,1]);
      animated.dispose();
      for(const spy of disposed)expect(spy).toHaveBeenCalledOnce();
      for(const {original,snapshot,release} of data){
        expect(release).not.toHaveBeenCalled();
        expect(original.morphAttributes.position).toBeUndefined();
        expect(original.attributes.position.array.every((v:number,i:number)=>v===snapshot[i])).toBe(true);
      }
      disposeActorRig(sitter);disposeActorRig(other);
    });

  it.each([
    ['xiren','liftLid',2],['qingwen','tipChest',8],['baoyu','laughStep',2],
  ] as const)('keeps the moving keys for %s (%s)',async(id,mode,count)=>{
    const model=cloneActorRig(await readModel(id+'-low'));
    const folds=prepareIndoorFolds(model,id,mode);
    const skirt=mesh(model,id+'_skirt_Woven_silk');
    expect(skirt.geometry.morphAttributes.position).toHaveLength(count);
    folds.update('',0);
    const first=skirt.morphTargetInfluences!.slice();
    folds.update('',.46);
    expect(skirt.morphTargetInfluences).not.toEqual(first);
    folds.update('',0);
    expect(skirt.morphTargetInfluences).toEqual(first);
    folds.dispose();disposeActorRig(model);
  });
});
