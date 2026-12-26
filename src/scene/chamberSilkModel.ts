import * as T from 'three';

const {sin,cos,PI,abs,sqrt}=Math;
const tea=new T.Color('#4b211e'),wood=new T.Color('#7b3430'),brass=new T.Color('#c39353');
const silk=new T.Color('#dc8782'),rose=new T.Color('#a2404a'),wine=new T.Color('#862f3d');
const gold=new T.Color('#f3cc88'),jade=new T.Color('#568783'),pearl=new T.Color('#ebe0c5');

// Original, seamless flower roundels. Keep the alternating warp and weft
// in the same mip chain as the petals so they disappear at walking distance.
function brocade(){
  const side=128,data=new Uint8Array(side*side*4);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const u=x/side-.5,v=y/side-.5;
    const corner=abs(u)+abs(v)>.5;
    const a=corner?.5-abs(u):u,b=corner?.5-abs(v):v;
    const r=sqrt(a*a+b*b),theta=Math.atan2(a,b);
    const petal=r-.19-.047*cos(4*theta+(corner?PI:0));
    const thread=6*((x+2*y)%4)-8;
    let light=194+thread;
    if(abs(petal)<.014||abs(r-.06)<.012||abs(r-.294)<.008)light+=38;
    else if(petal<0)light+=17+12*sin(8*theta+23*r);
    else if(abs(r-.262)<.017&&cos(8*theta)>.23)light+=26;
    data.set([light,light,light,255],4*(y*side+x));
  }
  const tex=new T.DataTexture(data,side,side);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

type Ring=[number,number,T.Color];

class Surface{
  private positions:number[]=[];
  private colors:number[]=[];
  private uv:number[]=[];
  private indices:number[]=[];
  constructor(readonly low:boolean){}
  point(x:number,y:number,z:number,color:T.Color,light=1,u=0,v=0){
    this.positions.push(x,y,z);
    this.colors.push(color.r*light,color.g*light,color.b*light);
    this.uv.push(u,v);
  }
  grid(columns:number,rows:number,at:(u:number,v:number,i:number,j:number)=>void,closed=false){
    const stride=columns+(closed?0:1),start=this.positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<stride;i++){
      at(i/columns,j/rows,i,j);
      if(j===rows||i===columns)continue;
      const a=start+j*stride+i,b=start+j*stride+(i+1)%stride;
      this.indices.push(a,b,a+stride,b,b+stride,a+stride);
    }
  }
  // Turn a profile around a rail, finial or tassel cord.
  turn(x:number,y:number,z:number,axis:'x'|'y'|'z',rings:Ring[],fluted=false){
    this.grid(this.low?8:14,rings.length-1,(u,_v,i,j)=>{
      const [h,r,c]=rings[j],a=2*PI*u;
      const shade=fluted&&i%2?.64:1;
      const dx=r*cos(a),dz=r*sin(a);
      if(axis==='y')this.point(x+dx,y+h,z+dz,c,shade);
      else if(axis==='x')this.point(x+h,y+dx,z+dz,c);
      else this.point(x+dx,y+dz,z+h,c);
    },true);
  }
  mesh(pattern:boolean){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    if(pattern)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const material=new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:pattern?.83:.63,
      metalness:pattern?0:.09,map:pattern?brocade():null,
    });
    const mesh=new T.Mesh(g,material);
    material.name=mesh.name=pattern?'woven-damask':'chamber-edging';
    mesh.receiveShadow=true;
    return mesh;
  }
}

// A stuffed surface pinches at a continuous welt. The top is sampled more
// closely along the curved edge, where one straight quad reads as a board.
function cushion(g:Surface,x:number,y:number,z:number,w:number,d:number,h:number,
                 face:T.Color,binding:T.Color,quilt=false){
  const nx=g.low?(quilt?14:8):(quilt?26:14),nz=g.low?10:18;
  const radius=.04*Math.min(1.4,w,d);
  const step=(u:number)=>sin((u-.5)*PI);
  function vertex(a:number,b:number,level:number){
    const ax=a**8,bz=b**8,fill=sqrt((1-ax)*(1-bz));
    const ripple=.034*sin(11*a+4*b)*cos(7*b)+.014*sin(22*b-13*a);
    const tuft=quilt?.17*(cos(3*PI*a)*cos(2*PI*b))**6:0;
    const high=level===0;
    const bulge=high?1:level===1?1.007:level===2?1.002:.963;
    const lift=high?.42+fill*(.58+ripple-tuft):level===1?.37:level===2?.28:0;
    const shade=high?.79+.28*fill-.92*tuft:level===3?.51:.96;
    g.point(x+a*(w/2-radius*bz)*bulge,y+h*lift,z+b*(d/2-radius*ax)*bulge,
      high||level===3?face:binding,shade,a*w*1.08,b*d*1.08);
  }
  g.grid(nx,nz,(u,v)=>vertex(step(u),step(v),0));
  for(const s of [-1,1]){
    g.grid(nx,3,(u,_v,_i,j)=>vertex(step(u),s,j));
    g.grid(nz,3,(u,_v,_i,j)=>vertex(s,step(u),j));
  }
}

