import {applyCostumeSurface} from './costumeSurface';
import {applyBrowInk,applyComplexion,applyPortraitFinish,attachCollarPlane} from './complexion';
import {BufferGeometry,Material,Mesh,MeshStandardMaterial,Texture,Vector4,type Object3D,type Vector3} from 'three';

/**
 * Three registers dispose callbacks on the geometry (including a private
 * morph texture), the material and each sampled texture. A retained GLTF may
 * survive many short-lived canvases. Give each displayed copy its own
 * disposable wrappers, never duplicate the decoded arrays or image sources.
 * An actor appears only once in a given scene and renderer.
 */
function geometryView(source:BufferGeometry){
  const g=new BufferGeometry();
  g.name=source.name;
  g.setIndex(source.index);
  for(const [key,value] of Object.entries(source.attributes))g.setAttribute(key,value);
  g.morphAttributes={...source.morphAttributes};
  g.morphTargetsRelative=source.morphTargetsRelative;
  for(const group of source.groups)g.addGroup(group.start,group.count,group.materialIndex);
  g.setDrawRange(source.drawRange.start,source.drawRange.count);
  g.boundingBox=source.boundingBox?.clone()??null;
  g.boundingSphere=source.boundingSphere?.clone()??null;
  g.userData={...source.userData};
  return g;
}

function cached<K,V>(make:(key:K)=>V){
  const records=new Map<K,V>();
  return {records,get(key:K){
    let value=records.get(key);
    if(!value){value=make(key);records.set(key,value)}
    return value;
  }};
}

export function viewResources(){
  const meshes=cached(geometryView);
  const maps=cached((source:Texture)=>source.clone());
  function materialView<T extends Material>(source:T,neckMount?:Vector3){
    const m=source.clone();
    for(const [property,value] of Object.entries(source)){
      if(value instanceof Texture)Reflect.set(m,property,maps.get(value));
    }
    applyCostumeSurface(m,neckMount);
    applyPortraitFinish(m);
    return m;
  }
  const materials=cached((source:Material)=>materialView(source));
  const brows=cached((source:MeshStandardMaterial)=>{
    const m=materialView(source);
    applyBrowInk(m);
    return m;
  });
  // The neck and facial uniforms belong to a particular geometry, even
  // if two meshes share a source material. Clones reuse the same view.
  const fitted=new Map<BufferGeometry,MeshStandardMaterial>();
  const planes=new WeakMap<Material,Vector4>();
  return {
    geometry:meshes.get,
    prepare(model:Object3D,torso: Object3D=model){
      const heads:Mesh<BufferGeometry,MeshStandardMaterial>[]=[];
      model.traverse(m=>{
        if(!(m instanceof Mesh))return;
        m.geometry=meshes.get(m.geometry);
        if(m.name.endsWith('_brows')&&m.material instanceof MeshStandardMaterial&&m.material.name==='Ink and lashes'){
          m.material=brows.get(m.material);
          return;
        }
        if(m.name.endsWith('_body_Woven_silk')&&m.material instanceof MeshStandardMaterial&&m.material.name==='Woven silk'){
          const name=m.name.replace(/_body_Woven_silk$/,'_neckMount');
          const neck=m.parent?.children.find(child=>child.name===name);
          if(neck){
            let cloth=fitted.get(m.geometry);
            if(!cloth){
              cloth=materialView(m.material,neck.position);
              fitted.set(m.geometry,cloth);
            }
            m.material=cloth;
            return;
          }
        }
        if(m.name.endsWith('_face')&&m.material instanceof MeshStandardMaterial&&m.material.name==='Warm skin'){
          let face=fitted.get(m.geometry);
          if(!face){
            face=materialView(m.material);
            heads.push(m);
            fitted.set(m.geometry,face);
          }
          m.material=face;
          const cloth=torso.getObjectByName(m.name.slice(0,-4)+'body_Woven_silk');
          if(cloth instanceof Mesh&&cloth.geometry.boundingBox){
            const plane=planes.get(face)??new Vector4(0,0,0,1);
            planes.set(face,plane);
            attachCollarPlane(m,cloth,plane);
          }
          return;
        }
        m.material=Array.isArray(m.material)?m.material.map(materials.get):materials.get(m.material);
      });
      // Face and brows can arrive in either order. Fit only after both
      // have private views, keeping the loaded GLB intact.
      for(const head of heads){
        const prefix=head.name.slice(0,-4);
        const ink=model.getObjectByName(prefix+'brows');
        applyComplexion(head.material,model.getObjectByName(prefix+'rightEye'),head.geometry,
          ink instanceof Mesh&&ink.material?.name==='Ink and lashes'?ink.geometry:undefined,planes.get(head.material));
      }
    },
    dispose(){
      for(const pool of [meshes,materials,maps,brows]){
        for(const resource of pool.records.values())resource.dispose();
      }
      for(const material of fitted.values())material.dispose();
    },
  };
}
