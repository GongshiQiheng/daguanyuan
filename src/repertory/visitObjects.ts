import {Euler,MathUtils,Vector3} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {morph,reach,type Rig} from './rig';
import {between,clamp,compose,ease,forward,mix,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

const summons='original80.014.revisit/moment',powder='original80.060.revisit/moment',
  jewel='original80.073.revisit/moment',mantle='cheng120.089.revisit/moment',
  gifts='cheng120.090.revisit/moment',books='cheng120.118.revisit/moment';
const visits=new Set([summons,powder,jewel,mantle,gifts,books]);
export const hasVisitObjects=(p:Performance)=>visits.has(p.id);

// Directions and timings stage the selected paragraphs, not whole chapters.
// 090 uses the same threshold twice. Pinger is offstage before the second call.
function mark(code:string,id:string,t:number):PoseMark{
  switch(code){
    case summons:
      return id==='caiming'?forward(-.51,.029,.683,0,.34*ease(t,.36,.53),.441-.333*ease(t,.341,.555)):
        forward(.504,-.019,-.626,0,-.185+.318*ease(t,.331,.479),.079+.253*between(t,.292,.776));
    case powder:{
      const scatter=ease(t,.457,.542);
      if(id==='sheyue')return forward(-.127,-.657,-.17,0,-.132+.633*ease(t,.294,.572),.134+.208*scatter);
      if(id==='fangguan')return forward(-.473,.029,1.095,0,-.14,.345-.264*ease(t,.274,.451)+.161*scatter);
      return forward(.444,.035,-1.212+.361*ease(t,.483,.632),0,.045,.173+.296*between(t,.414,.877,.15));
    }
    case jewel:{
      const leave=ease(t,.752,.99);
      if(id==='xiuju')return forward(-.49-1.29*leave,-.036-.43*leave,
        -.55+1.639*ease(t,.103,.302)-2.934*ease(t,.672,.833),
        between(t,.75,1,.047),-.102,.338-.314*ease(t,.09,.313));
      return forward(.449,-.044,-.974,0,-.317*ease(t,.704,.915),.014+.241*between(t,.324,.761)+.19*ease(t,.787,.968));
    }
    case mantle:{
      if(id==='mingyan'){
        const step=1-ease(t,.009,.263);
        return forward(-.846-.47*step,.127+.112*step,1.354,between(t,0,.271,.074),0,-.145+.306*ease(t,.336,.551));
      }
      if(id==='baoyu')return forward(.032,.016,-.91,0,-.116,.053+.368*ease(t,.111,.318)-.204*between(t,.388,.616,.082));
      return forward(1.126,-.543,-.912,0,-.152,.035+.153*between(t,.701,.938,.092));
    }
    case gifts:{
      if(id==='xingxiuyan')return forward(-.488,.033,.976,0,.11-.539*between(t,.405,.855,.144),
        .108+.183*between(t,.136,.385,.097)+.166*ease(t,.767,.929));
      if(id==='pinger'){
        const arrive=1-ease(t,.4,.588);
        return forward(.015+1.914*arrive,-.657-.038*arrive,-.64-.847*arrive,between(t,.4,.599,.061),.061,.077);
      }
      // Leave the frame completely on the first refusal. On returning,
      // follow Pinger a step behind instead of walking across her face.
      const first=1-ease(t,0,.129),second=ease(t,.278,.41)-ease(t,.492,.676);
      const travel=first+second;
      return forward(.432+.689*first+1.526*second,.086-.091*travel,-1.18+.256*travel,
        between(t,.001,.132,.035)+between(t,.277,.415,.046)+between(t,.482,.677,.054),.033,.117);
    }
    case books:{
      if(id==='baoyu')return forward(-.25,.079,-.356,0,-.454*between(t,.225,.69,.21),.317-.274*ease(t,.198,.367)+.139*ease(t,.665,.876));
      if(id==='baochai')return forward(-1.039,.169,1.082,0,.127,.077-.116*ease(t,.593,.81));
      const n=id==='sheyue'?0:id==='qiuwen'?1:2;
      const start=[.172,.281,.124][n],step=ease(t,start,start+.352);
      // Stop before the fixed cabinet along the right wall of chamber.
      return forward([.494,.09,1.19][n]+[.504,.492,.429][n]*step,[.129,-.715,-.597][n]+.218*step,
        .516+.774*ease(t,start-.124,start+.052),between(t,start,start+.367,.072),-.27*(1-step),.201-.118*step);
    }
  }
  return forward(0,0,0);
}
export function visitObjectMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  if(hasVisitObjects(p))return mark(p.id,a.id,t);
}
export function visitObjectFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  if(lens==='portrait')return undefined;
  const wide=lens==='wide',tight=clamp((1.17-aspect)/.63);
  switch(p.id){
    case summons:{
      const fall=wide?0:between(t,.525,.992,.212);
      return compose([-.33+.622*fall,1.571+.27*fall,wide?4.24:3.167+.243*tight-.936*fall],
        [-.034+.171*fall,1.226-.071*fall,.161+.267*fall],wide?38:31);
    }
    case powder:{
      const down=wide?0:between(t,.36,.936,.215);
      return compose([.123-.465*down,1.587-.197*down,wide?4.184:3.314+.317*tight-1.198*down],
        [.031+.16*down,1.039-.021*down,.097+.216*down],wide?37:32);
    }
    case jewel:{
      const pair=wide?1:ease(t,.097,.324);
      return compose([-.646+.836*pair,1.856-.402*pair,wide?4.613:1.481+(1.855+.407*tight)*pair],
        [-.794+.711*pair,1.063+.173*pair,.437-.331*pair],wide?38:32);
    }
    case mantle:{
      const wideShot=wide?1:ease(t,.163,.389);
      if(!wide&&t>.683)return compose([1.363,1.596,1.564+.423*tight],[-.353,1.313,.191],34);
      return compose([-.28+.622*wideShot,1.466+.104*wideShot,wide?5.4:1.763+(2.039+1.073*tight)*wideShot],
        [-.544+.534*wideShot-.378*(1-wideShot)*(1-ease(t,.014,.235)),1.152+.095*wideShot,.256-.217*wideShot],wide?37:33);
    }
    case gifts:{
      const together=ease(t,.4,.588),turn=between(t,.285,.533,.093);
      return compose([-.018,1.388,wide?4.583-2.294*turn:3.038+.516*tight+.328*together-.523*turn],
        [-.054-.31*turn,1.193,.043-.128*together],wide?37-6*turn:31);
    }
    case books:{
      const listen=wide?0:ease(t,.407,.726);
      return compose([.461-1.345*listen,1.611-.146*listen,wide?5.625:4.287+1.173*tight-(1.774+.841*tight)*listen],
        [.123-.856*listen,1.23+.15*listen,.021+.097*listen],wide?37:31);
    }
  }
}

