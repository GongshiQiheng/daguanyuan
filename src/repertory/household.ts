import {Quaternion,Vector3,type Object3D} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import type {Contact} from './movement';
import {morph,reach,type Rig} from './rig';
import {between,compose,ease,forward,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

export const promise='cheng120.113.entrust';
export const school='cheng120.092.school-leave';

export function familyMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const b=p.beat.id;
  if(p.scene.id===promise){
    const shaken=between(t,.185,.758,.231);
    if(a.id==='wangxifeng')return forward(.787,-.516,.69,0,b==='bracelet'?.285*shaken:-.231,.086);
    const no=b==='decline'?between(t,.049,.781,.166):0;
    const assent=b==='answer'?between(t,.033,.476,.168):0;
    return forward(-1.157,.397,1.317,0,.425+.211*no*Math.sin(22*t),.089+.106*no+.153*assent);
  }
  if(p.scene.id!==school)return;
  const toRight=b==='rest'?ease(t,.05,.391):b==='tease'?1-ease(t,.518,.841):0;
  const voice=b==='word'?ease(t,.03,.364):b==='joy'?1-ease(t,.089,.531):0;
  const wait=between(t,.173,.837,.235);
  if(a.id==='sheyue'){
    const arrive=b==='rest'?ease(t,.014,.276):1;
    return forward(1.483-.572*arrive,.113-.137*arrive,-.998,1-arrive,-.386,.143-.213*wait);
  }
  if(a.id==='xiren'){
    const scold=b==='tease'?between(t,.043,.562,.132):0;
    return forward(-.739,.101,.965-.316*voice,0,.316+.171*scold-.598*voice,
      .119-.202*scold+(b==='joy'?.346*ease(t,.272,.783):.084*wait));
  }
  const heard=1.087*voice;
  return forward(.046,-.148,-.591+1.318*toRight+heard,0,
    -.316+.644*toRight+.615*voice,.027+(b==='ask'?.304*wait:b==='study'?.32*ease(t,.238,.868):-.131*wait));
}

export function familyFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  const b=p.beat.id;
  if(p.scene.id===promise){
    if(lens==='wide')return compose([1.553,2.05,3.768],[-.072,.747,-.191],34);
    if(lens==='portrait')return compose([-.843,1.479,1.099],[-.634,.922,-.447],24);
    if(b==='bracelet'){
      const reach=between(t,.078,.979,.227),offer=ease(t,.568,.888);
      return compose([-.179-.217*reach,1.357+.073*reach,1.611-.911*reach+.448*offer],
        [-.527-.214*offer,.942-.063*ease(t,.407,.631)+.033*offer,-.278+.167*ease(t,.373,.714)],26-3*reach+7*offer);
    }
    if(b==='decline'){
      const back=ease(t,.074,.578);
      return compose([-.339+.606*back,1.385,1.432+.857*back],[-.784-.069*back,.945+.04*back,.087],29);
    }
    if(b==='trust'){
      const look=ease(t,.21,.82);
      return compose([.272-.711*look,1.442,2.294-1.074*look],[-.759+.085*look,.907,-.176-.249*look],30-5*look);
    }
    if(b==='answer')return compose([.372-.24*t,1.367,2.648],[-.819,.946,-.037],30);
    return compose([1.237-.501*t,1.648,3.116-.423*t],[-.612,.901,-.147],31);
  }
  if(p.scene.id!==school||lens==='portrait')return;
  if(lens==='wide')return compose([.562,1.673,5.336],[0,1.021,-.144],36);
  if(b==='ask')return compose([-.776+.647*t,1.59,3.242-.412*t],[-.322,1.226,-.031],32);
  if(b==='study')return compose([.401-.392*t,1.519,2.503],[-.498,1.291,.022],31);
  if(b==='rest'||b==='tease'){
    const tight=b==='tease'?between(t,.117,.933,.236):0;
    const turn=ease(t,.105,.55);
    const margin=aspect<1.23?.226:0;
    return compose([b==='rest'?.354-.622*turn:-.167+.898*turn,1.404,3.62-.285*tight+margin],[.147-.078*turn,1.224,-.048],32);
  }
  if(b==='word')return compose([-.22+.451*t,1.54,3.186],[-.324+.313*t,1.249,-.074],31);
  const exit=ease(t,.517,.907);
  return compose([-.068+.373*exit,1.554,2.199+.482*exit],[.035-.453*exit,1.346-.086*exit,-.124+.174*exit],27+3*exit);
}

