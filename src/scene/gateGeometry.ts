import {BufferGeometry,Color,Float32BufferAttribute,Uint8BufferAttribute,Vector3} from 'three';
import {arrivalLights,arrivalSide,grottoLantern} from './arrivalLights.ts';

type Point = [number, number, number];
type Pair = [number, number];
const tau = Math.PI*2;

// Locations relative to the entrance at z=137. The existing entrance-screen
// urban instance has a 30×5.8 m plaster core and a wider stone foot and cap.
const face = 28.55;
const floor = -.15;
const slate = 0x435d61, jade = 0x6a8480, warm = 0xd7bf8d, pale = 0xcccfb9;

/** One indexed batch. Each ridge owns its normals, including the folded leaves. */
class Carving {
  positions:number[]=[];
  colors:number[]=[];
  indices:number[]=[];
  palette=new Map<number,Color>();
  seed=3817;
  random() {
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }

  point([x,y,z]:Point,paint:number,tone=1) {
    let c=this.palette.get(paint);
    if(!c){c=new Color(paint);this.palette.set(paint,c)}
    const i=this.positions.length/3;
    this.positions.push(x,y,z);
    const m=255*tone;
    this.colors.push(Math.min(255,c.r*m),Math.min(255,c.g*m),Math.min(255,c.b*m));
    return i;
  }

  quad(a:Point,b:Point,c:Point,d:Point,color:number,tone=1) {
    const i=this.point(a,color,tone);
    this.point(b,color,tone);this.point(c,color,tone);this.point(d,color,tone);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }

  block(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    const a:Point=[x-w/2,y-h/2,z-d/2],b:Point=[x+w/2,y-h/2,z-d/2];
    const c:Point=[b[0],y+h/2,a[2]],e:Point=[a[0],c[1],a[2]];
    const f:Point=[a[0],a[1],z+d/2],g:Point=[b[0],a[1],f[2]];
    const j:Point=[b[0],c[1],f[2]],k:Point=[a[0],c[1],f[2]];
    this.quad(a,e,c,b,color);this.quad(f,g,j,k,color);
    this.quad(b,c,j,g,color,.92);this.quad(f,k,e,a,color,.92);
    this.quad(e,k,j,c,color,1.08);this.quad(a,b,g,f,color,.65);
  }

  // Loft two rings along a straight axis.
  spindle(a:Point,b:Point,r1:number,r2:number,n:number,color:number) {
    const axis=new Vector3().fromArray(b).sub(new Vector3().fromArray(a)).normalize();
    const u=(Math.abs(axis.y)>.92?new Vector3(1,0,0):new Vector3(0,1,0)).cross(axis).normalize();
    const v=axis.clone().cross(u);
    const start=this.positions.length/3;
    const direction=new Vector3();
    for(let i=0;i<n;i++){
      const t=tau*i/n;
      direction.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
      for(const [p,r] of [[a,r1],[b,r2]] as const){
        this.point([p[0]+direction.x*r,p[1]+direction.y*r,p[2]+direction.z*r],color,
          .94+.14*direction.y+.055*Math.cos(t*3));
      }
      const j=start+2*i,k=start+2*((i+1)%n);
      this.indices.push(j,k,j+1,k,k+1,j+1);
      if(i>0&&i<n-1)this.indices.push(start,k,j,start+1,j+1,k+1);
    }
  }

