import {Vector3} from 'three';
import {pictureView} from './pictureCamera';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {morph,reach,type Rig} from './rig';
import {between,compose,ease,forward,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

const uncover='original80.048.picture/uncover',recognize='original80.048.picture/recognize';
const tease='original80.048.picture/tease',ask='original80.050.urge/ask',enter='original80.050.urge/enter';
export const pictureScene='original80.048.picture',winterPicture='original80.050.urge';
export const silkTop=1.748,canvasZ=-.802,canvasY=1.232;
export const canvasWidth=1.424,canvasHeight=.871;
export const pictureFigures:XYZ[]=[[.371,1.184,canvasZ],[.144,1.171,canvasZ]];

// The text leaves the choice of lifters open. Each gathers one end of
// the hem, with a slight delay before Xiangling catches up with Xichun.
export function silkLift(t:number,side:number){
  return side<0?ease(t,.168,.662):ease(t,.219,.725);
}
export function silkCorner(t:number,side:number):XYZ{
  const pull=silkLift(t,side);
  return [side*(.734+.026*pull),.901+.625*pull,-.67+.043*Math.sin(pull*Math.PI)];
}
export function picturePoint(t:number):XYZ{
  const next=ease(t,.376,.529);
  const [a,b]=pictureFigures;
  return [a[0]+(b[0]-a[0])*next-.011,a[1]+(b[1]-a[1])*next-.07-.032*Math.sin(next*Math.PI),
    canvasZ+.031+.055*Math.sin(next*Math.PI)];
}

export function pictureMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const id=a.id;
  switch(p.id){
    case uncover:{
      const step=ease(t,.779,.973);
      if(id==='xichun')return forward(-.913-.029*step,-.326+.145*step,2.184-.361*step,between(t,.778,.986,.087),-.053,.218-.303*silkLift(t,-1));
      if(id==='xiangling')return forward(.939,-.317,-2.163,0,.081,.267-.279*silkLift(t,1));
      if(id==='tanchun')return forward(1.412,.412,-2.057,0,-.041,.12-.114*silkLift(t,-1));
      break;
    }
    case recognize:{
      const show=between(t,.022,.94,.134);
      if(id==='xichun')return forward(-.942,-.181,1.823,0,.069,.064);
      if(id==='xiangling')return forward(.939-.392*show,-.317-.085*show,-2.163-.125*show,
        between(t,.036,.188,.069)+between(t,.786,.95,.067),-.026,.146);
      if(id==='tanchun')return forward(1.412,.412,-2.057,0,.117,.088);
      break;
    }
    case tease:{
      const turn=ease(t,.066,.519);
      if(id==='xichun')return forward(-.942,-.181,1.823-.542*turn,0,.091,.113*turn);
      if(id==='xiangling')return forward(.939-.549*turn,-.317+.328*turn,-2.163-2.969*turn,
        between(t,.032,.541),.042,.146-.227*turn+.132*ease(t,.701,.912));
      if(id==='tanchun')return forward(1.412-.117*turn,.412-.294*turn,-2.057+.403*turn,between(t,.026,.559),-.084,.089);
      break;
    }
    case ask:{
      const look=between(t,.271,.82,.187);
      if(id==='jiamu')return forward(-.806,.123,1.834+.351*look,0,-.036,.037);
      if(id==='xichun')return forward(.73,-.161,-1.349-.692*look,0,-.151,.114*between(t,.289,.951));
      break;
    }
    case enter:{
      const turn=ease(t,.444,.691),arrive=ease(t,.384,.751);
      if(id==='jiamu')return forward(-.806,.123,1.834-.495*turn,0,-.073,.072);
      if(id==='xichun')return forward(.73-.416*turn,-.161-.151*turn,-1.349+2.345*turn,
        between(t,.413,.701,.092),.089,.06);
      if(id==='wangxifeng')return forward(1.344-.123*arrive,1.153-.849*arrive,-2.474+1.065*arrive,
        between(t,.38,.77,.113),.126,.137*between(t,.591,.92));
      break;
    }
  }
}

export function pictureFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  if(p.scene.id!==pictureScene&&p.scene.id!==winterPicture)return;
  if(lens==='portrait')return;
  const wide=lens==='wide';
  const {eye,aim,spread,fov}=wide
    ? {...compose([.29,1.656,4.91],[.302,.966,-.243],36),spread:.483}
    : pictureView(p.beat.id,t,aspect);
  // The stage widens its field of view to 59° on narrow screens.
  // Back the camera up when the whole group still would not fit.
  const back=Math.max(0,spread/(Math.tan(59*Math.PI/360)*aspect)-1);
  eye[2]+=(eye[2]-aim[2])*back;
  const span=p.visible.length===2?1.34:1.57;
  const half=Math.max(Math.tan(fov*Math.PI/360),spread/Math.max(aspect,span));
  return compose(eye,aim,2*Math.atan(half)*180/Math.PI);
}

export function pictureAct(rig:Rig,p:Performance,id:string,t:number){
  if(p.scene.id!==pictureScene&&p.scene.id!==winterPicture)return;
  const hand=(side:'left'|'right',point:XYZ,weight:number,curl=.134,finger=false)=>{
    reach(rig,side,new Vector3(...point),weight,finger);
    morph(rig[side+'Hand'],'grasp',curl*weight);
  };
  switch(p.id){
    case uncover:{
      if(id!=='xiangling'&&id!=='xichun')return;
      const left=id==='xichun',point=silkCorner(t,left?-1:1);
      // Draw each hand away from the peg before lowering the forearm.
      const release=left?ease(t,.682,.75):ease(t,.748,.816);
      point[2]+=.035+.006*(1-ease(point[1],.924,1.02))+.138*release;
      point[1]-=.067*release;
      hand(left?'right':'left',point,left?between(t,.014,.862,.118):between(t,.046,.937,.127),.612-.519*release);
      break;
    }
    case recognize:
      if(id==='xiangling'){
        const point=between(t,.091,.857,.119);
        hand('left',picturePoint(t),point,.316,true);
        // Present the index edge instead of covering the figure with
        // an open palm. The fingertip hovers just off the painted silk.
        rig.leftForearm.rotateY(-.87*point);
      }
      break;
    case tease:
      if(id==='tanchun')hand('left',[.932,1.221+.039*Math.sin(t*18),-.016],between(t,.192,.812,.174));
      if(id==='xiangling')rig.head.rotation.z+=.079*between(t,.503,.87);
      break;
    case ask:
      if(id==='jiamu')hand('left',[-.389,1.109,-.089],between(t,.038,.329,.114));
      if(id==='xichun')hand('left',[.506,1.211,-.551],between(t,.356,.837,.184));
      break;
    case enter:
      if(id==='jiamu'){
        hand('left',[-.321,1.061+.078*Math.sin(t*27),-.053],between(t,.018,.439,.121));
        rig.head.rotation.y-=.203*ease(t,.372,.59);
      }
      if(id==='wangxifeng')hand('right',[.954,1.079,.353],between(t,.685,.956,.096));
      break;
  }
}
