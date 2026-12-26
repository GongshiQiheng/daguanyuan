import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {Mesh,MeshStandardMaterial,PlaneGeometry,Texture} from 'three';
import {bakeArrivalMaps} from '../scripts/arrivalMaps';
import {groundSampler,refineGround} from '../src/scene/groundSampler';
import {finishMaterials} from '../src/scene/materials';

it('packs only four verified first-view maps and stays inside the transfer budget',async()=>{
  const maps=await bakeArrivalMaps(process.cwd());
  const sum=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
  expect(maps.map(m=>m.path)).toEqual([
    'textures/landscape-light-low.webp','textures/ground/garden-ground.webp',
    'textures/ground/garden-ground-zones-fast.webp','textures/vegetation/canopy-atlas-fast.webp',
  ]);
  expect(maps.reduce((total,m)=>total+m.bytes,0)).toBeLessThanOrEqual(52000);
  for(const m of maps){
    const input=readFileSync('public/'+m.path);
    const preview=Buffer.from(m.url.replace(/^data:image\/webp;base64,/,''),'base64');
    expect(m.source).toBe(sum(input));
    expect(m.sha256).toBe(sum(preview));
    expect(m.bytes).toBe(preview.length);
    expect(m.bytes).toBeLessThan(input.length);
    const info=await sharp(preview).metadata();
    expect(info.format).toBe('webp');
    expect([info.width,info.height]).toEqual([m.width,m.height]);
    if(m.path.includes('canopy'))expect(info.hasAlpha).toBe(true);
  }
});

it('updates old and freshly rebuilt ground uniforms without disposing a shared full-size map',()=>{
  const preview=[new Texture(),new Texture(),new Texture()] as const;
  const full=[new Texture(),new Texture(),new Texture()];
  const obsolete=preview.map(t=>vi.spyOn(t,'dispose'));
  const retained=full.map(t=>vi.spyOn(t,'dispose'));
  function compile(){
    const material=new MeshStandardMaterial({name:'earth'});
    const floor=new Mesh(new PlaneGeometry(),material);
    finishMaterials(floor,...preview);
    const shader={uniforms:{} as Record<string,{value:Texture}>,vertexShader:'',fragmentShader:''};
    material.onBeforeCompile(shader as Parameters<typeof material.onBeforeCompile>[0],{} as Parameters<typeof material.onBeforeCompile>[1]);
    const {gardenLight,gardenSoil,gardenZones}=shader.uniforms;
    floor.geometry.dispose();material.dispose();
    return [gardenLight,gardenSoil,gardenZones];
  }
  const old=compile();
  expect(()=>refineGround([...preview],full.slice(0,2))).toThrow('地表贴图组不完整');
  preview.forEach((t,i)=>expect(old[i].value).toBe(t));
  refineGround([...preview],full);
  refineGround([...preview],full);
  refineGround(full,full);
  const rebuilt=compile();
  full.forEach((t,i)=>{
    expect(old[i]).toBe(rebuilt[i]);
    expect(old[i]).toBe(groundSampler(preview[i]));
    expect(rebuilt[i].value).toBe(t);
    expect(obsolete[i]).toHaveBeenCalledOnce();
    expect(retained[i]).not.toHaveBeenCalled();
  });
  expect(groundSampler(undefined).value).toBeNull();
});
