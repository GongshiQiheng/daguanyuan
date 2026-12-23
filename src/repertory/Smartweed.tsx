import {useEffect,useMemo,useRef,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Mesh,Vector3} from 'three';

const pi=Math.PI;
export function reedBank(){
  const positions:number[]=[],colors:number[]=[],index:number[]=[];
  let seed=1979;
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tip=(p:Vector3,c:Color)=>{
    positions.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);
    return positions.length/3-1;
  };
  const tube=(a:Vector3,b:Vector3,width:number,w:number,c:Color,d:Color)=>{
    const axis=b.clone().sub(a).normalize();
    const u=new Vector3(0,0,1).cross(axis).normalize();
    const v=axis.clone().cross(u);
    const base=positions.length/3;
    for(let k=0;k<4;k++){
      const n=u.clone().multiplyScalar(Math.sin(k*pi/2)).addScaledVector(v,Math.cos(k*pi/2));
      const i=tip(a.clone().addScaledVector(n,width),c);
      tip(b.clone().addScaledVector(n,w),d);
      const j=k===3?base:i+2;
      index.push(i,j,i+1,i+1,j,j+1);
    }
  };
  const iron=new Color('#795a44'),reed=new Color('#947b43'),green=new Color('#648652');
  const leaf=(a:Vector3,angle:number,h:number,stem:Color,thin:boolean)=>{
    const dx=Math.sin(angle),dz=Math.cos(angle),w=thin?.021:.042;
    for(let i=0;i<8;i++){
      const f=i/7,width=Math.max(.018,Math.sin(pi*f)**.671)*w;
      const center=a.clone().add(new Vector3(dx*f,.72*Math.sin(2.38*f)-.564*f*f,dz*f).multiplyScalar(h));
      for(let j=-1;j<=1;j++){
        const v=tip(center.clone().add(new Vector3(width*j*dz,-Math.abs(j)*.47*width,-width*j*dx)),
          stem.clone().lerp(reed,.138+.476*f*f).multiplyScalar(j===0?1.376:1));
        if(i&&j>-1)index.push(v-1,v-4,v,v,v-4,v-3);
      }
    }
  };
  for(let i=0;i<58;i++){
    const thin=i%3!==0;
    const start=new Vector3((r()-.51)*2.68,-.034,(r()-.5)*.557);
    const h=(thin?.609:.544)+r()*.716;
    const bend=.533*(r()-.38);
    const stalk=green.clone().lerp(reed,r());
    let prev=start;
    for(let j=1;j<=6;j++){
      const f=j/6;
      const next=start.clone().add(new Vector3(bend*f*f,h*f,.088*Math.sin(f*pi*.59)));
      tube(prev,next,.009-.005*f,.008-.005*f,iron,stalk);
      if(j<=5)leaf(next,i+j*2.41,(thin?.644:.424)*(.719+.437*r())*(1.137-.107*j),stalk,thin);
      prev=next;
    }
    if(thin&&r()<.69)continue;
    const color=thin?new Color('#c9b78d'):new Color('#c85168');
    const cream=thin?new Color('#fff1d4'):new Color('#ffb7b0');
    const count=thin?17:13;
    for(let j=0;j<count;j++){
      const f=(j+1)/count;
      const q=prev.clone().add(new Vector3(.008*f+.004*Math.sin(i*6.13),thin?.014:.017-.014*f,.003));
      tube(prev,q,.004,.002,stalk,color);
      for(let k=0;k<3;k++){
        const angle=2*pi*k/3+2.393*j;
        const ray=new Vector3(.019*Math.cos(angle),thin?.058:.028,.019*Math.sin(angle)).multiplyScalar(.621+r()*.651);
        const bud=prev.clone().add(ray);
        tube(prev,bud,thin?.003:.008,thin?.0006:.004,color,cream);
      }
      prev=q;
    }
  }
  const g=new BufferGeometry();
  g.setIndex(index);g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

export function Smartweed({phase}:{phase:RefObject<number>}){
  const geometry=useMemo(reedBank,[]);
  const stems=useRef<Mesh>(null);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useFrame(()=>{
    if(stems.current)stems.current.rotation.z=.032*Math.sin(11*phase.current)+.019*Math.sin(4*phase.current);
  });
  return <mesh ref={stems} position={[.067,-.292,-2.634]} name="reeds-and-smartweed" geometry={geometry}>
    <meshStandardMaterial vertexColors side={DoubleSide} roughness={.936}/>
  </mesh>;
}
