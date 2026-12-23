import {afterEach,describe,expect,it,vi} from 'vitest';
import type {RootState} from '@react-three/fiber';
import {BoxGeometry,Group,Mesh,MeshStandardMaterial,PerspectiveCamera,Scene,Vector3} from 'three';
import {treeEyeSampler} from '../src/scene/LivingTrees';
import {labelSightline} from '../src/scene/GardenDaily';

afterEach(()=>{vi.restoreAllMocks()});

describe('garden samples after a suspended replay',()=>{
  it('updates the near tree selection immediately on return and still throttles movement',()=>{
    const now=vi.spyOn(performance,'now').mockReturnValue(60_000);
    const sample=treeEyeSampler(), start=new Vector3(), camera=new Vector3(24,0,0);
    const first=sample(start,camera,false)!;
    camera.x=29;
    now.mockReturnValue(60_100);
    expect(sample(first,camera,true)).toBeUndefined();
    now.mockReturnValue(62_000);
    expect(sample(first,camera,false)).toBeUndefined();
    expect(sample(first,camera,true)?.x).toBe(29);
    expect(first.x).toBe(24);
  });

  it('checks a moving nameplate against a wall after R3F resets elapsedTime at the same camera',()=>{
    const now=vi.spyOn(performance,'now').mockReturnValue(60_000);
    const scene=new Scene(), camera=new PerspectiveCamera(50,1,.1,20);
    camera.position.set(0,1,5);
    camera.updateMatrixWorld();
    const wall=new Mesh(new BoxGeometry(.7,2,.1),new MeshStandardMaterial());
    wall.material.name='plaster';
    wall.material.userData.referenceFinished=true;
    wall.position.set(0,1,2);
    const person=new Group();
    scene.add(person,wall);
    scene.updateMatrixWorld();
    const state={scene,camera,size:{width:500},clock:{elapsedTime:60}} as RootState;
    const label={style:{}} as HTMLButtonElement;
    const update=labelSightline(1);
    update(state,person,label);
    expect(label.style.visibility).toBe('hidden');
    person.position.x=1;
    now.mockReturnValue(60_100);
    update(state,person,label);
    expect(label.style.visibility).toBe('hidden');
    state.clock.elapsedTime=.01;
    now.mockReturnValue(62_000);
    update(state,person,label);
    expect(label.style.visibility).toBe('visible');
    person.position.x=0;
    camera.position.x=.15;
    update(state,person,label);
    expect(label.style.visibility).toBe('hidden');
    wall.geometry.dispose();wall.material.dispose();
  });
});