function bolster(g:Surface){
  const rings:Ring[]=[
    [0,.196,wine],[.48,.201,rose],[.629,.208,rose],[.649,.211,gold],
    [.667,.213,wine],[.714,.215,wine],[.734,.213,gold],[.755,.209,rose],
    [.783,.179,rose],[.782,.137,gold],[.774,.111,wine],[.748,.03,wine],[.764,.003,gold],
  ];
  for(const s of [-1,1])g.grid(g.low?12:20,rings.length-1,(u,_v,_i,j)=>{
    const [length,r,color]=rings[j],a=u*2*PI;
    const tuck=j<8?0:Math.min(.012,.08*r)*sin(8*a);
    g.point(-6.975+r*cos(a),1.576+.94*r*sin(a),-9+s*(length+tuck),color,
      .89+.08*sin(6*a),u*3,length*2.19);
  });
}

// The cloth is held at the rail and falls deepest in the middle of a bay.
// The narrow contrasting band follows the curve, never a straight decal.
function valance(g:Surface,x:number,z:number,alongX:boolean,w:number,top:number,
                 fall:number,tint:T.Color,normal:number){
  const rows=[0,.19,.39,.62,.79,.84,.87,.96,.985,1];
  g.grid(g.low?10:20,rows.length-1,(u,_v,_i,j)=>{
    const v=rows[j],sag=4*u*(1-u),across=w*(u-.5);
    const drop=fall*(v*(.43+.57*sag)+.014*sin(PI*v)*cos(8*PI*u)*sag);
    const fold=cos(5*PI*v+.46*sin(PI*u));
    const out=normal*(.03+sag*(.046+.024*fold+.008*cos(12*PI*u)));
    const c=j===6||j===8?gold:j===7?wine:tint;
    g.point(x+(alongX?across:out),top-drop,z+(alongX?out:across),c,
      .91+.12*fold-.09*(1-sag),u*w*2.4,v*fall*2.5);
  });
}

// Four independently gathered leaves. Above the sash the fabric spans half
// the rail. Below it, the same pleats relax into an uneven free hem.
function curtain(g:Surface,trim:Surface,side:number,end:number){
  const tie=2.195+.026*end+.018*side,top=3.963;
  const x=-5+side*2.331,z=-9+end*.879;
  const across=g.low?12:22;
  const heights=[0,.12,.29,.46,.62,.76,.87,.94,.98,1,1.08,1.27,1.55,1.82,1.89,1.925,1.974,2];
  g.grid(across+3,heights.length-1,(_u,_v,i,j)=>{
    const t=heights[j],lower=t>1;
    const u=i<=across?.92*i/across:i===across+1?.94:i===across+2?.982:1;
    const loose=lower?Math.pow(t-1,.68):Math.pow(1-t,.67);
    const width=.201+loose*(lower?.214:.801);
    const pleat=cos(5.7*PI*u+.39*side*end+.62*sin(PI*t+u));
    const wave=pleat*(.024+.036*loose)+.007*loose*sin(11*PI*u+.8*t);
    const bow=.043*sin(PI*t)*u;
    const hem=1.46-.058*u+.013*pleat;
    const y=lower?tie-(tie-hem)*(t-1):top-(top-tie)*t;
    const color=i===across+1||j===15||j===17?gold:i>across+1||j===16?rose:silk;
    g.point(x+side*(wave+bow-.055*loose),y,z+end*(.101-u*width),color,
      .86+.19*pleat-.15*(1-loose),u*2.4,t*3.42);
  });
  trim.turn(x,tie,z,'y',[
    [-.086,.125,brass],[-.067,.133,gold],[-.051,.126,jade],
    [.047,.125,jade],[.062,.134,gold],[.081,.127,brass],
  ]);
  // The outer knot sits proud of the cloth. A bead and weighted silk
  // fringe hang vertically from it, clear of the lower folds.
  trim.turn(x+.135*side,tie,z,'y',[
    [-.438,.057,wine],[-.394,.056,rose],[-.279,.032,rose],
    [-.258,.035,brass],[-.245,.035,gold],[-.23,.021,tea],
    [-.203,.037,jade],[-.188,.037,jade],[-.169,.016,brass],
    [-.15,.02,gold],[-.138,.009,wood],[-.061,.009,wood],
    [-.046,.037,brass],[0,.054,gold],[.033,.032,jade],[.046,.006,jade],
  ],true);
}

