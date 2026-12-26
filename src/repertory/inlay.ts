import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {XYZ} from './staging';

const zero:XYZ=[0,0,0];
const vec=(p:XYZ)=>new T.Vector3(...p);

// Each independently moving part gets one vertex-coloured mesh. These
// miniatures use local geometry only, including all chain and silk work.
export class Inlay {
  parts:T.BufferGeometry[]=[];
  add(g:T.BufferGeometry,c:string,at:XYZ=zero,rot:XYZ=zero){
    const part=g.index?g.toNonIndexed():g;
    if(part!==g)g.dispose();
    part.deleteAttribute('uv');
    // Most pieces of joinery are axis aligned. Applying three identity
    // matrices still walks every position and normal on each piece.
    if(rot[0])part.rotateX(rot[0]);
    if(rot[1])part.rotateY(rot[1]);
    if(rot[2])part.rotateZ(rot[2]);
    if(at[0]||at[1]||at[2])part.translate(...at);
    const tint=new T.Color(c),colors=new Float32Array(part.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i);
    part.setAttribute('color',new T.BufferAttribute(colors,3));
    this.parts.push(part);
  }
  box(p:XYZ,size:XYZ,c:string,r=0,roll=0){
    this.add(r?new RoundedBoxGeometry(...size,1,r):new T.BoxGeometry(...size),c,p,[0,0,roll]);
  }
  bead(at:XYZ,scale:XYZ,c:string){
    this.add(new T.SphereGeometry(1,14,9).scale(...scale),c,at);
  }
  ring(at:XYZ,r:number,wire:number,c:string,sy=1){
    this.add(new T.TorusGeometry(r,wire,6,28).scale(1,sy,1),c,at);
  }
  line(path:XYZ[],r:number,c:string){
    const curve=path.length===2?new T.LineCurve3(vec(path[0]),vec(path[1])):new T.CatmullRomCurve3(path.map(vec));
    this.add(new T.TubeGeometry(curve,path.length===2?1:path.length*3,r,6,false),c);
  }
  mesh(name:string,roughness=.42,metalness=.18){
    const mesh=new T.Mesh(mergeGeometries(this.parts),new T.MeshStandardMaterial({vertexColors:true,roughness,metalness}));
    this.parts.forEach(p=>p.dispose());
    mesh.name=name;
    return mesh;
  }
}
