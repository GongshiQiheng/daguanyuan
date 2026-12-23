import * as T from 'three';
import type {Performance} from './director';
import {burning} from './manuscript';
import {ease,mix,type XYZ} from './staging';

export const brazierPoint:XYZ=[.497,.367,.646];
const tau=Math.PI*2;
const frac=(n:number)=>n-Math.floor(n);
const seed=(i:number)=>frac(Math.sin(i*931.618)*33497);

// The cut to the remaining fragment continues the fire from the last
// page. All time comes from the seek position, including the flicker.
export function coalAt(p:Performance,t:number,m=burning(p,t)){
  const b=p.beat.id;
  let ms=p.beat.durationMs*t;
  for(const beat of p.scene.beats){if(beat.id===b)break;ms+=beat.durationMs}
  const s=ms/1000;
  const wave=.872+.081*Math.sin(12.6*s)+.054*Math.sin(18.21*s)+.043*Math.sin(31.34*s);
  const last=b==='remains',paper=b==='burn-pages';
  const lit=m.releasing&&m.fall===1;
  const lift=lit?ease(t,.552,paper?.614:.653):0;
  const spent=lit?ease(t,paper?.723:.684,.944):0;
  // The paper catches more abruptly than the cloth. As Xueyan reaches
  // in from the right the last tongues die on the left of the bowl.
  const height=last?.427*(1-ease(t,.027,.244)):paper
    ?.038+lift*(.962-.573*spent):lift*(.815-.777*spent);
  const heat=last?.801-.564*ease(t,.022,.932):paper
    ?.546+lift*(.454-.199*spent):.475+lift*(.443-.372*spent);
  const ash=last?.812+.188*ease(t,.025,.933):paper?.431+.381*m.ash:.431*m.ash;
  const light=(.024+.109*height+.022*heat)*wave;
  return {s,height,heat,ash,light,wave,withdraw:last?ease(t,.012,.194):0};
}
type State=ReturnType<typeof coalAt>;

