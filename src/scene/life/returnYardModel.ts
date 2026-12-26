import {DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three';
import type {Result} from '../../fate/sequel';
import {WitnessBatch,WitnessShade} from '../nightWitnessTools';
import {hibiscus} from './returnYardFlowers';
import {leftBehind,needlework,returnedTea,tiedParcel,workStand} from './returnYardWork';

// Both versions of the courtyard have the same paving at local y=.137.
// Keep the central lane clear and turn the stand inwards on a narrow lens.
const wide={x:.84,y:.137,z:2.245,yaw:-.19,scale:1};
const narrow={x:.6,y:.137,z:2.67,yaw:.4,scale:.866};
export function yardPlacement(width:number,height:number){
  return width/height<.9?narrow:wide;
}

export function returnYard(result:Result,night:boolean,low:boolean){
  const g=new WitnessBatch(low),shade=new WitnessShade();
  workStand(g,shade,night);
  hibiscus(g,shade,result==='elegy'||result==='refused');
  switch(result){
    case 'remain':needlework(g,shade,night);break;
    case 'free':tiedParcel(g,shade,night);break;
    case 'shelter':returnedTea(g,shade,night);break;
    case 'elegy':
    case 'refused':leftBehind(g,shade,result==='elegy');break;
  }
  const shape=g.bake();
  shape.deleteAttribute('uv');
  shape.deleteAttribute('visitKind');
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.71});
  const items=new Mesh(shape,material),soft=shade.mesh(),root=new Group();
  items.receiveShadow=true;
  items.name='return-yard-'+result;
  soft.name='return-yard-shade';
  root.add(items,soft);
  return {root,items,soft,dispose(){
    shape.dispose();material.dispose();
    soft.geometry.dispose();soft.material.dispose();
  }};
}
