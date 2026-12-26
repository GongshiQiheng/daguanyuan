import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,InstancedMesh,Mesh,MeshBasicMaterial,
  MeshStandardMaterial,Object3D,Vector3} from 'three';
import {ease,hill} from './flowerSlopeHill';

const {PI,cos,sin}=Math;
// At the chapter break the wind carries on without resetting its phase.
// Millisecond offsets keep both ends of every cut exactly equal.
const beats=[['carry',8000],['stop',5800],['verse',8500],['mourn',8500],
  ['fall',8800],['return',7600],['ask',6800],['answer',6500],['part',7100]] as const;
export type SlopeBeat=typeof beats[number][0];
export function slopeSeconds(beat:string,t:number){
  let start=-30800;
  for(const [id,duration] of beats){
    if(id===beat)return (start+duration*Math.max(0,Math.min(1,t)))/1000;
    start+=duration;
  }
  return 0;
}

function petals(){
  const xyz:number[]=[],rgb:number[]=[],indices:number[]=[];
  const colour=new Color();
  const point=(x:number,y:number,z:number,k:number,wash:number)=>{
    xyz.push(x,y,z);
    rgb.push(colour.r*k,colour.g*k*wash,colour.b*k*wash);
    return xyz.length/3-1;
  };
  // The centre line bows inwards. The two sides turn up and the rim dips
  // at its centre to give each pale lip a small cleft.
  const rows=[[.213,.279],[.565,.444],[.868,.391],[.986,.224]];
  function petal(at:Vector3,dye:string,theta:number,length:number,curl:number,twist:number){
    colour.set(dye);
    const u=cos(theta),v=sin(theta);
    const start=point(at.x,at.y,at.z,.605,.49);
    let last=start;
    for(const [i,[d,r]] of rows.entries()){
      const row=xyz.length/3;
      for(const s of [-1,0,1]){
        const l=length*(d+(i===3?-.049:0)*(1-s*s));
        const w=length*(r*s+.042*sin(PI*d)*twist);
        const h=length*(d*d*curl+r*(.33*s*s+.124*s*twist)+.046*sin(d*3.14));
        point(at.x+u*l+v*w,at.y+h,at.z+v*l-u*w,.79+.296*d+.063*s*s,.623+.38*d);
      }
      if(!i)indices.push(start,row,row+1,start,row+1,row+2);
      else for(let j=0;j<2;j++)indices.push(last+j,row+j,last+j+1,last+j+1,row+j,row+j+1);
      last=row;
    }
  }
  function centre(at:Vector3,r:number){
    colour.set('#dd8b34');
    const p=point(at.x,at.y+r*.82,at.z,1.38,1.31);
    for(let i=0;i<8;i++){
      const a=i*PI*.25;
      const k=point(at.x+r*cos(a),at.y+r*.49,at.z-r*sin(a),1.14,1.19);
      indices.push(p,k,i===7?p+1:k+2);
      const m=point(at.x+1.34*r*cos(a+.35),at.y+r*(1.49+.39*cos(a*4)),at.z-1.34*r*sin(a+.35),1.84,1.84);
      indices.push(p,k,m);
    }
  }
  function bake(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
  return {petal,centre,bake,get count(){return xyz.length/3}};
}

const rose=['#f3c2b5','#e99090','#efafaa','#fff0dd','#fee1cd','#d58081'];
function random(seed:number){
  return (a:number,b:number)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// All soft contacts share a single small transparent batch. They sit only
// on the level centre of the path, below the opaque curls and above y=0.
function contacts(){
  const xyz:number[]=[],rgba:number[]=[],indices:number[]=[];
  const ink=new Color('#281611');
  const point=(x:number,z:number,a:number)=>{
    xyz.push(x,.0011,z);
    rgba.push(ink.r,ink.g,ink.b,a);
  };
  function fall(x:number,z:number,r:number,k:number){
    const p=xyz.length/3;
    point(x+.083*r,z+.137*r,k);
    for(let i=0;i<8;i++){
      const t=i*PI/4;
      point(x+cos(t)*r,z+sin(t)*r*.82,0);
      indices.push(p,p+1+(i+1)%8,p+1+i);
    }
    return p;
  }
  function mesh(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new Float32BufferAttribute(rgba,4));
    g.setIndex(indices);g.computeBoundingSphere();
    const m=new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
    const object=new Mesh(g,m);
    object.name='flower-slope-contact';
    return object;
  }
  return {fall,mesh};
}
export type FallenPiece={x:number;z:number;start:number;end:number;shadow:number;alpha:number;whole:boolean};
export function fallenBlossoms(compact:boolean){
  const shapes=petals(),shades=contacts(),at=new Vector3(),b=random(29461);
  const dye=()=>rose[Math.floor(b(0,rose.length))];
  const pieces:FallenPiece[]=[];
  function piece(x:number,z:number,r:number,alpha:number,whole:boolean){
    const start=pieces.at(-1)?.end??0;
    pieces.push({x,z,start,end:shapes.count,shadow:shades.fall(x,z,r,alpha),alpha,whole});
  }
  // A few blooms still hold together. Between them lie loose petals,
  // scattered from the fold of Baoyu's robe on the previous page.
  for(const [x,z,r,n] of [[.06,.53,.076,6],[-.126,.463,.059,4],[.207,.607,.044,5],
    [-.381,.641,.043,3],[.128,.381,.051,5],[.436,.717,.055,4],[-.638,.424,.052,4],
    [-.068,.749,.041,3],[.349,-.357,.045,5],[.926,.411,.046,4]]){
    at.set(x,.005,z);
    const tint=dye(),start=b(-1,1);
    for(let i=0;i<n;i++){
      shapes.petal(at,tint,start+2*PI*i/n+b(-.101,.101),r*b(.88,1.12),b(.16,.43),b(-1.3,1.3));
    }
    shapes.centre(at,.181*r);
    piece(x,z,1.69*r,.8,true);
  }
  // Space the loose fragments irregularly, with a slight windward drift.
  for(let i=0;i<(compact?79:133);i++){
    const clustered=i<47;
    const a=b(0,PI*2),r=clustered?b(.084,.49):b(.39,1.39);
    const x=.025+cos(a)*r,z=.48+sin(a)*r*(clustered?.49:.767)+.138*x;
    if(Math.abs(x)>.342&&Math.abs(x)<.984&&z<.36&&z>-.298)continue;
    const theta=b(-PI,PI),length=b(.032,.067);
    at.set(x,b(.0021,.0058),z);
    const faded=i%15===1;
    shapes.petal(at,faded?'#b69d66':dye(),theta,length,faded?.107:b(.04,.296),b(-1.33,1.33));
    piece(x+.49*length*cos(theta),z+.49*length*sin(theta),.916*length,.594,false);
  }
  const still=new Mesh(shapes.bake(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.829}));
  still.name='flower-slope-remnants';still.receiveShadow=true;
  return {still,shade:shades.mesh(),pieces};
}

