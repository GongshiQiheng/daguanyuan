import {createRequire} from 'node:module';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {
  BufferAttribute,BufferGeometry,Group,Mesh,MeshStandardMaterial,Object3D,
  ShaderLib,Texture,Vector3,Vector4,type WebGLRenderer,
} from 'three';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {applyComplexion,faceMarks} from '../src/repertory/complexion';
import {viewResources} from '../src/repertory/viewResources';

const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function head(file:string){
  const nodes=(await io.read('public/models/characters-stream/'+file+'.glb')).getRoot().listNodes();
  const face=nodes.find(node=>node.getName().endsWith('_face'))!;
  const part=face.getMesh()!.listPrimitives()[0];
  const geometry=new BufferGeometry();
  for(const [key,semantic] of [['position','POSITION'],['color','COLOR_0']]){
    const attribute=part.getAttribute(semantic)!;
    geometry.setAttribute(key,new BufferAttribute(attribute.getArray()!,attribute.getElementSize(),attribute.getNormalized()));
  }
  const anchor=nodes.find(node=>node.getName().endsWith('_rightEye'))!;
  const eye=new Object3D();
  eye.name=anchor.getName();
  eye.position.fromArray(anchor.getTranslation());
  const brow=nodes.find(node=>node.getName().endsWith('_brows'))!.getMesh()!.listPrimitives()[0];
  const brows=new BufferGeometry();
  brows.setAttribute('position',new BufferAttribute(brow.getAttribute('POSITION')!.getArray()!,3));
  brows.setIndex(new BufferAttribute(brow.getIndices()!.getArray()!,1));
  return {geometry,brows,eye,name:face.getName(),skin:part.getMaterial()!.getName()};
}

type Head=Awaited<ReturnType<typeof head>>;
let high:Head,low:Head,baoyu:Head;
beforeAll(async()=>{
  const draco=createRequire(import.meta.url)('draco3dgltf');
  io.registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
  high=await head('daiyu');
  low=await head('daiyu-low');
  baoyu=await head('baoyu-low');
});

function assemble(material:MeshStandardMaterial,source=ShaderLib.standard){
  const shader={...source,uniforms:{}} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
  material.onBeforeCompile(shader,{} as WebGLRenderer);
  return shader;
}

function painted({skin,eye,geometry}:Head){
  const material=new MeshStandardMaterial({name:skin,vertexColors:true});
  applyComplexion(material,eye,geometry);
  return material;
}

