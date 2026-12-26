import type {VisitBatch} from './visitRoomBatch';

const {sin,cos,sqrt,PI}=Math;

// Narrow laths in a grass door curtain. Its hem is worn shorter on the
// side a hand would lift. A few individual lengths have come loose.
export function visitBlind(g:VisitBatch){
  const x=1.418,w=.954;
  function edge(u:number,v:number){
    const h=v*(1.921-.096*u**6-.024*sin(6.1*u)-.009*cos(32.3*u));
    const bow=.019*sin(3.1*u+1.6*v)+.078*v**4+.036*u**5*v;
    return [x+w*(u-.5)+.014*v,2.003-h,-1.867+bow] as const;
  }
  const n=g.low?9:17;
  g.grid(n,g.low?21:39,(u,v)=>{
    const [a,b,c]=edge(u,v);
    g.point('blind',0x9d7b4e,a,b,c,.78+.159*sin(8.31*u+v*3.3),u*w,v*1.921);
  });
  for(let j=0;j<6;j++){
    const t=(j+.303)/5.63;
    g.grid(1,15,(u,v)=>{
      const [a,b,c]=edge(t,v);
      g.point('plain',0x4b3724,a+(u-.5)*.012,b,c+.006,.83+.254*sin(v*236));
    });
  }
  for(let i=0;i<(g.low?36:68);i++){
    const [a,b,c]=edge((i+.38)/(g.low?36:68),1);
    g.rod(i%3?0x9c7f56:0xbd9958,[a,b+.006,c],[a+.014*sin(i),b-.032-.028*cos(i*3.491),c+.003],.0058,.0021,3);
  }
  g.rod(0x86683d,[.891,2.017,-1.86],[1.949,2.017,-1.86],.048,.046,10);
  for(const t of [.068,.271,.747,.953]){
    const dx=x+w*(t-.5);
    g.rod(0x493321,[dx-.012,2.017,-1.86],[dx+.012,2.017,-1.86],.051,.051,10);
  }
}

// Pinched stuffed cotton. The camera sees the welt wrapping around the
// pillow and the depression left by a head, even when it cannot see the bed.
function ticking(g:VisitBatch,pillow:boolean){
  const [x,y,z,w,h,d]=pillow?[-.819,.48,-.137,.45,.13,.353]:[-.774,.479,-.952,1.256,.045,1.357];
  const nx=g.low?14:23,nz=g.low?12:22;
  const cloth=pillow?0xb4b7a1:0xa79f89;
  const cord=pillow?0x4f6e6a:0x736355;
  const bend=(u:number)=>sin((u-.5)*PI);
  function at(a:number,b:number,j:number){
    const ex=a**8,ez=b**8;
    const fullness=sqrt((1-ex)*(1-ez));
    const sag=pillow?.096*Math.exp(-6*(a+.35)**2-4*b*b):.031;
    const crease=.028*sin(13*a+7*b)*cos(7*b-5*a);
    const rise=j===0?.497+fullness*(.49+crease-sag):j===1?.447:j===2?.394:-.004;
    const light=j===0?.717+fullness*.32:j===3?.38:.82;
    const trim=j===1||j===2;
    const size=trim?1.018:1;
    g.point('linen',trim?cord:cloth,x+size*a*(.5*w-.026*ez),y+h*rise,
      z+size*b*(.5*d-.024*ex),light,(a+.994)*.5*w,(b+1)*.5*d);
  }
  g.grid(nx,nz,(u,v)=>at(bend(u),bend(v),0));
  for(const s of [-1,1]){
    g.grid(nx,3,(u,_v,_i,j)=>at(bend(u),s,j));
    g.grid(nz,3,(u,_v,_i,j)=>at(s,bend(u),j));
  }
}

// The old quilt has been pushed back from the pillow. A dog-eared
// corner hangs over the lip at left. The folds keep their thickness
// through the hem and the faded, once-coloured cotton lining.
function coverlet(g:VisitBatch){
  const nx=g.low?28:47,nz=g.low?27:46;
  function at(u:number,v:number,level:number,hem=false){
    const curl=Math.max(0,(v-.879)/.121);
    const left=Math.exp(-(((u-.148)/.15)**2));
    const arc=sin(PI*v);
    const b=.039*sin(13*u-3*v)+.027*cos(24*u+2*v);
    const x=-1.507+1.279*u+.042*sin(9*v+.5*u)+.021*sin(3.14*u)+.047*arc;
    const spread=-1.682+v*(1.045+1.055*left+.073*sin(3*u))+.051*sin(6.57*u+v*4)+.012*arc;
    const drop=Math.max(0,spread-.083);
    const fall=Math.min(1,drop*3.6);
    const z=spread-drop+.061*sin(fall*2.11);
    const twist=v+.147*cos(4*u+3*v)+.043*sin(u*7.413-5*v);
    const pleat=.5+.5*cos(5.31*PI*twist+.18*cos(3.61*u));
    const crinkle=sin(16*u+7*v+1.91*sin(13*v));
    const bulk=.133*pleat**1.46+.026*crinkle+.078*arc+.047*cos(6.91*u+3.63*v);
    const fill=1-(2*u-1)**8;
    const fullness=fill*(1-(2*v-1)**8);
    const low=.486+.036*(1-left);
    const y=low+.038+(bulk+b*arc)*(1-fall)*(.131+.869*fullness)+.025*sin(6.07*curl)-.286*fall;
    const high=Math.max(low+.03-.303*fall,y);
    const height=level===0?high:level===1?high-.011:level===2?high-.018:Math.min(high-.031,low-.007);
    const c=level===0?0x955959:level===1?0xbf9f82:level===2?0x794b41:0x998675;
    const roll=level===1?.011:level===2?.009:0;
    g.point(hem?'linen':'quilt',c,x+(2*u-1)*roll,height,z+(2*v-1)*roll,
      (.647+.323*pleat+.104*crinkle)*(level===3?.54:1),u,v);
  }
  g.grid(nx,nz,(u,v)=>at(u,v,0));
  for(const s of [0,1]){
    g.grid(nx,3,(u,_v,_i,j)=>at(u,s,j,true));
    g.grid(nz,3,(u,_v,_i,j)=>at(s,u,j,true));
  }
}

export function visitBedding(g:VisitBatch){
  // The actors rest at y=.480. Keep the right-hand corner free for
  // the empty bowl, and leave an exposed length of diagonal reed mat.
  g.block('clay',0x977a5a,-.742,.218,-.835,1.636,.438,1.83);
  g.block('brick',0x6b5c51,-.742,.071,-.835,1.645,.144,1.848);
  g.block('wood',0x614429,-.742,.44,-.835,1.649,.037,1.844);
  g.block('reed',0xbc995e,-.742,.469,-.835,1.621,.022,1.822);
  for(const x of [-1.543,.059])g.block('plain',0x796034,x,.475,-.833,.014,.013,1.827);
  for(const z of [-1.735,.069])g.block('plain',0x78603e,-.741,.475,z,1.604,.012,.012);
  ticking(g,false);
  coverlet(g);
  ticking(g,true);
}