type Place={position:XYZ;rotation:XYZ};
export type Piece='requests'|'returned-one'|'returned-two'|'packet'|'peacock'|'clothes'|'zhuangzi'|'sheyue'|'qiuwen'|'yinger';
const at=(position:XYZ,yaw=0,pitch=0,roll=0):Place=>({position,rotation:[pitch,yaw,roll]});
export const relative=(o:Place,x:number,y:number,z:number)=>new Vector3(x,y,z)
  .applyEuler(new Euler(...o.rotation,'YXZ')).add(new Vector3(...o.position));
function carried(code:string,id:string,t:number,h:number,z:number,tilt=0):Place{
  const m=mark(code,id,t);
  return at([m.x+Math.sin(m.yaw)*z,h+.009*m.stride*Math.sin(44*t),m.z+Math.cos(m.yaw)*z],m.yaw,tilt);
}
export const deskTop=.839,quiltTop=.669,bookStand=.913;
export const release=.71,land=.759,toss=.478,catchOnQuilt=.54;
export const casket=at([-.824,1.006,.416],.306);

export function visitPlace(name:Piece,t:number):Place{
  switch(name){
    case 'requests':return carried(summons,'caiming',t,1.039-.067*ease(t,.325,.48),.323,.47-.218*ease(t,.34,.525));
    // 014 p9: the latter four requests. The two rejected sheets part
    // slightly on release. The earlier tally for the cord is not here.
    case 'returned-one':
    case 'returned-two':{
      const s=name==='returned-one'?1:-1;
      const pull=between(t,.583,.71,.06),push=ease(t,.657,release);
      const u=clamp((t-release)/(land-release)),slide=ease(t,land,land+.033);
      const spread=.016+.083*u+.012*slide;
      const x=.383+.069*pull-.073*push-.299*u-.034*slide;
      const y=mix(1.124+.043*pull-.061*push,deskTop+.002,u)+.211*u*(1-u);
      const z=.312-.031*pull+.079*push+.179*u+.026*slide;
      return at([x+spread*s,y+(s+1)*.002*(1-u),z+s*.013],-.466+.263*u+s*(.118+.321*u),
        (.386-.292*push)*(1-u),-.179*Math.sin(Math.PI*u));
    }
    case 'packet':{
      const offer=ease(t,.219,.46),u=clamp((t-toss)/(catchOnQuilt-toss));
      const lift=ease(t,.731,.922),bounce=between(t,.54,.592,.026);
      const x=-.226+.124*offer+.367*u+.046*lift;
      const y=.941+.086*offer+(quiltTop+.026-1.027)*u+.432*u*(1-u)+.009*bounce+.356*lift;
      return at([x,y,.216+.022*offer+.167*u-.234*lift],.373-1.211*u+.557*lift,
        .138*(1-u)+.53*lift,.687*Math.sin(Math.PI*u));
    }
    // 089 p3 stops at Dairu's interpretation, before the later change
    // of clothes. The coat never leaves Mingyan's arms in this excerpt.
    case 'peacock':return carried(mantle,'mingyan',t,1.019-.063*ease(t,.631,.898),.328,-.052);
    case 'clothes':return carried(gifts,'fenger',t,1.016+.045*between(t,.531,.896,.161),.313+.061*ease(t,.728,.933));
    case 'zhuangzi':{
      const put=ease(t,.013,.191);
      return at([-.341-.098*put,1.106+(bookStand+.016-1.106)*put,.372+.151*put],-.366+.221*put,.267*(1-put));
    }
    default:return carried(books,name,t,name==='sheyue'?1.045:1.007,.304,.027);
  }
}