function tongues(){
  // Folded, tapering strips. Stagger the tips and centres of heat, and
  // let the cool edges fade normally so overlap never clips to white.
  const count=14,cols=6,rows=13,sparks=14,stride=(cols+1)*(rows+1);
  const n=count*stride+sparks*4;
  const g=new T.BufferGeometry(),index:number[]=[];
  const pos=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(4*n),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);g.setAttribute('color',rgba);
  const shape=Array.from({length:count},(_,i)=>{
    const a=i*2.39996,r=i<5?.039+i*.008:.111+.028*seed(i+2);
    const turn=(seed(i+29)-.5)*2.71;
    for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
      const q=i*stride+j*(cols+1)+k;
      index.push(q,q+1,q+cols+1,q+1,q+cols+2,q+cols+1);
    }
    return {x:r*Math.sin(a),z:r*Math.cos(a),r,angle:a,rate:7.41+5.12*seed(i+31),
      span:.023+.019*seed(i+44),dx:Math.cos(turn),dz:Math.sin(turn),high:.58+.363*seed(i+12)};
  });
  for(let i=0;i<sparks;i++){
    const q=count*stride+i*4;
    index.push(q,q+1,q+2,q+1,q+3,q+2);
  }
  g.setIndex(index);
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,
    toneMapped:false,depthWrite:false});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(g,mat);
  mesh.name='manuscript-fire';mesh.frustumCulled=false;mesh.renderOrder=3;mesh.visible=false;

  function update({height,s,withdraw}:State){
    if(height<=.003){
      if(mesh.visible){
        pos.array.fill(0);rgba.array.fill(0);
        pos.needsUpdate=true;rgba.needsUpdate=true;
        mesh.visible=false;
      }
      return;
    }
    mesh.visible=true;
    for(const [i,h] of shape.entries()){
      const phase=s*h.rate+h.angle;
      const flicker=.835+.145*Math.sin(phase)+.103*Math.cos(phase*1.49);
      const high=height*h.high*flicker;
      const length=(.08+.224*high)*(1-.48*ease(h.r,.091,.15));
      const wide=h.span*(.332+.928*high);
      const drift=.021*Math.sin(s*3.58);
      const live=ease(height,.01,.091+.19*seed(51+i));
      const base=.005+.017*(1-h.r/.16);
      for(let j=0;j<=rows;j++){
        const u=j/rows;
        const taper=(1-u)*(.764+1.061*Math.sin(3.38*u));
        const bend=Math.sin(phase-7*u)+.458*Math.sin(.77*phase-11.1*u);
        const x=h.x*(1-.459*u)+u*(drift+.022*bend);
        const z=h.z*(1-.389*u)+u*.023*Math.cos(phase-5.12*u);
        const y=base+u*length;
        const alpha=live*(1-ease(u,.5,1))*(.739+.25*flicker);
        for(let k=0;k<=cols;k++){
          const v=2*k/cols-1,d=Math.abs(v),dx=v*wide*taper;
          const fold=(1-v*v)*.517*taper*wide;
          const core=(1-u)*(1-d*d);
          const a=i*stride+j*(cols+1)+k;
          pos.setXYZ(a,mix(x+dx*h.dx-fold*h.dz,-.105+.217*x,withdraw),y,z+dx*h.dz+fold*h.dx);
          rgba.setXYZW(a,1,.105+.645*core,.014+.171*core*core,alpha*(1-d*d));
        }
      }
    }
    for(let i=0;i<sparks;i++){
      const q=count*stride+i*4,u=frac(s*(1.14+.82*seed(i+4))+seed(i+13));
      const a=i*2.38,r=.024+.093*seed(i+31);
      const x=mix(r*Math.sin(a)+u*.033*Math.sin(a+u*5),-.112,withdraw);
      const z=r*Math.cos(a)+u*.025*Math.cos(a+u*4);
      const y=.041+height*(.037+.311*u);
      const w=.0012+.0013*seed(i+81),len=w*(1.234+2.76*seed(i+52));
      const alpha=ease(height,.212,.695)*Math.sin(Math.PI*u)**2;
      pos.setXYZ(q,x-w,y-len,z);pos.setXYZ(q+1,x+w,y-len,z);
      pos.setXYZ(q+2,x,y+len,z+.001);pos.setXYZ(q+3,x+2*w,y+len,z+.001);
      for(let j=0;j<4;j++)rgba.setXYZW(q+j,1,.391+.421*u,.074,alpha*(j<2?.412:1));
    }
    pos.needsUpdate=true;rgba.needsUpdate=true;
  }
  return {mesh,update};
}