function frame(trim:Surface){
  // The sill and the two rear posts are part of a shared timber mesh.
  // Cap the sill with a stepped lacquer apron and retain those uprights.
  const apron:Ring[]=[
    [.858,.016,tea],[.898,.039,wood],[.921,.039,tea],[.941,.018,tea],
    [.973,.018,wood],[1.132,.018,wood],[1.166,.026,tea],[1.178,.027,brass],
    [1.19,.031,tea],[1.213,.047,wood],[1.24,.046,wood],[1.254,0,wood],
    [1.254,-.276,tea],
  ];
  trim.grid(8,apron.length-1,(_u,_v,i,j)=>{
    const [y,b,c]=apron[j],sx=i<4?1:-1,sz=i<2||i>5?1:-1;
    const chamfer=i%4===0||i%4===3;
    trim.point(-5+sx*(2.5+b-(chamfer?.021:0)),y,-9+sz*(1.25+b-(chamfer?0:.021)),c);
  },true);
  for(const s of [-1,1]){
    trim.turn(-5,3.973,-9+s,'x',[[-2.361,.077,tea],[2.361,.077,wood]]);
    trim.turn(-5+s*2.31,3.97,-9,'z',[[-1.055,.083,wood],[1.055,.083,wood]]);
    for(const end of [-1,1]){
      const x=-5+2.2*s,z=-9+end;
      trim.turn(x,0,z,'y',[
        [.58,.112,tea],[.63,.126,wood],[.673,.112,wood],[.729,.087,tea],[.863,.129,wood],
      ]);
      if(end===1)trim.turn(x,0,z,'y',[[1.24,.065,wood],[3.975,.065,wood]]);
      for(const y of [1.34,3.848])trim.turn(x,y,z,'y',[
        [-.077,.079,tea],[-.049,.088,wood],[-.036,.089,brass],[-.019,.082,brass],[.055,.077,tea],
      ]);
    }
  }
}

function canopy(cloth:Surface,trim:Surface){
  frame(trim);
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      curtain(cloth,trim,side,end);
      valance(cloth,-5+side*1.184,-9+end*1.055,true,2.368,3.945,.586,rose,end);
    }
    valance(cloth,-5+side*2.338,-9,false,2.17,3.945,.586,rose,side);
  }
  cushion(cloth,-5,1.24,-9,4.687,2.282,.166,pearl,brass);
  cushion(cloth,-6.483,1.385,-9.03,.719,1.33,.302,jade,gold);
  bolster(cloth);
  cushion(cloth,-4.557,1.393,-8.993,2.98,1.797,.147,silk,rose,true);
  cushion(cloth,-5.812,1.515,-8.993,.49,1.802,.096,pearl,gold);
}

export function chamberSilkModel(placeId:string,low:boolean){
  const cloth=new Surface(low),trim=new Surface(low);
  if(placeId==='yihongyuan')canopy(cloth,trim);
  if(placeId==='xiaoxiangguan'){
    cushion(cloth,4,.968,-8,2.79,1.492,.132,new T.Color('#a7bbaa'),jade,true);
    cushion(cloth,4.913,1.078,-7.995,.588,1.06,.226,jade,pearl);
  }
  if(placeId==='nuanxiangwu'){
    cushion(cloth,5,1.15,-9,3.807,2.392,.158,new T.Color('#cc937a'),rose,true);
    cushion(cloth,6.298,1.292,-9.12,.676,1.41,.287,new T.Color('#bc7f4f'),pearl);
    for(const x of [-3,-1,1])valance(cloth,x,-2.75,true,2.004,4.296,.979,rose,1);
  }
  const meshes=[cloth.mesh(true)];
  if(placeId==='yihongyuan')meshes.push(trim.mesh(false));
  return meshes;
}