  finish(){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('color',new Uint8BufferAttribute(this.colors,3,true));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

function cornice(g:Carving,low:boolean){
  // The original wall sits 15 cm above the paving. Extend the foot down to it.
  g.block(0,.005,29,30.36,.31,1.52,slate);
  g.block(0,.176,29,30.24,.095,1.37,0x9eaaa2);
  for(let i=0;i<24;i++)g.block(1.25*(i-11.5),.399,29,1.24,.35,1.13,i%3?0x889c95:0x81958e);
  g.block(0,.62,29,30.18,.116,1.26,slate);
  g.block(0,.717,29,30.3,.087,1.42,0xb2bbae);
  for(const side of [-1,1])for(const x of [9.34,14.78]){
    g.block(x*side,3.12,face-.064,.44,4.8,.16,jade);
    g.block(x*side,3.12,face-.163,.245,4.8,.06,0xb1baa9);
    for(const y of [.9,5.39])g.block(x*side,y,face-.092,.66,.22,.28,slate);
  }
  g.block(0,5.577,29,30.14,.17,1.13,jade);
  g.block(0,5.715,29,30.36,.117,1.35,slate);
  g.block(0,5.835,29,30.49,.141,1.56,0x83968c);
  g.block(0,6,29,30.74,.22,1.81,0x334b52);
  g.block(0,6.165,29,30.91,.121,2.08,slate);
  const count=low?63:89;
  for(const side of [-1,1]){
    const roof=(p:number,t:number):Point=>[p,6.19+.53*t+.27*Math.pow(p/15.42,12),29+side*1.1*(1-t)];
    const underside=(p:number):Point=>[p,6.149,29+side*1.1];
    for(let i=0;i<count;i++){
      const x=30.84*(i/count-.5),next=x+30.84/count;
      g.quad(roof(x,0),roof(next,0),roof(next,1),roof(x,1),i%3?slate:0x4b676b);
      g.quad(underside(x),underside(next),roof(next,0),roof(x,0),slate,.79);
      const mid=(x+next)*.5;
      const lip=roof(mid,-.036);
      g.spindle(lip,roof(mid,1),.102,.091,low?5:7,i%4?0x627979:0x72898a);
      if(!low)g.spindle(lip,[mid,lip[1]-.012,lip[2]+side*.042],.072,.07,7,0xafb39b);
    }
    g.quad(underside(-15.42),underside(15.42),[15.42,6.149,29],[-15.42,6.149,29],slate,.69);
    for(const end of [-1,1]){
      const x=15.42*end;
      g.quad([x,6.149,29],underside(x),roof(x,0),roof(x,1),slate);
      g.spindle(roof(x,0),roof(x,1),.14,.14,7,jade);
    }
  }
  const ridge=(t:number):Point=>[t*15.48,6.78+.28*Math.pow(t,12),29];
  for(let i=-9;i<9;i++)g.spindle(ridge(i/9),ridge((i+1)/9),.135,.135,7,0x637d7b);
}

// Tapered, folded brush stroke, raised slightly above the stone.
function stroke(g:Carving,a:Pair,b:Pair,w:number,z:number,color:number,bow=0){
  const dx=b[0]-a[0],dy=b[1]-a[1],r=w/Math.hypot(dx,dy);
  const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2+bow;
  const p=g.point([a[0],a[1],z],color,.74),q=g.point([x-dy*r,y+dx*r,z],color,1.23);
  const s=g.point([b[0],b[1],z],color),t=g.point([x+dy*r,y-dx*r,z],color,.82);
  const m=g.point([x,y,z-.016],color);
  g.indices.push(p,q,m,q,s,m,s,t,m,t,p,m);
}

function frame(g:Carving,center:number,w:number,low:boolean){
  const h=2.06;
  for(const side of [-1,1]) {
    g.block(center,3.13+side*h,face-.08,2*w+.104,.104,.18,jade);
    g.block(center+side*w,3.13,face-.08,.104,2*h-.104,.18,jade);
    g.block(center,3.13+side*(h-.099),face-.05,2*w-.16,.042,.12,warm);
    g.block(center+side*(w-.099),3.13,face-.05,.042,2*h-.24,.12,warm);
    for(const up of [-1,1]) {
      const x=center+side*(w-.12),y=3.13+up*(h-.12);
      g.block(x-side*.22,y-up*.167,face-.144,.44,.069,.128,jade);
      g.block(x-side*.167,y-up*.22,face-.143,.069,.44,.123,jade);
      if(!low)g.spindle([x-side*.35,y-up*.35,face-.096],[x-side*.35,y-up*.35,face-.19],.116,.068,4,warm);
    }
  }
}

function landscape(g:Carving,low:boolean){
  // Inner support stays entirely inside the original plaster, also sealing
  // the artwork when the city's instancing prefix is refreshed independently.
  g.block(0,3.115,29,29.98,4.84,.856,0xc9c7bb);
  frame(g,0,8.8,low);
  // Reserve the bare plaster as sky. The sun and three receding planes share
  // no coplanar faces with one another or the wall, even at the lower LOD.
  g.spindle([-2.46,4.026,face+.005],[-2.46,4.026,face-.037],.552,.517,low?18:36,0xe5a36e);
  for(const [x,y,l] of [[-4.79,4.35,2.8],[-2,3.66,1.91],[.92,4.25,3.06],[5.6,3.77,1.91]]){
    stroke(g,[x-l/2,y],[x+l/2,y],.038,face-.042,0xf2e3c2,.036);
    stroke(g,[x-l*.24,y+.055],[x+l*.2,y+.03],.056,face-.044,0xe9d6b0,.086);
  }
  const ridge=(rows:Pair[],depth:number,ink:number,fade:number,rough:number)=>{
    const z=face-depth;
    let last=-1;
    for(let j=1;j<rows.length;j++){
      const [a,h]=rows[j-1],[b,k]=rows[j],n=Math.ceil((b-a)*(low?3:8));
      for(let i=j===1?0:1;i<=n;i++){
        const t=i/n,x=a+(b-a)*t;
        const peak=h+(k-h)*t+(g.random()-.5)*rough;
        const tone=.948+.04*Math.sin(14*x)+.04*Math.cos(5*x)+.071*g.random();
        const p=g.point([x,peak,z],ink,tone);
        g.point([x,1.2+(peak-1.2)*.76,z-.019],ink,tone*1.17);
        g.point([x,1.2,z-.006],fade);
        if(last!==-1)g.indices.push(last,p,last+1,last+1,p,p+1,last+1,p+1,last+2,last+2,p+1,p+2);
        last=p;
      }
    }
  };
  ridge([[-8.68,3.04],[-7.21,3.65],[-6.77,3.52],[-6.1,3.96],[-5.75,3.79],[-5.2,3.84],[-4.68,3.25],[-4.3,3.37],
    [-3.63,3.04],[-2.25,2.74],[-.83,3.31],[-.48,3.22],[.18,3.58],[.85,3.29],[2.4,3.8],[3.6,3.61],[4.3,4.37],
    [4.74,4.28],[5.04,4.49],[5.46,4.08],[5.82,4.13],[6.35,3.27],[7.22,2.93],[8.68,3.11]],
    .072,0x9eb3a8,0xd7d5bb,.133);
  ridge([[-8.68,3.82],[-8.16,3.5],[-7.83,3.7],[-7.33,3.62],[-6.97,3.13],[-6.57,3.31],[-6,2.56],[-5.28,2.9],
    [-4.16,2.38],[-3.53,2.5],[-2.76,2.19],[-1.69,2.36],[-.7,2.15],[.25,2.34],[1.42,2.85],[2.19,3.56],
    [2.5,3.19],[2.84,3.36],[3.48,2.96],[4,3.42],[4.51,3.05],[5.2,3.13],[6.63,2.31],[8.68,2.13]],
    .103,0x72978f,0xddd9bd,.11);
  ridge([[-8.68,2.55],[-7.7,2.07],[-6.97,2.28],[-5.89,2.15],[-4.86,1.68],[-3.85,1.62],[-3.42,1.41],[-.57,1.4],
    [.81,1.81],[1.79,1.95],[2.69,2.45],[3.17,2.17],[4.54,2.46],[5.05,2.2],[6.15,2.76],[6.86,2.79],[7.52,3.16],[8.68,3.42]],
    .134,0x456d68,0x98b0a0,.088);
  for(const [x,y,l] of [[-1.32,1.7,3.1],[-3.3,1.96,2.11],[-1.94,1.8,1.66],[-1.08,2.03,1.19]]){
    stroke(g,[x-l/2,y],[x+l/2,y],.021,face-.154,0xeadebf);
  }
  for(const [x,y,s] of [[-.2,4.1,.3],[-.88,3.94,.18],[.55,4.32,.21],[.28,3.89,.14],[-1.32,3.73,.12]]){
    for(const d of [-1,1])stroke(g,[x,y],[x+s*d,y+s*(d>0?.61:.19)],s*.115,face-.075,slate,.066);
  }
  for(const [x,y,s] of [[-7.96,2.2,1.11],[-6.63,2.09,.98],[-6,2.07,.68],[-4.96,1.65,.76],[-4.58,1.57,.42],
    [.58,1.66,.49],[1.37,1.81,.69],[2.33,2.03,1.27],[3.77,2.22,.77],[6.23,2.59,1.17],[7.93,2.95,.69]]){
    const stem=face-.169;
    stroke(g,[x,y-.12],[x+.13*s,y+s],.055*s,stem,slate);
    for(let i=0;i<(low?4:7);i++){
      const d=i%2?1:-1,t=low?i/4:i/7;
      const mid=x+.13*s*(1-t),h=y+s*(1-.61*t);
      const tip=mid+d*s*(.2+.31*t+.084*Math.sin(9*x+i));
      stroke(g,[mid,h-.11*s],[tip,h],.041*s,stem-.01,slate);
      stroke(g,[tip-.28*s,h],[tip+.29*s,h],.088*s,stem-.018,0x395e55,.072*s);
      if(!low)stroke(g,[tip-.16*s,h+.038*s],[tip+.24*s,h+.046*s],.061*s,stem-.037,0x42695b,.109*s);
    }
  }
  for(const side of [-1,1]){
    const x=side*12.06;
    frame(g,x,2.12,low);
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      const petal=(r:number):Pair=>[x+Math.cos(a)*r,3.13+Math.sin(a)*r];
      stroke(g,petal(.15),petal(i%2?1.02:1.54),i%2?.23:.26,face-.08,jade);
      if(!low)stroke(g,petal(.26),petal(i%2?.8:1.28),.07,face-.116,pale);
    }
    g.spindle([x,3.13,face-.003],[x,3.13,face-.168],.316,.209,10,warm);
  }
}

function osmanthus(g:Carving,x:number,low:boolean,buds:Point[]){
  const z=13.2;
  const at=(dx:number,y:number,dz:number):Point=>[x+dx,floor+y,z+dz];
  const n=low?12:22;
  // Terraced foot, celadon bowl, lip, soil.
  for(const [y,r,h,t,color] of [[0,.67,.07,.61,slate],[.07,.57,.16,.56,0x8e9a8f],[.16,.44,.24,.42,slate],
    [.24,.41,.38,.569,0x65918a],[.38,.569,.84,.721,0x759990],[.84,.721,.91,.72,warm],
    [.91,.72,.968,.755,0x466867],[.968,.755,1.045,.763,0x79a098],[1.045,.667,1.063,.637,0x534836]]){
    g.spindle(at(0,y,0),at(0,h,0),r,t,n,color);
  }
  {
    // Pale petals follow the facets of the bowl.
    for(let i=0;i<n;i++){
      const petal=(a:number,y:number):Point=>{
        const r=.579+(y-.38)*.33;
        return at(r*Math.cos(a),y,r*Math.sin(a));
      };
      const a=tau*(i+.5)/n;
      const turn=tau*.41/n;
      g.quad(petal(a,.404),petal(a+turn,.61),petal(a,.79),petal(a-turn,.61),pale,.91);
    }
  }
  const tufts=low?12:42;
  for(let j=0;j<tufts;j++){
    const a=tau*.382*j,d=.18+.34*g.random();
    const tip=1.113+.118*g.random();
    const atSoil=(t:number,r:number,y:number):Point=>at(r*Math.cos(t),y,r*Math.sin(t));
    g.quad(atSoil(a,d,1.059),atSoil(a+.094,d+.04,1.091),atSoil(a+.11,d+.109,tip),
      atSoil(a-.088,d+.04,1.092),j%3?0x486337:0x7d9144);
  }
  const sign=Math.sign(x);
  const neck=at(sign*.138,1.411,-.07),fork=at(-sign*.093,1.81,.043);
  g.spindle(at(0,1.04,0),at(sign*.162,1.477,-.084),.138,.104,7,0x625346);
  g.spindle(at(sign*.168,1.36,-.084),fork,.108,.086,7,0x594b3e);
  g.spindle(neck,at(-sign*.106,1.874,.043),.101,.091,7,0x554337);
  const canopy=(center:Point,r:number)=>{
    const [cx,cy,cz]=center;
    const near=(a:number,t:number,h:number):Point=>[cx+r*t*Math.cos(a),cy+r*h,cz+r*t*Math.sin(a)];
    const slices=low?6:9;
    const color=cy>3?0x486032:g.random()<.5?0x314d35:0x395238;
    const base=g.point(near(0,0,-.395),0x243c32);
    for(let i=0;i<slices;i++){
      const a=tau*i/slices,t=.52+g.random()*.13;
      g.point(near(a,t,-.19+g.random()*.23),color,.53+.3*g.random());
      g.point(near(a+.12,t*.8,.15+g.random()*.17),color,.9+.32*g.random());
    }
    const top=g.point(near(0,0,.39),0x58723e);
    for(let i=0;i<slices;i++){
      const a=base+1+i*2,b=base+1+(i+1)%slices*2;
      g.indices.push(base,b,a,a,b,b+1,b+1,a+1,a,a+1,b+1,top);
    }
    // Folded sprays grow from inside the shaded crown to the outer edge.
    // Alternate height and direction to leave small pockets of sky between.
    const sprays=low?18:67;
    for(let i=0;i<sprays;i++){
      const angle=tau*.382*i+cx+.19*g.random(),h=(i+g.random())/sprays-.36,t=Math.sqrt(1-1.4*h*h);
      const rise=h+.12*g.random(),radius=t*(.91+.28*g.random());
      const origin=near(angle,t*.27,h*.36-.035);
      const ridge=near(angle,radius*.71,rise+.053);
      const width=(low?.21:.135)+.073*g.random();
      const leaf=h<.06?0x305332:i%5===0?0x859b4d:i%2?0x57793f:0x416638;
      const v=g.point(origin,leaf,.42);
      g.point(near(angle-width,radius*.7,rise-.064),leaf,.74);
      g.point(ridge,leaf,1.12);
      g.point(near(angle+width,radius*.71,rise-.028),leaf,.87);
      g.point(near(angle,radius,rise+g.random()*.35-.174),leaf,1.15);
      g.indices.push(v,v+1,v+2,v,v+2,v+3,v+1,v+4,v+2,v+2,v+4,v+3);
      if(!low&&i%6===1)g.spindle(center,ridge,.012,.006,3,0x564d33);
      if(i%(low?6:9)===1)buds.push(near(angle,radius*.86,rise+.043));
    }
  };
  for(let i=0;i<10;i++){
    const a=tau*i*.382,reach=i>7?.45:i<3?1.12:.9;
    const p=at(reach*Math.sin(a),2.32+i*.134+.19*g.random(),reach*Math.cos(a));
    const knee=at(.51*reach*Math.sin(a)-.18*sign,1.86+i*.109,.47*reach*Math.cos(a));
    g.spindle(fork,knee,.061,.048,5,0x534535);
    g.spindle(knee,p,.047,.023,5,0x635641);
    canopy(p,.55+g.random()*.187);
    if(!low)canopy([p[0]-.26*sign,p[1]+.17,p[2]-.28],.446);
  }
}

/** One draw in either season. Keep only the gold blossom tips outside the normal range. */
export function gateGeometry(low:boolean){
  const g=new Carving();
  cornice(g,low);
  landscape(g,low);
  const buds:Point[]=[];
  for(const side of [-1,1])osmanthus(g,side*4.65,low,buds);
  const evergreen=g.indices.length;
  for(const [x,y,z] of buds){
    const r=low?.056:.041;
    for(let i=0;i<4;i++){
      const a=tau*i/4+y;
      const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
      const tip:Point=[x+dx*1.54,y+dy*1.54,z+(i%2?.51:-.51)*r];
      g.quad([x,y,z],[x+dx*.76+dy*.65,y+dy*.76-dx*.65,z-r*.58],
        tip,[x+dx*.76-dy*.65,y+dy*.76+dx*.65,z+r*.58],i%2?0xf0b640:0xffdc73);
    }
  }
  return {geometry:g.finish(),evergreen};
}

// Temporary lanterns for the acted scene. Gate-local coordinates, with feet
// on the measured inner court (+.075) and a clear five-metre passage.
export function processionGeometry(low:boolean){
  const g=new Carving();
  const sides=low?8:12;
  for(const side of [-1,1])for(const row of arrivalLights){
    const x=arrivalSide*side,z=row-137;
    const lift=(y:number):Point=>[x,y,z];
    const rod=(from:number,to:number,r:number,tip:number,paint:number,n=sides)=>
      g.spindle(lift(from),lift(to),r,tip,n,paint);
    rod(.075,.157,.31,.27,0x403a36);
    rod(.157,.216,.252,.18,0xb88949);
    rod(.216,.36,.164,.116,0x603528);
    rod(.36,1.344,.061,.05,0x783323);
    rod(1.316,1.4,.097,.22,0x85592e);
    rod(1.4,1.472,.21,.206,0xd09a58);
    rod(1.472,1.596,.173,.28,0xff953a);
    rod(1.596,1.9,.28,.28,0xffdd8c);
    rod(1.9,2.024,.28,.173,0xff953a);
    rod(2.024,2.098,.207,.216,0xc77d32);
    rod(2.098,2.178,.22,.056,0x673724);
    rod(2.178,2.245,.049,.02,0xffbf67);
    for(let i=0;i<sides;i+=2){
      const a=tau*i/sides;
      const at=(y:number):Point=>[x+.28*Math.cos(a),y,z+.28*Math.sin(a)];
      g.spindle(at(1.586),at(1.91),.012,.012,3,0xba622a);
    }
  }
  // A single hanging lamp on the stone shoulder, north of the aisle.
  // Its bracket enters the rock in both tiers and the turn remains clear.
  const [x,y,z]=grottoLantern;
  const hanging=(t:number):Point=>[x,y+t,z-137];
  g.spindle([x,2.83,z-138.45],hanging(.54),.03,.024,5,0x684030);
  for(const [a,b,r,s,paint] of [
   [.25,.54,.014,.014,0xc89158],[.2,.25,.141,.071,0x8f4c26],
   [.1,.2,.193,.127,0xff993c],[-.1,.1,.193,.193,0xffdf86],
   [-.2,-.1,.127,.193,0xff8d36],[-.23,-.2,.127,.129,0xb2612c],
   [-.43,-.23,.039,.022,0xd23d23],
  ])g.spindle(hanging(a),hanging(b),r,s,sides,paint);
  return g.finish();
}
