import {DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three';
import {WitnessBatch,WitnessShade} from './nightWitnessTools';
import {witnessBox} from './nightWitnessBox';
import {littleShoes} from './nightWitnessShoes';
import {witnessTea} from './nightWitnessTea';
import {witnessFinish} from './nightWitnessFinish';

export function nightWitness(low:boolean){
  const g=new WitnessBatch(low),shade=new WitnessShade();
  witnessBox(g,shade);littleShoes(g,shade);witnessTea(g,shade);
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.74});
  material.onBeforeCompile=witnessFinish;
  const items=new Mesh(g.bake(),material);
  items.receiveShadow=true;
  items.name='night-witness-items';
  const soft=shade.mesh();
  const root=new Group();
  root.add(items,soft);
  return {root,items,soft,dispose(){
    items.geometry.dispose();material.dispose();
    soft.geometry.dispose();soft.material.dispose();
  }};
}
