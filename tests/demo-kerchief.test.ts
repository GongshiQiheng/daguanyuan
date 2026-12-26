import {describe,expect,it,vi} from 'vitest';
import {BufferAttribute,Matrix4,PerspectiveCamera,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {foldedSilk} from '../src/demo/props/foldedSilk';
import {windowCloth} from '../src/repertory/viewpoint';
import {item} from '../src/demo/pins';
import {steps} from '../src/demo/journey';
import {frameFor,scoreFor} from '../src/demo/score';

vi.mock('virtual:demo-book',async()=>{
  const {demoBook}=await vi.importActual<{demoBook:()=>unknown}>('../scripts/demo/book.mjs');
  return {default:demoBook()};
});

describe('滴翠亭 · 递帕',()=>{
  it('keeps the two gripped corners on the same hand contacts as the cast',()=>{
    const prop=foldedSilk();
    const v=new Vector3(),contact=new Vector3();
    try{
      for(let i=0;i<=80;i++){
        const t=i/80;
        prop.at(t);
        const {position,giver,receiver}=windowCloth(t);
        expect(prop.root.position.toArray()).toEqual(position);
        for(const {geometry} of prop.leaves){
          const a=geometry.getAttribute('position');
          for(const [strength,corner,x] of [[giver,0,-.041],[receiver,48,.043]]){
            if(strength<.94)continue;
            contact.set(x,0,0);
            expect(v.fromBufferAttribute(a,corner).distanceTo(contact)).toBeLessThan(.003);
          }
        }
      }
    }finally{prop.dispose();}
  });

  it('leaves a crease at the turn without crossing the return fold',()=>{
    const prop=foldedSilk();
    const [back,face]=prop.leaves.map(leaf=>{
      const g=leaf.geometry.clone();
      // Both leaves meet at their upper edge by design. Omit those faces
      // from the intersection query and keep the other vertices live.
      g.setIndex(new BufferAttribute(g.index!.array.slice(6*48),1));
      g.setAttribute('position',leaf.geometry.getAttribute('position'));
      g.boundsTree=new MeshBVH(g);
      return g;
    });
    const identity=new Matrix4();
    try{
      for(let i=0;i<=80;i++){
        prop.at(i/80);
        back.boundsTree!.refit();face.boundsTree!.refit();
        expect(back.boundsTree!.intersectsGeometry(face,identity),'crossed at '+i).toBe(false);
        const normals=face.getAttribute('normal');
        let max=-1;
        for(let k=0;k<normals.count;k++)max=Math.max(max,normals.getZ(k));
        expect(max).toBeLessThan(-.15);
      }
    }finally{back.dispose();face.dispose();prop.dispose();}
  });

  it('frames the embroidered hem above the text and pins the correct handkerchief',()=>{
    const prop=foldedSilk();
    const beat=steps.find(b=>b.id==='exchange')!,score=scoreFor(beat);
    const cam=new PerspectiveCamera(33,16/9,.038,85);
    const v=new Vector3();
    try{
      for(let i=0;i<=9;i++){
        const t=.46+i*.01;
        prop.at(t);
        const frame=frameFor(beat,score,t,cam.aspect,'kerchief','normal');
        cam.position.fromArray(frame.eye);cam.fov=frame.fov;cam.updateProjectionMatrix();
        cam.lookAt(...frame.aim);cam.updateMatrixWorld();
        const at=item('kerchief',t,0);
        const pin=new Vector3(...at).project(cam);
        let top=1,bottom=0;
        for(const {geometry} of prop.leaves){
          const a=geometry.getAttribute('position');
          for(let k=0;k<a.count;k++){
            v.fromBufferAttribute(a,k).add(prop.root.position).project(cam);
            top=Math.min(top,(1-v.y)/2);
            bottom=Math.max(bottom,(1-v.y)/2);
          }
        }
        expect(top).toBeGreaterThan(.15);
        expect(bottom).toBeLessThan(.7);
        expect(bottom-top).toBeGreaterThan(.34);
        expect((1-pin.y)/2).toBeGreaterThan(top);
        expect((1-pin.y)/2).toBeLessThan(bottom);
      }
    }finally{prop.dispose();}
  });

  it('replays the pendulum exactly, removes sway in stills and tears down both leaves and their shared satin',()=>{
    const prop=foldedSilk(),[,{geometry}]=prop.leaves;
    const read=()=>geometry.getAttribute('position').array.slice();
    prop.at(.185);
    const a=read();
    prop.at(.185,true);const b=read();
    expect(a.some((x,i)=>x!==b[i])).toBe(true);
    prop.at(.98);
    prop.at(.185);
    expect(read().every((x,i)=>x===a[i])).toBe(true);
    const refs=[prop.map,...prop.leaves.flatMap(m=>[m.material,m.geometry])];
    let count=0;
    for(const res of refs)res.addEventListener('dispose',()=>count++);
    expect(prop.leaves.every(m=>m.material.map===prop.map)).toBe(true);
    prop.dispose();
    expect(count).toBe(5);
  });
});
