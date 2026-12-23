import * as THREE from 'three';
import type {Manifest} from '../data/types';

export const waterLevel=-.12;

/** Blender and WebGL consume the same authored shoreline, including dry islands. */
export function waterShape(lake:Manifest['lake']){
 const outline=lake.outline??Array.from({length:128},(_,i)=>{const a=i*Math.PI/64;return [lake.center[0]+lake.radius[0]*Math.cos(a),lake.center[1]+lake.radius[1]*Math.sin(a)]});
 const shape=new THREE.Shape(outline.map(p=>new THREE.Vector2(p[0],p[1])));
 for(const hole of lake.holes??[])shape.holes.push(new THREE.Path(hole.map(p=>new THREE.Vector2(p[0],p[1]))));
 return shape;
}
// Three's sphere around a flat lake also encloses several dry courtyards.
// Before redrawing the entire garden in the mirror, look for a frustum
// plane with the complete lake on its far side. A camera over open water
// can see the surface without a single shore vertex being inside its view.
export function waterInView(geometry:THREE.ShapeGeometry){
 const clip=new THREE.Matrix4(),frustum=new THREE.Frustum();
 const points=geometry.getAttribute('position');
 const vertices=Array.from({length:points.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(points,i));
 const edge=.002; // retain a two-millimetre margin at a grazing shoreline
 const bounds=new THREE.Box3().setFromPoints(vertices).expandByScalar(edge);
 return (camera:THREE.Camera,world:THREE.Matrix4)=>{
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(world);
  frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
  if(!frustum.intersectsBox(bounds))return false;
  return frustum.planes.every(plane=>vertices.some(p=>plane.distanceToPoint(p)>=-edge));
 };
}
export {waterMapPath} from '../data/waterMapPath';