function charcoal(){
  const g=new T.BufferGeometry(),pos:number[]=[],index:number[]=[],rest:number[]=[],heat:number[]=[];
  const dim=new T.Color('#231a1b'),slate=new T.Color('#4d403a'),pale=new T.Color('#c4b3a1');
  const tint=new T.Color();
  function point(x:number,y:number,z:number,c:T.Color,k:number){
    rest.push(c.r,c.g,c.b);heat.push(k);return pos.push(x,y,z)/3-1;
  }
  const center=point(0,-.041,0,slate,.52);
  for(let i=0;i<42;i++){
    const a=tau*i/42,k=point(.177*Math.sin(a),-.028,.177*Math.cos(a),slate,.08);
    index.push(center,k,i===41?center+1:k+1);
  }
  // Broken lengths of charcoal, with a black crust over hot lower faces,
  // pale ash above and a narrow fissure across the end grain.
  function chunk(id:number,x:number,z:number,r:number,w:number,turn:number){
    const start=pos.length/3,side=8;
    const cs=Math.cos(turn),sn=Math.sin(turn);
    const length=Math.hypot(x,z);
    const top=.012+.019*(1-ease(length,.01,.151))+.005*seed(id+57)-.008*ease(x,-.018,.068);
    const glow=.516+.484*seed(id+141);
    const ash=seed(id+172)**2;
    const edge=(u:number,h:number,v:number,level:number)=>point(x+cs*u+sn*v,h,z-sn*u+cs*v,tint,level);
    for(let j=0;j<4;j++)for(let i=0;i<side;i++){
      const a=tau*i/side+.079*Math.sin(i*7+id);
      const radius=(j===0?.701:j===1?1.024:j===2?.963:.727)*(.84+.266*seed(id*11+i));
      const h=(j===0?-.044:j===1?-.012:j===2?top-.016:top)+.007*Math.sin(i*2.37+id);
      const soot=(j===3?.28+.69*ash:j===2?.156:0)*seed(id+i*96+9);
      tint.copy(dim).lerp(slate,.561*seed(i*98+id)).lerp(pale,soot);
      const hot=j<2?1.137:j===2?.631:.023+.286*seed(i*11+id)**4;
      const k=edge(r*Math.sin(a)*radius,h,w*Math.cos(a)*radius,glow*hot);
      if(j){
        const b=i===side-1?k+1-side:k+1;
        index.push(k-side,b-side,k,k,b-side,b);
      }
    }
    tint.copy(slate).lerp(pale,.716*ash);
    const crown=edge(.04*r,top+.002,-.062*w,.014);
    for(let i=0;i<side;i++)index.push(crown,start+3*side+i,start+3*side+(i+1)%side);
    let previous=0;
    for(let j=0;j<5;j++){
      const u=(j-2)*r*.298,v=.17*w*Math.sin(j*4.27+id);
      tint.copy(dim);
      const p=edge(u,top+.008,v-.0027,glow*.204);
      edge(u,top+.008,v+.0004,glow*1.46);edge(u,top+.008,v+.0028,glow*.188);
      if(j)for(let d=0;d<2;d++)index.push(previous+d,p+d,p+d+1,previous+d,p+d+1,previous+d+1);
      previous=p;
    }
  }
  chunk(1,0,0,.032,.024,.26);
  let id=1;
  for(const [r,count] of [[.052,6],[.103,12],[.151,18]]){
    for(let i=0;i<count;i++){
      const a=tau*i/count+.13*count+.045*Math.sin(i*4.2);
      chunk(++id,r*Math.sin(a),r*Math.cos(a),.028+.008*seed(id+6),.023+.005*seed(id+31),a+.351*(seed(id+17)-.5));
    }
  }
  const color=new T.BufferAttribute(new Float32Array(rest),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('color',color);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(index);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  const mesh=new T.Mesh(g,mat);
  mesh.name='charcoal-and-ash';
  const pulse=new Float32Array(37);
  return {mesh,update({s,heat:hot,ash,wave}:State){
    for(let i=0;i<pulse.length;i++)pulse[i]=hot*(.747+.181*Math.sin(s*2.51+i*28.31)+.158*wave);
    for(let i=0;i<heat.length;i++){
      const k=heat[i]*pulse[i%pulse.length],dust=rest[i*3]*(1+.32*ash);
      color.setXYZ(i,dust+2.09*k,rest[i*3+1]+.539*k*k+.16*dust*ash,rest[i*3+2]+.029*k+.133*dust*ash);
    }
    color.needsUpdate=true;
  }};
}

export function coalFire(){
  const bed=charcoal(),flames=tongues();
  const glow=new T.PointLight('#ff9c51',0,1.531);
  glow.position.set(0,.236,0);
  return {bed:bed.mesh,flames:flames.mesh,glow,update(state:State){
    bed.update(state);flames.update(state);glow.intensity=state.light;
  },dispose(){
    for(const m of [bed.mesh,flames.mesh]){m.geometry.dispose();m.material.dispose()}
    glow.dispose();
  }};
}
