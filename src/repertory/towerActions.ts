import {MathUtils,Vector3} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {morph,reach,type Rig} from './rig';
import {claspHands,towerStep} from './towerHands';
import {between,compose,ease,forward,mix,type Lens,type XYZ} from './staging';

export const towerScene='original80.040.tower';
const liwan:XYZ=[-.89,1.431,.018],visitor:XYZ=[.097,1.359,.103];
const upstairs:XYZ=[.161,3.753,-3.076],edge:XYZ=[1.482,.761,.246];

export function towerMark(p:Performance,a:RepertoryActor,t:number){
  if(p.scene.id!==towerScene)return;
  if(a.id==='liwan')return forward(-.971,.012,1.716);
  const id=p.beat.id,child=a.id==='baner';
  const turn=id==='invite'?ease(t,child?.634:.473,child?.951:.847):id==='hand'?1:0;
  const meet=id==='hand'?between(t,.056,.832,.247):0;
  const walk=id==='hand'?towerStep(child,t):0;
  const stride=id==='hand'?between(t,child?.664:.592,child?.971:.93,.121):0;
  return child?forward(.729-.172*walk,.113-.691*walk,-.884-1.529*turn+.751*meet-.513*walk,stride*.54):
    forward(.104-.187*walk,.027-.784*walk,-1.027-1.697*turn-1.354*meet-.562*walk,stride*.56);
}

export function towerFrame(p:Performance,t:number,lens:Lens,aspect:number){
  if(p.scene.id!==towerScene||lens!=='director')return;
  const narrow=aspect<1;
  switch(p.beat.id){
    case 'careful':{
      const up=between(t,.006,.689,.228);
      return compose([.524,1.343-.236*up,4.107],[.083,1.084+.528*up,-.027],35.9+2.7*up);
    }
    case 'invite':
      return compose([.204-.711*ease(t,.19,.709),1.403,3.613],[-.165,1.217,-.05],32.1);
    case 'hand':{
      const join=ease(t,.387,.896);
      return compose([.801-.341*join,1.272+.228*join,(narrow?2.986:2.259)+.511*join],
        [.388-.194*join,1.024,-.153-.414*join],32.6);
    }
  }
}

const blend=(a:XYZ,b:XYZ,w:number):XYZ=>[mix(a[0],b[0],w),mix(a[1],b[1],w),mix(a[2],b[2],w)];
// Travel in angles while looking from the child back to the stairs.
// A straight interpolation of points would pass too close to her nose.
function turnTo(rig:Rig,from:XYZ,to:XYZ,k:number):XYZ{
  if(k===0)return from;
  if(k===1)return to;
  const centre=rig.head.getWorldPosition(new Vector3());
  centre.y+=.042;
  const a=new Vector3(...from).sub(centre),b=new Vector3(...to).sub(centre);
  const length=mix(a.length(),b.length(),k);
  const angle=Math.atan2(a.x,a.z),arc=Math.atan2(b.x,b.z)-angle;
  const yaw=angle+k*Math.atan2(Math.sin(arc),Math.cos(arc));
  const pitch=mix(Math.atan2(a.y,Math.hypot(a.x,a.z)),Math.atan2(b.y,Math.hypot(b.x,b.z)),k);
  return [centre.x+length*Math.cos(pitch)*Math.sin(yaw),centre.y+length*Math.sin(pitch),
    centre.z+length*Math.cos(pitch)*Math.cos(yaw)];
}
function face(rig:Rig,point:XYZ,nod=0,roll=0){
  const {head,eyes}=rig;
  const target=new Vector3(...point);
  const {x,y,z}=head.parent!.worldToLocal(target.clone()).sub(head.position);
  const pitch=Math.atan2(.042-y,Math.hypot(x,z));
  head.rotation.set(MathUtils.clamp(.747*pitch+nod,-.445,.328),
    MathUtils.clamp(.801*Math.atan2(x,z),-.732,.732),roll,'YXZ');
  const focus=eyes.worldToLocal(target);
  for(const eye of [rig.leftEye,rig.rightEye]){
    const v=focus.clone().sub(eye.position);
    eye.rotation.set(MathUtils.clamp(Math.atan2(-v.y,Math.hypot(v.x,v.z)),-.185,.284),
      MathUtils.clamp(Math.atan2(v.x,v.z),-.207,.207),0);
  }
}
function sleeves(rig:Rig){
  const y=rig.leftArm.position.y;
  reach(rig,'left',rig.body.localToWorld(new Vector3(.023,y-.34,.228)),1);
  reach(rig,'right',rig.body.localToWorld(new Vector3(-.02,y-.233,.294)),1);
  morph(rig.leftHand,'grasp',.255);morph(rig.rightHand,'grasp',.292);
}