export function familyContacts(p:Performance,id:string,t:number):Contact[]{
  const b=p.beat.id;
  if(p.scene.id===school){
    const weight=between(t,.067,.948,.254);
    if(id==='baoyu'&&b==='ask')return [{side:'left',point:[-.291,1.276,.097],weight,curl:.244}];
    if(id==='baoyu'&&b==='joy')return [{side:'right',point:[.242,1.332,.213],weight,curl:.59}];
    if(id==='xiren'&&b==='tease')return [{side:'right',point:[-.297,1.149,.213],weight:between(t,.014,.531,.149),curl:.367}];
    if(id==='sheyue'&&b==='tease')return [{side:'left',point:[.568,1.317,.046],weight:between(t,.497,.984,.153),curl:.113}];
  }
  if(p.scene.id!==promise)return [];
  if(id==='wangxifeng'){
    const rise=b==='bracelet'?between(t,.041,.937,.176):0;
    const point:XYZ=[-.338-.112*rise,.927+.09*rise,-.359+.106*rise];
    return [{side:'right',point,weight:1,curl:.131}];
  }
  if(id==='liulaolao'){
    const no=b==='decline'?between(t,.047,.916,.205):0;
    const promise=b==='answer'?between(t,.017,.697,.206):0;
    return [{side:'left',point:[-.894+no*(.026+.043*Math.sin(21*t)),.597+.354*no+.187*promise,.429-.202*no+.024*Math.cos(21*t)*no],weight:1,curl:.196-.152*no},
      {side:'right',point:[-.861,.573+.164*promise,.357-.037*promise],weight:1,curl:.183}];
  }
  return [];
}

const axis=new Vector3(0,0,1);
// One bracelet. Its plane is perpendicular to the actual forearm while
// worn, then follows the removing hand. Nobody else ever acquires it.
export function bangleAt(fore:Object3D,beat:string,t:number){
  const remove=beat==='bracelet';
  const free=remove?ease(t,.363,.613):beat==='bedside'?0:1;
  const offer=remove?ease(t,.585,.894):beat==='decline'?1:beat==='trust'?1-ease(t,.063,.406):0;
  const release=remove?ease(t,.529,.675):free;
  const grip=remove?ease(t,.183,.337):free;
  const origin=fore.getWorldPosition(new Vector3());
  const along=fore.localToWorld(new Vector3(0,-1,0)).sub(origin).normalize();
  const center=origin.clone().addScaledVector(along,-fore.userData.handAnchorY-.071+.172*free);
  const normal=along.clone().lerp(axis,release).normalize();
  const angle=new Quaternion().setFromUnitVectors(axis,normal);
  const offset=new Vector3(.013,-.047,0).applyQuaternion(angle);
  const home=new Vector3(-.412,.832,-.178),outward=new Vector3(-.761,.96,-.012);
  const destination=home.lerp(outward,offer);
  destination.y+=.029*Math.sin(Math.PI*offer);
  center.lerp(destination,release);
  const hand=center.clone().add(offset);
  return {center,angle,hand,grip,release,offer,free};
}

export function placeBangle(rig:Rig,beat:string,t:number){
  const frame=bangleAt(rig.rightForearm,beat,t);
  const rest=new Vector3(-.355,.785,-.138);
  reach(rig,'left',rest.lerp(frame.hand,frame.grip),1);
  morph(rig.leftHand,'grasp',.207+.511*frame.grip);
}
