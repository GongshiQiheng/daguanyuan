import {useLayoutEffect,useMemo,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import {DoubleSide,Mesh,MeshStandardMaterial,type Object3D} from 'three';
import {kerchief,pulseAt,tintedNails} from './pulse';

/** Only a cloth enters from off camera. The unseen speaker and doctor
 * do not acquire a stage identity or a speaking part. */
export function PulseProps({phase,hand}:{phase:RefObject<number>;hand:Object3D}){
  const {nails,silk}=useMemo(()=>({
    nails:new Mesh(tintedNails(),new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness:.41})),
    silk:new Mesh(kerchief(),new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness:.84})),
  }),[]);
  useLayoutEffect(()=>{
    nails.name='balsam-stain';
    silk.name='pulse-kerchief';
    nails.receiveShadow=silk.receiveShadow=silk.castShadow=true;
    hand.add(nails,silk);
    return ()=>{
      hand.remove(nails,silk);
      for(const item of [silk,nails]){item.geometry.dispose();item.material.dispose()}
    };
  },[hand,silk,nails]);
  const update=()=>{
    const {lay}=pulseAt(phase.current);
    silk.visible=lay>0;
    const away=1-lay;
    silk.position.set(.386*away,-.078*away,.159*away+.029*Math.sin(Math.PI*lay));
    silk.rotation.set(.14*away,.42*away,.182*away);
  };
  useLayoutEffect(update);
  useFrame(update,-1.5);
  return null;
}
