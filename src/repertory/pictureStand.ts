import * as T from 'three';
import {Inlay} from './inlay';
import {canvasHeight,canvasWidth,canvasY,canvasZ,silkCorner,silkTop} from './pictureActions';
import {ease} from './staging';
import {unfinishedGarden} from './pictureScroll';

const lacquer='#74392c',dark='#422724',rim='#ad734a',gilt='#d3a961',jade='#37625a',ink='#283c3b';
const pi=Math.PI;

// The upright support is staging. Only the exposed silk in chapter 48
// carries an image. The two empty hooks and the same lower shelf are
// visible in chapter 50, when Xichun says the picture is put away.
function frame(winter:boolean){
  const g=new Inlay();
  for(const side of [-1,1]){
    const x=side*.731;
    g.box([x,.037,-.991],[.121,.074,.596],dark,.008);
    g.box([x,.093,-.991],[.079,.038,.449],rim);
    g.box([x,.941,-.91],[.079,1.791,.078],lacquer,.006);
    g.line([[x,.081,-1.226],[x,.645,-.937]],.033,lacquer);
    g.box([x,.389,-.862],[.017,.464,.023],gilt);
    for(const y of [.155,.631,1.827]){
      g.box([x,y,-.913],[.102,.062,.098],dark);
      g.box([x,y+.033,-.913],[.104,.009,.101],gilt);
    }
    for(const d of [-1,1])g.line([[x,.218,-.911],[x,.326,-.911+d*.128]],.012,rim);
    g.bead([x,1.892,-.914],[.044,.057,.044],rim);
    g.ring([x,1.596,-.854],.029,.005,gilt);
    // The silk corners rest on the pegs, even after the hands release.
    g.line([[x,1.527,-.863],[x+.03*side,1.527,-.686]],.01,gilt);
    g.bead([x+.03*side,1.527,-.686],[.018,.02,.013],gilt);
    if(!winter){
      g.box([x,1.232,-.825],[.037,1.004,.038],jade);
      g.box([x-side*.018,1.232,-.805],[.007,.979,.009],gilt);
    }
  }
  for(const y of [.277,.66,1.749]){
    g.box([0,y,-.919],[1.529,.071,.061],lacquer,.004);
    g.box([0,y+.023,-.887],[1.51,.009,.006],gilt);
  }
  g.box([0,.364,-.915],[1.31,.119,.027],jade);
  for(let i=-4;i<=4;i++){
    g.box([i*.139,.365,-.894],[.082,.082,.012],gilt,0,pi/4);
    g.box([i*.139,.365,-.883],[.06,.06,.014],ink,0,pi/4);
  }
  g.box([0,.716,-.842],[1.643,.058,.236],dark,.006);
  g.box([0,.754,-.842],[1.669,.018,.242],rim);
  g.box([0,.716,-.721],[1.616,.009,.007],gilt);
  if(!winter){
    g.box([0,1.23,-.839],[1.471,.978,.041],jade);
    for(const y of [.784,1.684]){
      g.box([0,y,-.809],[1.443,.018,.014],gilt);
      g.box([0,y,-.801],[1.438,.009,.006],rim);
    }
    g.line([[-.82,silkTop,-.704],[.82,silkTop,-.704]],.014,rim);
    for(const s of [-1,1]){
      g.line([[s*.734,silkTop,-.881],[s*.734,silkTop,-.704]],.012,gilt);
      g.bead([s*.824,silkTop,-.704],[.027,.024,.024],gilt);
    }
  }
  return g.mesh('picture-stand',.714,.069);
}

// A single indexed, translucent cloth. Keep the two far corners on the
// same trajectories used by the hand solver. Longitudinal folds gather
// under the rail as the two hands lift at slightly different moments.
function gauze(){
  const cols=64,rows=30,g=new T.BufferGeometry();
  const count=(cols+1)*(rows+1),p=new T.BufferAttribute(new Float32Array(count*3),3);
  const colors=new T.BufferAttribute(new Float32Array(count*4),4);
  const indices:number[]=[];
  const weave=new T.Color('#88ad9d'),border=new T.Color('#28584d'),thread=new T.Color('#ceab67');
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=j*(cols+1)+i;
    if(i<cols&&j<rows)indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    const seam=i===0||i===cols||j===0||j===rows;
    const motif=(j===1||j===rows-1)&&(i%4===1||i%4===3);
    const tint=seam?border:motif?thread:weave;
    const light=.804+.12*Math.cos(i*pi/4)+.082*Math.sin(j*1.55+i*.09);
    colors.setXYZW(k,tint.r*light,tint.g*light,tint.b*light,seam||motif?.974:.748+.065*Math.cos(i*.746+j*.105));
  }
  g.setIndex(indices);
  g.setAttribute('position',p.setUsage(T.DynamicDrawUsage));
  g.setAttribute('color',colors);
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,vertexColors:true,depthWrite:false});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;
  mesh.name='picture-silk-gauze';
  let previous=-1;
  const update=(t:number)=>{
    const time=Math.min(.781,Math.max(.128,t));
    if(time===previous)return;
    previous=time;
    const a=silkCorner(time,-1),b=silkCorner(time,1);
    for(let i=0;i<=cols;i++){
      const u=i/cols,mid=4*u*(1-u),edge=ease(mid,0,.21);
      const high=(a[1]+(b[1]-a[1])*u-.901)/.625;
      const hem=.901+.625*high-.101*edge-.029*mid*high;
      const roll=pi*(16*u+.154*Math.sin(13*time+u*4));
      const fall=.047*Math.sin(8*u+17*time)*high*(1-high);
      for(let j=0;j<=rows;j++){
        const v=j/rows,w=1-v;
        const x=(a[0]+(b[0]-a[0])*u)*w+(2*u-1)*.737*v;
        const y=hem*w+silkTop*v+.013*edge*Math.sin(roll)*w+fall*edge*w;
        const fold=.011*Math.sin(roll)+high*.023*Math.cos(11*pi*v+Math.sin(6*u));
        const z=(a[2]+(b[2]-a[2])*u)*w-.702*v+fold*edge;
        p.setXYZ(j*(cols+1)+i,x,y,z);
      }
    }
    p.needsUpdate=true;
  };
  update(0);
  return {mesh,update};
}

export function pictureStand(winter:boolean){
  const stand=frame(winter),root=new T.Group();
  root.add(stand);
  const silk=winter?undefined:gauze();
  const map=silk&&typeof document!=='undefined'?unfinishedGarden():null;
  const art=silk?new T.Mesh(new T.PlaneGeometry(canvasWidth,canvasHeight),
    new T.MeshBasicMaterial({map,color:map?'#ffffff':'#e8d4ae',toneMapped:false})):null;
  if(art&&silk){
    art.name='unfinished-garden';
    art.position.set(0,canvasY,canvasZ);
    root.add(art,silk.mesh);
  }
  return {root,stand,art,silk:silk?.mesh,update(t:number){silk?.update(t)},dispose(){
    stand.geometry.dispose();stand.material.dispose();map?.dispose();
    art?.geometry.dispose();art?.material.dispose();
    silk?.mesh.geometry.dispose();silk?.mesh.material.dispose();
  }};
}