export function windblown(compact:boolean){
  const geometry=petals(),b=random(27946),count=compact?12:19;
  geometry.petal(new Vector3(-.5,0,0),'#fff8f2',0,1,.232,.71);
  const drift=new InstancedMesh(geometry.bake(),new MeshStandardMaterial({
    vertexColors:true,roughness:.873,side:DoubleSide,
  }),count);
  drift.name='flower-slope-drift';
  drift.frustumCulled=false;
  const obj=new Object3D(),colour=new Color();
  const flight=Array.from({length:count},(_,i)=>{
    drift.setColorAt(i,colour.set(rose[i%rose.length]));
    const x=b(-2.27,1.72),z=b(-2.312,-.483);
    return {x,z,low:hill(x,z),height:b(2.44,3.44),duration:b(4.911,7.343),phase:b(0,1),size:b(.024,.05)};
  });
  let last=NaN;
  function update(time:number){
    if(time===last)return;
    last=time;
    for(let i=0;i<count;i++){
      const {x,z,low,height,duration,phase,size}=flight[i];
      const cycle=time/duration+phase,t=cycle-Math.floor(cycle),w=t*PI*2+i;
      const sway=.051*sin(w*2.36)+.143*cos(w*.88)+.062*sin(w*4.338);
      const h=height*(1-t);
      obj.position.set(x+t*.837+sway,low+h+.046*cos(w*2.113),z+.246*sin(w*.968));
      obj.rotation.set(1.16*cos(w*2.05)+w*.924,.52*sin(w*2.877)+w*.618,1.2*sin(w*1.62));
      obj.scale.setScalar(size*ease(0,.069,t)*ease(1,.898,t));
      obj.updateMatrix();
      drift.setMatrixAt(i,obj.matrix);
    }
    drift.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {drift,update};
}
