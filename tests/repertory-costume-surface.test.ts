import {describe,expect,it,vi} from 'vitest';
import {
  Group,Mesh,MeshBasicMaterial,MeshPhysicalMaterial,MeshStandardMaterial,ShaderLib,Texture,
  type Material,type WebGLRenderer,
} from 'three';
import {viewResources} from '../src/repertory/viewResources';
import {applyCostumeSurface} from '../src/repertory/costumeSurface';

function assemble(material:Material,source=ShaderLib.standard){
  const shader={...source,uniforms:{}} as Parameters<Material['onBeforeCompile']>[0];
  material.onBeforeCompile(shader,{} as WebGLRenderer);
  return shader;
}

describe('close-up costume and hair surfaces',()=>{
  it('leaves skin, eyes, jewellery, narrow edging and unrelated materials untouched',()=>{
    const names=['Warm skin','Wet eyes','Ink and lashes','Polished jade and enamel',
      'Brushed gold thread','11_front.003','1_front.001','material.001','Woven silk lining'];
    const others:Material[]=names.map(name=>new MeshStandardMaterial({name,map:new Texture()}));
    others.push(new MeshBasicMaterial({name:'Woven silk'}),new MeshStandardMaterial({name:'11_front1'}));
    for(const m of others){
      const {onBeforeCompile,customProgramCacheKey,version}=m;
      applyCostumeSurface(m);
      expect(m.onBeforeCompile).toBe(onBeforeCompile);
      expect(m.customProgramCacheKey).toBe(customProgramCacheKey);
      expect(m.version).toBe(version);
    }
  });

  it('anchors the weave before skinning and filters both repeats before lighting without adding samplers',()=>{
    const source=new MeshStandardMaterial({name:'Woven silk',normalMap:new Texture(),roughness:.60});
    const cloth=source.clone();
    applyCostumeSurface(cloth);
    const {vertexShader:v,fragmentShader:f,uniforms}=assemble(cloth);
    expect(assemble(source).vertexShader).toBe(ShaderLib.standard.vertexShader);
    expect(v.indexOf('vCostumeRest=')).toBeGreaterThan(v.indexOf('#include <begin_vertex>'));
    expect(v.indexOf('vCostumeRest=')).toBeLessThan(v.indexOf('#include <skinning_vertex>'));
    expect(f.indexOf('fwidth(panel)')).toBeGreaterThan(f.indexOf('#include <normal_fragment_maps>'));
    expect(f.indexOf('fwidth(panel)')).toBeLessThan(f.indexOf('fract(cell'));
    expect(f.indexOf('roughnessFactor-=')).toBeLessThan(f.indexOf('#include <lights_physical_fragment>'));
    expect(f).toContain('flower');
    expect(f).not.toMatch(/texture(?:2D)?\(|gl_FragCoord/);
    expect(uniforms).toEqual({});
    expect(cloth.normalMap).toBe(source.normalMap);
    expect(cloth.map).toBeNull();
    expect(cloth.roughness).toBe(source.roughness);
  });

  it('fits only the collar to its rest anchor and keeps the original silk and trim separate',()=>{
    const material=new MeshStandardMaterial({name:'Woven silk'});
    const model=new Group(),neck=new Group();
    neck.name='test_neckMount';
    neck.position.set(0,1.284,-.01);
    const body=new Mesh(undefined,material),trim=new Mesh(undefined,material);
    body.name='test_body_Woven_silk';
    trim.name='test_trim_Woven_silk';
    model.add(trim,body,neck);
    const clone=model.clone(),view=viewResources();
    view.prepare(model);
    view.prepare(clone);
    const shader=assemble(body.material);
    expect(shader.uniforms.uNeckMount.value).toEqual(neck.position);
    expect(shader.uniforms.uNeckMount.value).not.toBe(neck.position);
    expect(shader.vertexShader).toContain('vNeckOffset=position-uNeckMount');
    expect(shader.fragmentShader).toContain('fwidth(vNeckOffset)');
    expect(assemble(trim.material).uniforms).toEqual({});
    expect(assemble(material).vertexShader).toBe(ShaderLib.standard.vertexShader);
    expect(body.material.customProgramCacheKey()).not.toBe(trim.material.customProgramCacheKey());
    expect((clone.getObjectByName(body.name) as Mesh).material).toBe(body.material);
    const cleaned=vi.spyOn(body.material,'dispose');
    view.dispose();
    expect(cleaned).toHaveBeenCalledOnce();
  });

  it('preserves the printed panels and leaves their simplified delivery variants alone',()=>{
    const keys=['11_front1.001','11_front1.003','11_front1.005'].map(name=>{
      const m=new MeshPhysicalMaterial({name,map:new Texture(),normalMap:new Texture()});
      applyCostumeSurface(m);
      const {vertexShader,fragmentShader}=assemble(m,ShaderLib.physical);
      expect(vertexShader).toContain('vCostumeRest=vec3(uv');
      expect(fragmentShader).toContain('yarn');
      expect(fragmentShader).not.toContain('flower');
      return m.customProgramCacheKey();
    });
    expect(new Set(keys).size).toBe(1);
    const low=new MeshPhysicalMaterial({name:'11_front1',map:new Texture()});
    applyCostumeSurface(low);
    expect(assemble(low,ShaderLib.physical).fragmentShader).toBe(ShaderLib.physical.fragmentShader);
  });

  it('combs locks without requiring UVs or a directional light',()=>{
    const hair=new MeshStandardMaterial({name:'Combed dark hair'});
    applyCostumeSurface(hair);
    const {vertexShader,fragmentShader}=assemble(hair);
    expect(vertexShader).toContain('vCostumeRest=position');
    expect(vertexShader).not.toMatch(/\buv\b/);
    expect(fragmentShader).toContain('dFdx(lock)');
    expect(fragmentShader).toContain('dFdy(lock)');
    expect(fragmentShader).toMatch(/#if NUM_DIR_LIGHTS > 0[^#]*directionalLights\[0\][^#]*#endif/);
    expect(fragmentShader).not.toMatch(/texture(?:2D)?\(|gl_FragCoord/);
    const silk=new MeshStandardMaterial({name:'Woven silk'});
    applyCostumeSurface(silk);
    expect(silk.customProgramCacheKey()).not.toBe(hair.customProgramCacheKey());
  });

  it('chains the existing hook once, preserves its cache key and skips incompatible overrides',()=>{
    const m=new MeshStandardMaterial({name:'Woven silk'});
    const before=vi.fn();
    m.onBeforeCompile=before;
    m.customProgramCacheKey=()=>'existing';
    applyCostumeSurface(m);
    const {version}=m;
    applyCostumeSurface(m);
    expect(m.version).toBe(version);
    expect(m.customProgramCacheKey()).toContain('existing');
    expect(assemble(m).vertexShader.match(/varying vec3 vCostumeRest/g)).toHaveLength(1);
    expect(before).toHaveBeenCalledOnce();
    const custom={...ShaderLib.standard,fragmentShader:'void main() {}'};
    const shader=assemble(m,custom);
    expect(shader.fragmentShader).toBe(custom.fragmentShader);
    expect(shader.vertexShader).toBe(custom.vertexShader);
  });
});
