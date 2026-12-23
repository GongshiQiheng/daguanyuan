import {expect,it} from 'vitest';
import * as THREE from 'three';
import manifest from '../public/scene-manifest.json';
import type {Manifest} from '../src/data/types';
import {seasonalPlants,botanicalForm} from '../src/scene/seasonPlanting';
import {gardenSeason,canopyPalette,seasonIndex} from '../src/scene/seasonMaterials';
import {finishMaterials} from '../src/scene/materials';

const garden=manifest as unknown as Manifest;
const plants=[...garden.sunwenPlanting!,...garden.understory!];
it('leaves the default summer garden intact and uses only grounded source anchors',()=>{
 expect(seasonalPlants(garden,'summer')).toEqual([]);
 expect(seasonIndex.summer).toBe(0);
 for(const season of ['spring','autumn','winter'] as const){
  const added=seasonalPlants(garden,season);
  expect(added).toEqual(seasonalPlants(garden,season));
  for(const p of added){
   const source=plants.find(t=>t.placeId===p.placeId&&t.position===p.position);
   expect(source).toBeDefined();
   if(p.kind==='seedpod')expect(source).toMatchObject({kind:'lotus'});
   else expect(source).not.toMatchObject({kind:'lotus'});
  }
 }
});
it('distinguishes courtyard plantings, flowering seasons, evergreen crowns and winter plums',()=>{
 const spring=seasonalPlants(garden,'spring');
 expect(spring.find(p=>p.placeId==='xiaoxiangguan')?.kind).toBe('peach');
 expect(spring.find(p=>p.placeId==='yihongyuan')?.kind).toBe('crabapple');
 expect(seasonalPlants(garden,'winter').find(p=>p.placeId==='longcuian')?.kind).toBe('plum');
 expect(seasonalPlants(garden,'autumn').find(p=>p.placeId==='ouxiangxie'&&p.kind==='seedpod')).toBeDefined();
 expect(seasonalPlants(garden,'autumn').find(p=>p.kind==='osmanthus')).toBeDefined();
 expect(canopyPalette('autumn',1)).not.toEqual(canopyPalette('autumn',2));
});
it('keeps all botanical forms finite and uses a lighter mesh at a distance',()=>{
 for(const kind of ['peach','crabapple','osmanthus','plum','seedpod'] as const){
  const fine=botanicalForm(kind,true),far=botanicalForm(kind,false);
  expect(fine.attributes.position.count).toBeGreaterThan(far.attributes.position.count);
  expect(fine.attributes.position.count/3).toBeLessThan(6500);
  expect(far.attributes.position.count/3).toBeLessThan(1200);
  for(const geometry of [fine,far]){
   for(const a of Object.values(geometry.attributes)){
    expect(a.count).toEqual(geometry.attributes.position.count);
    expect(a.array.every(Number.isFinite)).toBe(true);
   }
   expect(geometry.boundingSphere!.radius).toBeLessThan(3.5);
   geometry.dispose();
  }
 }
});
it('composes seasonal snow with original roof painting and terrain shading',()=>{
 for(const name of ['goldroof','earth','botanical_bamboo']){
  const material=new THREE.MeshStandardMaterial({name});
  material.userData.deliveryPigment=true;
  const object=new THREE.Mesh(new THREE.BoxGeometry(),material);
  finishMaterials(object);
  const shader={...THREE.ShaderLib.standard,uniforms:{} as Record<string,unknown>};
  material.onBeforeCompile(shader as any,{} as THREE.WebGLRenderer);
  expect(shader.uniforms.uGardenSeason).toBe(gardenSeason);
  expect(shader.fragmentShader).toContain('float seasonUp=');
  expect(shader.fragmentShader).toContain(name==='goldroof'?'float glaze=':name==='earth'?'gardenShade':'gardenLeafTransmission');
  material.dispose();object.geometry.dispose();
 }
});
