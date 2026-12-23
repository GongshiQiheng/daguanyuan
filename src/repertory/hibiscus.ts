import {BufferGeometry,Color,Float32BufferAttribute,Vector3} from 'three';
import type {XYZ} from './staging';
import {elegyHook} from './requiem';

// A woody hibiscus on the bank is an interpretation of the flowering
// branch. Folded petals, veins, serrated leaves and wood share one batch.
const pi=Math.PI;
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
const normal=(x:number,y:number,z:number)=>v(x,y,z).normalize();
const axis=(n:Vector3)=>normal(0,Math.abs(n.y)>.86?0:1,Math.abs(n.y)>.86?1:0).cross(n).normalize();
export function hibiscusBank(){
  const coords:number[]=[],colors:number[]=[],indices:number[]=[];
  let seed=1878;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const point=(q:Vector3,color:Color)=>{
    coords.push(q.x,q.y,q.z);
    colors.push(color.r,color.g,color.b);
  };
  const sheet=(a:number,b:number,emit:(i:number,j:number)=>void)=>{
    const first=coords.length/3;
    for(let i=0;i<=a;i++)for(let j=0;j<=b;j++){
      emit(i/a,j/b);
      if(i&&j){
        const n=first+i*(b+1)+j;
        indices.push(n-b-2,n-1,n,n-b-2,n,n-b-1);
      }
    }
  };
  const wood=new Color('#624537'),newWood=new Color('#6d7040');
  const vein=new Color('#98ac69'),tip=new Color('#ffd185'),pollen=new Color('#be6644');
  function stem(a:Vector3,b:Vector3,r:number,R:number,base=wood,end=wood){
    const n=b.clone().sub(a).normalize(),u=axis(n),w=n.clone().cross(u);
    sheet(1,6,(t,h)=>{
      const alpha=2*pi*h,d=r+(R-r)*t;
      point(a.clone().lerp(b,t).addScaledVector(u,d*Math.cos(alpha)).addScaledVector(w,d*Math.sin(alpha)),
        base.clone().lerp(end,t).multiplyScalar(.88+.15*Math.cos(3*alpha)));
    });
  }
  function leaf(p:Vector3,phi:number,h:number){
    const up=normal(Math.cos(phi),.57+random()-.68,Math.sin(phi)),side=normal(-Math.sin(phi),.23,Math.cos(phi));
    const c=new Color(random()>.47?'#468159':'#2d624e');
    sheet(8,4,(t,x)=>{
      const r=x*2-1,w=.456*h*Math.sin(Math.PI*t)**.79*(Math.round(8*t)%2?1:.77);
      const q=p.clone().addScaledVector(up,h*t).addScaledVector(side,w*r);
      q.y+=h*(.171*Math.sin(pi*t)-.262*t*t+.116*r*r*Math.sin(pi*t));
      point(q,c.clone().lerp(vein,Math.abs(r)<.001?.63:.352*t));
    });
  }
  function blossom(c:Vector3,n:Vector3,r:number){
    const u=axis(n),w=n.clone().cross(u);
    const center=new Color('#a92840'),pink=new Color(random()>.38?'#e7818e':'#ffacb2'),cream=new Color('#fff1d8');
    const offset=pi*random();
    for(let i=0;i<7;i++){
      const phi=offset+i*2*pi/7,f=r*(.9+.2*random());
      sheet(6,7,(t,x)=>{
        const a=x*2-1,angle=phi+.593*a+.32*t;
        const d=f*(.057+t*(1-.261*a*a)+.036*Math.sin(5.3*angle)*t*t);
        const q=c.clone().addScaledVector(u,d*Math.cos(angle)).addScaledVector(w,d*Math.sin(angle));
        const fold=.291*Math.sin(pi*t*.91)+.126*a*t+.139*t*a*a+.059*Math.sin(12*x+i)*t*t;
        q.addScaledVector(n,f*fold);
        const color=center.clone().lerp(pink,Math.min(1,t*2.35)).lerp(cream,.827*t*t);
        point(q,color.multiplyScalar(.949+.079*Math.cos(x*31)));
      });
    }
    const head=c.clone().addScaledVector(n,.541*r);
    stem(c,head,.067*r,.043*r,pollen,tip);
    for(let i=0;i<7;i++){
      const a=2*pi*i/7;
      stem(head.clone().addScaledVector(n,-.122*r),head.clone().addScaledVector(u,.11*r*Math.sin(a))
        .addScaledVector(w,.11*r*Math.cos(a)),.017*r,.054*r,tip,tip);
    }
  }

  const trunk=(path:XYZ[])=>{
    for(let i=1;i<path.length;i++){
      const a=new Vector3(...path[i-1]),b=new Vector3(...path[i]);
      const k=i/path.length;
      stem(a,b,.041*(1-k)+.014,.041*(1-k)+.008);
      for(let j=0;j<2;j++){
        const start=a.clone().lerp(b,.22+.6*j);
        const direction=pi*(j+random()*.49+i*.44);
        const end=start.clone().add(v(.243*Math.sin(direction),.196+.178*random(),.163*Math.cos(direction)));
        if(end.x>-.527&&end.z>-.07)continue;
        stem(start,end,.012,.005,wood,newWood);
        for(let k=0;k<6;k++){
          const at=start.clone().lerp(end,.29+.132*k);
          leaf(at,direction+k*2.43,.117+random()*.107);
        }
        if(random()>.43||end.y>.812)blossom(end,normal(random()-.41,random()*.709,.47+random()),.062+.057*random());
      }
    }
  };
  const branch:XYZ=[-1.375,1.174,.052];
  trunk([[-1.471,-.066,-.272],[-1.51,.433,-.181],[-1.329,.814,-.108],branch,
    [-1.447,1.482,.043],[-1.146,1.727,.091],[-1.362,2.135,-.027]]);
  trunk([[-1.484,.437,-.156],[-1.89,.69,-.123],[-2.097,1.133,-.178],[-2.461,1.526,-.236],[-2.337,2.059,-.247]]);
  trunk([[-1.382,.75,-.125],[-.901,.882,-.301],[-.814,1.255,-.288],[-.655,1.652,-.065],[-.386,1.908,.101]]);
  trunk([branch,[-1.047,1.436,.117],[-.758,1.521,.29],elegyHook]);
  trunk([[-2.213,-.082,.246],[-2.334,.439,.079],[-2.005,.742,.163],[-1.676,1.282,.294]]);
  const end=new Vector3(...elegyHook);
  stem(end,v(-.262,1.623,.329),.013,.006);
  blossom(v(-.262,1.623,.329),normal(.22,.186,.914),.095);
  for(const [x,y,z] of [[-1.89,1.187,.254],[-1.141,1.576,.275],[-.672,1.548,.339]]){
    blossom(v(x,y,z),normal(.332,.114,.863),.118);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(coords,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}
