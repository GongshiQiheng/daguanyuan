import {DoubleSide,InstancedMesh,MeshLambertMaterial,Object3D} from 'three';
import {petal} from './keepsakes.ts';
import {paint,seeds,smooth,tau,vec,wash,Surface,type Side} from './surface.ts';
import {hillSite} from './terrain.ts';

/** A sparse fall behind the cast. Keep the broad petals close to their
 * branches rather than crossing a face or passing right through the lens. */
export function driftingPetals(side:Side,full:boolean){
  const {sign,height}=hillSite(side);
  const shape=new Surface();
  petal(shape,vec(0,0,0),0,.018,paint(0xfff1ea),.41);
  const leaf=shape.geometry('apricot-petals');
  const silk=new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  const count=full?23:13;
  const body=new InstancedMesh(leaf,silk,count);
  body.name='falling-corolla';body.frustumCulled=false;
  const dummy=new Object3D(),rand=seeds(7301);
  const groups=Array.from({length:count},(_,i)=>{
    body.setColorAt(i,wash(0xff9896,0xfff1d9,rand()));
    return {
      x:sign*(-2.05+rand()*3.94),z:-1.44-rand()*.99,
      size:.57+.64*rand(),start:i/count+.028*rand(),speed:.094+rand()*.069,
      stagger:tau*rand(),sway:rand()*.46+.15,
    };
  });
  function animate(seconds:number){
    for(let i=0;i<count;i++){
      const {x,z,size,start,speed,stagger,sway}=groups[i];
      const t=(start+seconds*speed)%1;
      const spin=stagger+t*37;
      const dx=x+sway*Math.sin(t*8.6+stagger)+.49*t;
      const dz=z+.133*Math.sin(13.1*t+stagger);
      const ground=height(dx,dz);
      const h=ground+(2.89-ground)*(1-t)+.039*Math.sin(spin);
      dummy.position.set(dx,Math.max(ground+.012,h),dz);
      dummy.rotation.set(stagger+.78*Math.sin(spin),spin*.63,.87*Math.cos(spin*.63));
      dummy.scale.setScalar(size*smooth(0,.071,t)*(1-smooth(.92,1,t)));
      dummy.updateMatrix();body.setMatrixAt(i,dummy.matrix);
    }
    body.instanceMatrix.needsUpdate=true;
  }
  animate(0);
  return {body,animate,dispose:()=>{leaf.dispose();silk.dispose();body.dispose();}};
}