type Side='left'|'right';

// Solve the two wrists from the same object transform as the rendered
// mesh. During a throw the hand follows through instead of tracking it.
export function visitObjectAct(rig:Rig,p:Performance,id:string,t:number){
  if(!hasVisitObjects(p))return;
  function touch(side:Side,point:Vector3,amount=1,grasp=.27,finger=false){
    if(amount<=0)return;
    reach(rig,side,point,amount,finger);
    morph(rig[side+'Hand'],'grasp',mix(.28,grasp,amount));
  }
  function gesture(side:Side,local:XYZ,amount:number,curl=.23){
    touch(side,rig.body.localToWorld(new Vector3(...local)),amount,curl);
  }
  function hold(o:Place,w:number,y:number,z:number,amount=1){
    touch('left',relative(o,-w,y,z),amount,.44);
    touch('right',relative(o,w,y,z),amount,.44);
  }
  function attend(o:Place,amount=1){
    if(!rig.head?.parent||!rig.eyes||!rig.leftEye||!rig.rightEye||amount<=0)return;
    const point=new Vector3(...o.position);
    const a=rig.head.parent.worldToLocal(point.clone()).sub(rig.head.position);
    const pitch=Math.atan2(-a.y,Math.hypot(a.x,a.z));
    rig.head.rotation.x=mix(rig.head.rotation.x,MathUtils.clamp(.764*pitch,-.135,.486),amount);
    rig.head.rotation.y=mix(rig.head.rotation.y,MathUtils.clamp(.819*Math.atan2(a.x,a.z),-.621,.621),amount);
    const goal=rig.eyes.worldToLocal(point);
    for(const eye of [rig.leftEye,rig.rightEye]){
      const {x,y,z}=goal.clone().sub(eye.position);
      eye.rotation.x=mix(eye.rotation.x,MathUtils.clamp(Math.atan2(-y,z),-.126,.278),amount);
      eye.rotation.y=mix(eye.rotation.y,MathUtils.clamp(Math.atan2(x,Math.hypot(y,z)),-.207,.207),amount);
    }
  }
  function expression(name:string,weight:number){
    for(const face of [rig.face,rig.lashes,rig.brows])morph(face,name,weight);
  }
  switch(p.id){
    case summons:{
      if(id==='caiming'){
        const requests=visitPlace('requests',t);
        hold(requests,.11,-.064+.007*ease(t,.34,.525),-.033);
        attend(requests,1-ease(t,.323,.449));
      }else{
        const sheet=visitPlace('returned-one',Math.min(t,release));
        const after=ease(t,release,.759);
        const tip=relative(sheet,.036,-.045,-.055);
        tip.x-=.029*after;tip.y-=.113*after;tip.z+=.033*after;
        touch('right',tip,1-ease(t,.752,.895),.628-.505*after);
        const call=between(t,.307,.679,.089),next=ease(t,.45,.516);
        const indicate=relative(sheet,-.019-.041*next,.06+.012*Math.sin(37*t),.04-.048*next);
        touch('left',indicate,call,.326,true);
        attend(visitPlace('returned-one',t),between(t,.254,.862,.135));
      }
      break;
    }
    case powder:{
      const packet=visitPlace('packet',t);
      if(id==='fangguan'){
        const hand=visitPlace('packet',Math.min(t,toss)),release=ease(t,toss,.553);
        const push=relative(hand,-.029,-.059,.012);
        push.x+=.037*release;push.y-=.133*release;push.z+=.046*release;
        touch('left',push,1-ease(t,.539,.688),.64-.476*release);
        touch('right',relative(hand,.01,.054,-.027),1-ease(t,.164,.285),.422);
        attend(packet,1-ease(t,.535,.781));
      }else if(id==='jiahuan'){
        const bend=between(t,.552,.867,.129);
        // Incline at the waist, not the soles. Keep the shoulder over
        // the reaching hand while the packet rests on the quilt.
        rig.body.rotation.x=.279*bend;
        rig.body.position.z=-.225*bend;rig.body.position.y=-.016*bend;
        const take=ease(t,.546,.703);
        const palm=new Vector3(.106,.957,.195).lerp(relative(packet,.022,.072-.024*ease(t,.781,.887),.004),take);
        touch('right',palm,ease(t,.306,.458),.17+.55*ease(t,.648,.738));
        gesture('left',[.016,1.139,.173],ease(t,.783,.968),.29);
        attend(packet);
      }else{
        gesture('right',[.191,1.122,.381],between(t,.011,.397,.118));
        attend(packet,.639);
      }
      break;
    }
    case jewel:
      if(id==='xiuju'){
        const draw=ease(t,.093,.195);
        touch('left',relative(casket,.136+.055*draw,.094+.112*draw,.004-.313*draw),1-ease(t,.18,.313));
        attend(casket,1-ease(t,.065,.206));
        gesture('right',[.13,1.244,.453],between(t,.309,.671,.112));
      }else{
        gesture('left',[-.116,1.171,.396],between(t,.322,.673,.14));
        attend(casket,.506*(1-ease(t,.049,.277)));
      }
      break;
    case mantle:{
      const coat=visitPlace('peacock',t);
      if(id==='mingyan')hold(coat,.146,-.099,-.017);
      if(id==='baoyu'){
        attend(coat,ease(t,.053,.262));
        gesture('left',[-.088,1.181,.36],between(t,.519,.951,.144),.129);
        expression('sorrow',.462*ease(t,.238,.457));
      }
      if(id==='jiadairu')expression('smile',.288*ease(t,.672,.846));
      break;
    }
    case gifts:{
      const bundle=visitPlace('clothes',t);
      if(id==='fenger')hold(bundle,.134,-.127,-.023);
      if(id==='xingxiuyan'){
        gesture('left',[-.09,1.217,.359],between(t,.036,.343,.082));
        attend(bundle,.63*(1-between(t,.32,.825,.133)));
        touch('right',relative(bundle,.085,-.031,.122),ease(t,.771,.956),.336);
        expression('smile',.468*ease(t,.754,.937));
        expression('sorrow',.324*(1-ease(t,.033,.134)));
      }
      if(id==='pinger')gesture('left',[-.221,1.111,.364],between(t,.571,.892,.128));
      break;
    }
    case books:
      if(id==='baoyu'){
        const volume=visitPlace('zhuangzi',t);
        const draw=ease(t,.192,.293);
        hold(volume,.115,.049+.015*ease(t,.01,.191)+.112*draw,-.053-.151*draw,1-ease(t,.276,.364));
        attend(volume,1-ease(t,.157,.274));
        gesture('right',[.302,1.176,.284],between(t,.267,.576,.084));
        gesture('right',[.142,1.102,.184],ease(t,.46,.601),.415);
      }else if(id==='baochai'){
        expression('smile',.227*between(t,.21,.464,.094)+.414*between(t,.496,.813,.134));
        expression('surprise',.388*ease(t,.689,.863));
        rig.head.rotation.z-=.071*ease(t,.707,.938);
      }else if(id==='sheyue'||id==='qiuwen'||id==='yinger'){
        hold(visitPlace(id,t),.106,-.087,0);
      }
      break;
  }
}
