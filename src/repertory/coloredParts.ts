import {BufferAttribute,BufferGeometry,Color,CylinderGeometry,Euler,Matrix4,Quaternion,SphereGeometry,Vector3} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {XYZ} from './staging';

// Local vertex colours keep the ink and fabric together in one draw per
// articulated section. Each bake transfers ownership to its caller.
export function coloredParts(){
  const pieces:BufferGeometry[]=[];
  const add=(g:BufferGeometry,c:string)=>{
    const ink=new Color(c),attr=new BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,ink.r,ink.g,ink.b);
    g.setAttribute('color',attr);pieces.push(g);
  };
  function feather(c:string,p:XYZ,size:XYZ,tilt=0,yaw=0,n=12){
    const g=new SphereGeometry(1,n,Math.max(6,Math.round(n*.65)));
    const q=new Quaternion().setFromEuler(new Euler(0,yaw,tilt,'YXZ'));
    add(g.applyMatrix4(new Matrix4().compose(new Vector3(...p),q,new Vector3(...size))),c);
  }
  function quill(c:string,a:XYZ,b:XYZ,r:number,tip=r){
    const v=new Vector3(...b).sub(new Vector3(...a));
    const g=new CylinderGeometry(tip,r,v.length(),9);
    const center=v.clone().multiplyScalar(.5).add(new Vector3(...a));
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),v.normalize()));
    add(g.translate(center.x,center.y,center.z),c);
  }
  function bake(){
    const g=mergeGeometries(pieces);
    for(const p of pieces)p.dispose();
    pieces.length=0;
    return g;
  }
  return {add,feather,quill,bake};
}
