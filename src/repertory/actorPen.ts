import {Color,Float32BufferAttribute,LatheGeometry,Mesh,MeshStandardMaterial,Vector2,Vector3} from 'three';
import {silkBrush} from './actorInscription';

// A single tapered, inked brush with a bamboo shaft, two brass ferrules
// and a lacquer cap. The grip sits on the unadorned six-mm barrel.
const black='#292026',wet='#171820',gold='#c79752',bamboo='#965b34';
const profile:[number,number,string][]=[
  [0,0,wet],[.37,1.1,wet],[1.34,4,wet],[3.67,14,wet],
  [4.48,23,'#624d40'],[4.3,29,'#a18b71'],[4.95,30,black],[5,39,black],
  [5.12,39.3,gold],[5.12,42.1,gold],[4.95,42.5,black],[4.83,48,black],
  [4.43,49,gold],[4.43,50,gold],[3.18,51,bamboo],[3.14,126,'#aa6b3b'],
  [3.02,210,bamboo],[3.51,211,gold],[3.51,213,gold],[3.43,213.5,black],
  [3.52,226,black],[2.73,227.4,gold],[0,228,gold],
];

export function inscriptionPen(){
  const geo=new LatheGeometry(profile.map(([r,h])=>new Vector2(.001*r,.001*h)),14);
  const color=new Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
  const tint=new Color();
  for(let i=0;i<color.count;i++){
    const ring=i%profile.length,angle=Math.floor(i/profile.length)*Math.PI/7;
    tint.set(profile[ring][2]).multiplyScalar(.946+.054*Math.cos(angle*5));
    color.setXYZ(i,tint.r,tint.g,tint.b);
  }
  geo.setAttribute('color',color);
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.087});
  const mesh=new Mesh(geo,material),up=new Vector3(0,1,0),axis=new Vector3();
  mesh.name='silk-writing-brush';
  function update(t:number){
    const {tip,hold}=silkBrush(t);
    mesh.position.fromArray(tip);
    axis.fromArray(hold).sub(mesh.position).normalize();
    mesh.quaternion.setFromUnitVectors(up,axis);
  }
  update(0);
  return {mesh,update,dispose(){geo.dispose();material.dispose()}};
}
