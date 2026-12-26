import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import * as THREE from 'three';
import {finishMaterials} from '../src/scene/materials';

// Identifiers reserved for future use or for later versions of GLSL. This
// catches a class of ES 3.00 failures offline. Browser tests additionally
// check real WebGL program compilation and shader diagnostics.
const reserved=new Set(`
 attribute varying asm class union enum typedef template this resource goto
 inline noinline public static extern external interface flat long short
 half fixed unsigned superp input output hvec2 hvec3 hvec4 fvec2 fvec3 fvec4
 sampler3DRect filter sizeof cast namespace using common partition active
 asm row_major patch sample subroutine coherent volatile restrict readonly
 writeonly buffer shared precise atomic_uint noperspective smooth layout
`.trim().split(/\s+/));
function illegalDeclarations(glsl:string){
 const plain=glsl.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
 const declarations=plain.matchAll(/\b(?:void|float|int|bool|uint|[biu]?vec[234]|mat[234]|sampler2D|samplerCube)\s+([a-zA-Z_]\w*)/g);
 return Array.from(declarations,m=>m[1]).filter(name=>reserved.has(name)||name.startsWith('gl_'));
}

it('flags reserved GLSL identifiers in newly introduced terrain and sky declarations',()=>{
 expect(illegalDeclarations('float patch=1.; vec2 sample;')).toEqual(['patch','sample']);
 expect(illegalDeclarations('float gardenMoss=1.; // float patch=1.;')).toEqual([]);
 for(const file of ['GardenHorizon.tsx','LivingTrees.tsx','GardenDaily.tsx','seasonMaterials.ts','materials.ts',
  'gateSurfaces.ts','moonFinish.ts','gateBlossom.ts','dicuiFinish.ts']){
  expect(illegalDeclarations(readFileSync('src/scene/'+file,'utf8')),file).toEqual([]);
 }
});

it('retains timber, paint and masonry detail in close view and after seasonal shading',()=>{
 for(const name of ['wood','plaster','paper','stone','tile']){
  const material=new THREE.MeshStandardMaterial({name});
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);
  finishMaterials(mesh);
  const shader={...THREE.ShaderLib.standard,uniforms:{} as Record<string,unknown>};
  material.onBeforeCompile(shader as any,{} as THREE.WebGLRenderer);
  expect(shader.fragmentShader).toContain('craftNoise(');
  expect(shader.fragmentShader).toContain('craftWeight');
  expect(illegalDeclarations(shader.vertexShader),name+' vertex').toEqual([]);
  expect(illegalDeclarations(shader.fragmentShader),name+' fragment').toEqual([]);
  mesh.geometry.dispose();material.dispose();
 }
});

it('checks the assembled material shaders with all three real terrain texture slots active',()=>{
 const maps=[new THREE.Texture(),new THREE.Texture(),new THREE.Texture()] as const;
 for(const name of ['earth','Sunwen21_Root_Surface','goldroof','screen','paving','plaster','botanical_bamboo','limestone']){
  const material=new THREE.MeshStandardMaterial({name});
  material.userData.deliveryPigment=true;
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);
  finishMaterials(mesh,...maps);
  const shader={...THREE.ShaderLib.standard,uniforms:{} as Record<string,unknown>};
  material.onBeforeCompile(shader as any,{} as THREE.WebGLRenderer);
  if(name==='earth'||name==='Sunwen21_Root_Surface'){
   expect(shader.fragmentShader).toContain('texture2D(gardenSoil');
   expect(shader.fragmentShader).toContain('texture2D(gardenLight');
   expect(shader.fragmentShader).toContain('texture2D(gardenZones');
   expect(shader.uniforms.gardenSoil).toMatchObject({value:maps[1]});
   expect(shader.fragmentShader).toContain('bambooCourt');
   expect(shader.fragmentShader).toContain('footing');
  }else if(name==='goldroof'){
   expect(shader.fragmentShader).toContain('mat3(viewMatrix)');
   expect(shader.fragmentShader).toContain('fwidth(lane)');
   expect(shader.fragmentShader).toContain('normal=normalize(normal+flute');
   expect(shader.fragmentShader).toContain('uGardenSeason');
  }
  expect(illegalDeclarations(shader.vertexShader),name+' vertex').toEqual([]);
  expect(illegalDeclarations(shader.fragmentShader),name+' fragment').toEqual([]);
  mesh.geometry.dispose();material.dispose();
 }
 for(const t of maps)t.dispose();
});

it('separates the darkened vermilion enclosure from painted indoor plaster',()=>{
 const keys=['ceremonial','vermillion-wall'].map(profile=>{
  const material=new THREE.MeshStandardMaterial({name:'plaster'});
  material.userData={deliveryPigment:true,sunwenProfile:profile};
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);
  finishMaterials(mesh);
  const shader={...THREE.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader as any,{} as THREE.WebGLRenderer);
  expect(shader.fragmentShader.includes('limeWash')).toBe(profile==='vermillion-wall');
  expect(illegalDeclarations(shader.fragmentShader)).toEqual([]);
  const key=material.customProgramCacheKey();
  mesh.geometry.dispose();material.dispose();
  return key;
 });
 expect(keys[0]).not.toBe(keys[1]);
});