function remind(rig:Rig,beat:string,t:number){
  const careful=beat==='careful',invite=beat==='invite';
  const table=careful?1-ease(t,.017,.197)+between(t,.289,.907,.157):0;
  const ask=invite?between(t,.056,.761,.177):0;
  const follow=beat==='hand'?ease(t,.014,.269):0;
  const away=beat==='hand'?towerStep(false,t):0;
  rig.body.rotation.y=.401-.475*table-.586*ask-.395*follow+.377*away;
  rig.body.rotation.x=-.046+.112*table+.067*ask+.081*follow;
  const focus=blend(blend(upstairs,edge,table),[visitor[0]-.187*away,visitor[1],visitor[2]-.784*away],ask+follow);
  face(rig,focus,0,-.054*ask);
  sleeves(rig);
  if(careful){
    const warn=between(t,.226,.886,.149);
    const settle=ease(t,.394,.597);
    const shoulder=rig.rightArm.getWorldPosition(new Vector3());
    const gesture=new Vector3(-.588,1.267-.174*settle,.156).sub(shoulder).clampLength(0,.464);
    reach(rig,'right',gesture.add(shoulder),warn);
    morph(rig.rightHand,'grasp',.282-.192*warn);
  }else if(invite){
    const point=between(t,.289,.964,.203);
    reach(rig,'right',new Vector3(-.728,1.329+.116*point,-.284),point);
    morph(rig.rightHand,'grasp',.292-.195*point);
  }
  for(const part of [rig.face,rig.lashes,rig.brows])morph(part,'smile',.512*ask+.213*follow);
}

export function towerAct(rig:Rig,p:Performance,id:string,t:number){
  if(p.scene.id!==towerScene)return;
  const beat=p.beat.id;
  if(id==='liwan')return remind(rig,beat,t);
  const child=id==='baner';
  const turn=beat==='invite'?ease(t,child?.562:.419,child?.916:.816):beat==='hand'?1:0;
  const clasp=beat==='hand'?between(t,.016,.766,.233):0;
  const glance=beat==='careful'?between(t,child?.324:.199,child?.798:.668,.213):0;
  const far:XYZ=[-.995,2.364,-.778];
  const look=blend(blend(liwan,far,glance),upstairs,turn);
  const other:XYZ=child?[.267,1.324,.023]:[.715,1.012,.13];
  rig.body.rotation.y=child?-.22-.271*glance+.182*turn+.094*clasp:-.142-.278*glance+.237*turn-.312*clasp;
  rig.body.rotation.x=-.043*turn+(child?.023:.129)*clasp;
  face(rig,turnTo(rig,look,other,clasp),0,child?-.066:.041*turn);
  sleeves(rig);
  if(beat==='hand'){
    const free=child?'left':'right';
    const swing=between(t,.656,.943,.121);
    const rest=new Vector3(child?-.219:.116,rig[free+'Arm'].position.y-(child?.485:.413),.152+.051*swing);
    reach(rig,free,rig.body.localToWorld(rest),ease(t,.101,.329));
    morph(rig[free+'Hand'],'grasp',.28);
    claspHands(rig,child,t);
  }
  for(const part of [rig.face,rig.lashes,rig.brows])morph(part,'smile',(.312+.134*clasp)*turn);
}