describe('portrait complexion',()=>{
  it('locates the painted lip seam and nose tip in millimetres across both delivery levels',()=>{
    const a=faceMarks(high.geometry)!,b=faceMarks(low.geometry)!,other=faceMarks(baoyu.geometry)!;
    expect(high.geometry.attributes.position.count).toBeGreaterThan(low.geometry.attributes.position.count);
    expect(a.distanceTo(new Vector3(-20,10,111))).toBeLessThan(2);
    expect(b.distanceTo(a)).toBeLessThan(2);
    expect(other.distanceTo(new Vector3(-22,7,116))).toBeLessThan(2);
    const handles=viewResources();
    expect(faceMarks(handles.geometry(low.geometry))).toBe(b);
    handles.dispose();
  });

  it('tracks the rest face before morphing and adds only two per-actor vector uniforms',()=>{
    const material=painted(low);
    const {vertexShader:v,fragmentShader:f,uniforms}=assemble(material);
    expect(v).toMatch(/#include <begin_vertex>\s+vRestFace=position\*1000\.;[\s\S]*#include <morphtarget_vertex>/);
    expect(v).toMatch(/#include <beginnormal_vertex>[\s\S]*objectNormal=normalize\(mix[\s\S]*#include <defaultnormal_vertex>/);
    expect(v).not.toMatch(/\btransformed\s*[-+*/]?=/);
    expect(f).toContain('varying vec3 vRestFace;');
    expect(f).toMatch(/#include <color_fragment>[\s\S]*diffuseColor\.rgb\*=mix[\s\S]*#include <lights_physical_fragment>/);
    expect(f).toMatch(/totalSpecular\*=[\s\S]*#include <transmission_fragment>/);
    expect(f).toContain('vViewPosition.z');
    const lookups=(glsl:string)=>glsl.match(/\bsampler\w+\s+\w+|\btexture\w*\s*\(/g)??[];
    expect(lookups(f)).toEqual(lookups(ShaderLib.standard.fragmentShader));
    expect(lookups(v)).toEqual(lookups(ShaderLib.standard.vertexShader));
    expect(Object.keys(uniforms).sort()).toEqual(['faceLandmarks','features']);
    expect(uniforms.features.value).toEqual(faceMarks(low.geometry));
    const {x,y}=low.eye.position;
    expect(uniforms.faceLandmarks.value).toEqual(new Vector4(Math.abs(x)*1000,y*1000,.68,0));
    expect(f).toContain('fwidth(vRestFace.xy)');
    expect(f).toContain('diffuseColor.g/max(.01,diffuseColor.r)');
    expect(f).not.toContain('smoothstep(16.,23.,features.z-vRestFace.z)');
    const other=painted(baoyu);
    expect(other.customProgramCacheKey()).toBe(material.customProgramCacheKey());
    expect(assemble(other).uniforms.faceLandmarks.value.z).toBe(1.16);
    expect(Object.values(material).some(v=>v instanceof Texture)).toBe(false);
  });

  it('keeps the original shaders when colour data, landmarks or the matching eye are missing',()=>{
    const missing=low.geometry.clone().deleteAttribute('color');
    const mismatch=low.geometry.clone().setAttribute('color',new BufferAttribute(new Float32Array(3),3));
    const unpainted=low.geometry.clone();
    unpainted.attributes.color.array.fill(.6);
    for(const geometry of [missing,mismatch,unpainted]){
      expect(faceMarks(geometry)).toBeUndefined();
      expect(assemble(painted({...low,geometry})).vertexShader).toBe(ShaderLib.standard.vertexShader);
    }
    const skin=new MeshStandardMaterial({name:low.skin});
    const original=skin.onBeforeCompile;
    applyComplexion(skin,undefined,low.geometry);
    expect(skin.onBeforeCompile).toBe(original);
    expect(assemble(painted({...low,skin:'Wet eyes'})).fragmentShader).toBe(ShaderLib.standard.fragmentShader);
  });

  it('avoids a partial shader patch when any required Three chunk is unavailable',()=>{
    const material=painted(high);
    for(const anchor of ['#include <begin_vertex>','#include <beginnormal_vertex>','#include <color_fragment>',
        '#include <normal_fragment_maps>','#include <transmission_fragment>']){
      const {vertexShader,fragmentShader}=ShaderLib.standard;
      const custom={vertexShader:vertexShader.replace(anchor,''),fragmentShader:fragmentShader.replace(anchor,''),uniforms:{}};
      expect(assemble(material,custom)).toEqual(custom);
    }
  });

  it.each([['daiyu-low',0],['jiazheng-low',.48],['jiadairu-low',.82],['jiamu-low',.94],['liulaolao-low',1]] as const)(
    'keeps the articulated brows but filters subpixel crease geometry on %s',async(file,grade)=>{
      const {geometry,brows,eye,name,skin}=await head(file);
      const index=brows.index!,original=index.array.slice();
      const handles=viewResources(),model=new Group();
      const ink=new MeshStandardMaterial({name:'Ink and lashes',vertexColors:true});
      const face=new Mesh(geometry,new MeshStandardMaterial({name:skin,vertexColors:true}));
      const eyebrow=new Mesh(brows,ink),lashes=new Mesh(new BufferGeometry(),ink);
      face.name=name;
      eyebrow.name=name.replace(/_face$/,'_brows');
      lashes.name=name.replace(/_face$/,'_lashes');
      if(grade>.9)model.add(eyebrow,lashes,face,eye);
      else model.add(face,eye,eyebrow,lashes);
      handles.prepare(model);
      const shader=assemble(face.material);
      expect(shader.uniforms.faceLandmarks.value.w).toBe(grade);
      expect(eyebrow.geometry.attributes.position).toBe(brows.attributes.position);
      const visible=eyebrow.geometry.index!;
      if(grade)expect(visible.count).toBeLessThan(index.count);
      else expect(visible).toBe(index);
      expect(visible.count).toBeGreaterThan(0);
      const heights=Array.from(visible.array,i=>brows.attributes.position.getY(i)-eye.position.y);
      expect(Math.min(...heights)).toBeGreaterThan(.004);
      expect(Math.max(...heights)).toBeLessThan(.025);
      expect(eyebrow.material).not.toBe(lashes.material);
      expect(assemble(eyebrow.material).vertexShader).toContain('float dry=');
      expect(assemble(lashes.material).vertexShader).toBe(ShaderLib.standard.vertexShader);
      const release=vi.fn();
      eyebrow.material.addEventListener('dispose',release);
      handles.dispose();
      expect(release).toHaveBeenCalledTimes(1);
      expect(brows.index).toBe(index);
      expect(index.array).toEqual(original);
    });

  it('reuses the eye atlas and combines the combed locks with the original directional weave',()=>{
    const root=new Group(),handles=viewResources();
    const map=new Texture(),eyes=new MeshStandardMaterial({name:'Wet eyes',map});
    const left=new Mesh(new BufferGeometry(),eyes),right=new Mesh(new BufferGeometry(),eyes);
    const hair=new Mesh(new BufferGeometry(),new MeshStandardMaterial({name:'Combed dark hair'}));
    root.add(left,right,hair);
    handles.prepare(root);
    expect(left.material).toBe(right.material);
    expect(left.material.map?.source).toBe(map.source);
    const shader=assemble(left.material).fragmentShader;
    expect(shader).toContain('vMapUv-center');
    expect(shader).toContain('smoothstep(.18,.54,radius)');
    expect(shader).not.toMatch(/\btexture\w*\s*\(/);
    expect(assemble(eyes).fragmentShader).toBe(ShaderLib.standard.fragmentShader);
    const locks=assemble(hair.material).fragmentShader;
    expect(locks).toContain('vec3 along=dFdx(vViewPosition)');
    expect(locks).toContain('roughnessFactor-.075*detail*strand');
    handles.dispose();
  });

  it('reuses painted materials per head, even with a shared source skin',()=>{
    const handles=viewResources();
    const source=new MeshStandardMaterial({name:low.skin,vertexColors:true});
    const actor=(head:Head)=>{
      const model=new Group(),mesh=new Mesh(head.geometry,source);
      mesh.name=head.name;
      model.add(mesh,head.eye.clone());
      handles.prepare(model);
      return mesh.material;
    };
    const first=actor(low),version=first.version;
    const second=actor(baoyu);
    expect(first).not.toBe(second);
    expect(actor(low)).toBe(first);
    expect(first.version).toBe(version);
    expect(assemble(first).uniforms.faceLandmarks.value.z).toBe(.68);
    expect(assemble(second).uniforms.faceLandmarks.value.z).toBe(1.16);
    handles.dispose();
  });

  it('keeps the neckline shade on the coat when a scaled actor bows or is replaced by a clone',()=>{
    const handles=viewResources();
    const model=new Group(),skull=new Group();
    const face=new Mesh(low.geometry,new MeshStandardMaterial({name:low.skin,vertexColors:true}));
    face.name=low.name;
    const silk=new Mesh(new BufferGeometry(),new MeshStandardMaterial({name:'Woven silk'}));
    silk.geometry.setAttribute('position',new BufferAttribute(new Float32Array([0,1.33,0,0,.91,0]),3));
    silk.geometry.computeBoundingBox();
    silk.name=face.name.replace(/_face$/,'_body_Woven_silk');
    skull.add(face,low.eye.clone());
    model.add(skull,silk);
    const clone=model.clone();
    handles.prepare(model);
    handles.prepare(clone);
    const shader=assemble(face.material);
    expect(shader.vertexShader).toContain('vCollarDistance=dot(collarPlane,modelMatrix');
    expect(shader.fragmentShader).toContain('vCollarDistance');
    const plane=shader.uniforms.collarPlane.value as Vector4;
    for(const [i,actor] of [model,clone,model].entries()){
      actor.position.set(13,1-i*3,17);
      actor.rotation.set(.07+i*.29,.44,-.15);
      actor.scale.setScalar(.83+i*.16);
      actor.children[0].rotation.x=-.34;
      actor.updateMatrixWorld(true);
      const head=actor.getObjectByName(face.name) as Mesh;
      expect(head.material).toBe(face.material);
      head.onBeforeRender(...[] as unknown as Parameters<Mesh['onBeforeRender']>);
      const top=new Vector4(0,1.33,0,1).applyMatrix4(actor.matrixWorld);
      expect(plane.dot(top)).toBeCloseTo(0,5);
      const above=new Vector4(0,1.348,0,1).applyMatrix4(actor.matrixWorld);
      expect(plane.dot(above)).toBeCloseTo(.018,5);
    }
    handles.dispose();
  });

  it('isolates the face from hands sharing Warm skin, including disposal of the temporary materials',()=>{
    const source=new MeshStandardMaterial({name:low.skin,vertexColors:true});
    const root=new Group();
    const face=new Mesh(low.geometry,source);
    face.name=low.name;
    const left=new Mesh(new BufferGeometry(),source),right=new Mesh(new BufferGeometry(),source);
    left.name='daiyu_leftHand';
    right.name='daiyu_rightHand';
    root.add(left,face,right,low.eye.clone());
    const handles=viewResources();
    handles.prepare(root);
    expect(face.material).not.toBe(left.material);
    expect(left.material).toBe(right.material);
    expect(left.material).not.toBe(source);
    expect(face.material).not.toBe(source);
    expect(assemble(face.material).uniforms.features.value).toBe(faceMarks(low.geometry));
    for(const m of [source,left.material,right.material]){
      expect(assemble(m).fragmentShader).toBe(ShaderLib.standard.fragmentShader);
    }
    for(const m of [face.material,left.material])expect(Object.values(m).some(v=>v instanceof Texture)).toBe(false);
    const freed=vi.fn(),retained=vi.fn();
    face.material.addEventListener('dispose',freed);
    left.material.addEventListener('dispose',freed);
    source.addEventListener('dispose',retained);
    handles.dispose();
    expect(freed).toHaveBeenCalledTimes(2);
    expect(retained).not.toHaveBeenCalled();
  });
});
