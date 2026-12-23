import {Euler,Quaternion,Vector3} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import type {Contact} from './movement';
import type {Rig} from './rig';
import {between,compose,ease,forward,mix,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

// Only the foreground conversations are staged. The list of residences in
// 023 p10 and the temple in 039 p10 stay offstage, as reports.
const beats={
  'original80.023.moving-in/choose':'choose',
  'original80.023.moving-in/agree':'agree',
  'original80.023.moving-in/moment':'news',
  'original80.039.revisit/story':'story',
  'original80.039.revisit/aside':'aside',
  'original80.039.revisit/coins':'coins',
  'original80.039.revisit/moment':'reply',
} as const;

export function errandScene(p:Performance){
  if(!Object.hasOwn(beats,p.id))return;
  const scene=beats[p.id as keyof typeof beats];
  const expected=scene==='coins'||scene==='reply'?'court':'estate';
  if(p.set===expected&&p.beat.actors.every(a=>p.visible.some(v=>v.id===a.id)))return scene;
}

const local=(mark:PoseMark,x:number,y:number,z:number):XYZ=>[
  mark.x+x*Math.cos(mark.yaw)+z*Math.sin(mark.yaw),y,
  mark.z+z*Math.cos(mark.yaw)-x*Math.sin(mark.yaw),
];

export const divan={x:0,z:-.704,yaw:-.256};
export const applause={agree:.248,reply:.214};

function messenger(t:number){
  const turn=ease(t,.607,.795),leave=ease(t,.754,1);
  return forward(.525+.856*leave,.047+.415*leave,-.697+1.782*turn,
    between(t,.744,1,.077),-.256+.34*turn,.236*between(t,.112,.684,.179)+.053*turn);
}

export function errandMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const scene=errandScene(p);
  if(!scene)return;
  const id=a.id;
  if(!p.visible.some(v=>v.id===id))return;
  switch(scene){
    case 'choose':{
      const trace=between(t,.23,.854,.177),follow=between(t,.343,.896,.176);
      if(id==='daiyu')return forward(.574,.057,-.823+.367*trace,0,
        -.36+.417*trace-.159*ease(t,.452,.706),-.078*trace+.14*between(t,.498,.882));
      return forward(-.567,.018,.883-.202*follow,0,.362-.293*follow,
        .11+.111*between(t,.56,.934));
    }
    case 'agree':{
      const delight=between(t,.03,.579,.157),self=between(t,.57,.862,.128);
      if(id==='baoyu')return forward(-.567,.018,.883-.297*delight-.136*self,0,
        .354-.293*delight-.235*self,.094-.144*delight+.114*self);
      return forward(.574,.057,-.823+.132*ease(t,.231,.473),0,
        -.341+.193*between(t,.192,.495),.164*between(t,.263,.467,.084)+.066*ease(t,.74,.921));
    }
    case 'news':{
      // Both break off their conversation to listen to the same offstage
      // voice. Their turns follow the elder's and do not start in unison.
      if(id==='jiamu'){
        const hear=ease(t,.021,.168);
        return forward(0,-.579,.214-.477*hear,0,.317-.656*hear,.063+.113*between(t,.325,.627));
      }
      const boy=id==='baoyu';
      const hear=ease(t,boy?.109:.151,boy?.303:.386);
      const glance=between(t,boy?.61:.688,boy?.904:.974,.097);
      return boy?forward(-.867-.097*hear,.131,.98-1.113*hear,0,.221-.474*hear+.591*glance,
        .104-.109*hear+.143*glance):forward(.894-.056*hear,.007,-.951+.488*hear,0,
        -.267+.078*hear-.356*glance,.14-.16*hear+.117*glance);
    }
    case 'story':{
      const braid=between(t,.304,.701,.16),startle=ease(t,.86,.968);
      if(id==='liulaolao')return forward(-.977,.054,.732-.423*braid,0,
        .287-.414*braid+.171*ease(t,.617,.763),.037-.117*braid+.128*between(t,.672,.888,.073));
      if(id==='jiamu')return forward(divan.x,divan.z,divan.yaw,0,
        -.399+.658*startle,.063+.11*between(t,.24,.515)-.147*startle);
      return forward(.873,.064,-.957,0,-.328+.215*startle,.079-.163*between(t,.437,.812));
    }
    case 'aside':{
      const step=ease(t,.012,.23),turn=ease(t,.114,.386),answer=ease(t,.423,.77);
      if(id==='baoyu')return forward(-.884+.488*step,.027+.142*step,.818+.155*step,
        between(t,0,.235,.076),.16+.173*step,.187+.135*between(t,.23,.554));
      return forward(.327,.139,.364-1.307*turn+.264*answer,0,-.216-.165*turn+.424*answer,
        .152*between(t,.148,.451)-.136*answer+.106*ease(t,.814,.963));
    }
    case 'coins':{
      if(id==='mingyan')return messenger(t);
      const send=ease(t,.495,.803);
      return forward(-.536,.076,.723+.249*send,0,.082+.205*send-.462*ease(t,.745,.964),
        .223-.148*send);
    }
    case 'reply':{
      const clap=between(t,.006,.461,.127),surprise=ease(t,.541,.797);
      if(id==='mingyan')return forward(.557,.124,-.827+.311*clap,0,-.307+.266*clap,
        -.064-.067*clap+.163*between(t,.66,.942));
      return forward(-.551,.039,.943-.222*surprise,0,.295-.235*surprise,
        .191-.206*surprise+.145*ease(t,.821,.984));
    }
  }
}

// 039 p10 says several hundred cash. A threaded loop, knot, swing and
// colours are staging choices. Both palms use the same rotated top cord.
export const cordHalf=.061;
export function cashAt(t:number){
  const pass=ease(t,.084,.368),take=ease(t,.524,.72);
  const m=messenger(t);
  const carry=local(m,-.133,1.013,.321);
  const x=mix(mix(-.246,.004,pass),carry[0],take);
  const y=mix(1.018,1.114,pass)-.101*take+.021*Math.sin(pass*Math.PI);
  const z=mix(mix(.337,.221,pass),carry[2],take);
  const change=ease(t,.335,.566);
  const yaw=(m.yaw+.697)*take;
  const tilt=-.35+.70*change-.151*Math.sin(pass*Math.PI)+.185*Math.sin(take*Math.PI)
    +.101*between(t,.74,1,.074)*Math.sin(32*t);
  const sway=.172*Math.sin(pass*Math.PI)-.134*Math.sin(take*Math.PI)-.241*Math.sin(Math.PI*ease(t,.754,1));
  const grip=(s:number):XYZ=>{
    const along=s*cordHalf*Math.cos(tilt);
    return [x+along*Math.cos(yaw),y+s*cordHalf*Math.sin(tilt),z-along*Math.sin(yaw)];
  };
  return {position:[x,y,z] as XYZ,yaw,tilt,sway,giving:1-ease(t,.468,.612),taking:ease(t,.166,.355),
    from:grip(-1),to:grip(1),owner:t<.468?'baoyu':'mingyan'};
}

// The two wrists are staggered vertically. After impact one hand follows
// through into the line of speech, instead of both resetting to rest.
function clap(mark:PoseMark,t:number,who:keyof typeof applause):Contact[]{
  const boy=who==='agree',at=applause[who];
  const hit=between(t,at-.041,at+.052,.041);
  const raise=between(t,at-.16,at+.194,.121);
  const width=mix(.205,boy?.0285:.0255,hit);
  const y=(boy?1.104:.958)+.092*raise,z=(boy?.363:.32)+.055*hit;
  const out=ease(t,boy?.65:.593,boy?.889:.843);
  const gesture=boy?local(mark,.052+.161*out,1.239-.107*out,.21+.181*out)
    :local(mark,-.114-.139*out,1.154-.123*out,.35);
  const hands:Contact[]=[];
  for(const s of [-1,1]){
    const keep=boy?s===1:s===-1;
    const weight=between(t,at-.207,keep?.987:at+.245,.132);
    if(weight<=0)continue;
    const point=local(mark,s*width,y+s*(boy?.033:.029),z-s*(boy?.0215:.019));
    const follow=keep?ease(t,at+.058,at+.281):0;
    if(follow)for(let i=0;i<3;i++)point[i]=mix(point[i],gesture[i],follow);
    hands.push({side:s===1?'right':'left',point,weight,curl:.018+.127*follow});
  }
  return hands;
}

const bentWrists=new WeakSet<Rig>();
/** The hand mesh origin is the elbow. Bend around the wrist itself: the
 * authored pivot is 65 mm above the grip and 4 mm in front of its axis.
 * Leave the forearm and the sleeve skeleton in the two-bone solve. */
export function poseClap(rig:Rig,p:Performance,id:string,t:number){
  if(bentWrists.delete(rig)){
    rig.leftHand.position.set(0,0,0);
    rig.rightHand.position.set(0,0,0);
  }
  const at=id==='baoyu'&&p.id==='original80.023.moving-in/agree'?applause.agree:
    id==='mingyan'&&p.id==='original80.039.revisit/moment'?applause.reply:undefined;
  if(at===undefined||!rig.body.parent||!errandScene(p))return;
  const turn=between(t,at-.164,at+.173,.102);
  if(!turn)return;
  const actor=rig.body.parent.getWorldQuaternion(new Quaternion());
  for(const s of [-1,1]){
    const side=s===1?'right':'left';
    const hand=rig[side+'Hand'],fore=rig[side+'Forearm'];
    const pivot=new Vector3(0,fore.userData.handAnchorY+.065,.004);
    const wrist=pivot.clone().applyQuaternion(hand.quaternion);
    const open=new Quaternion().setFromEuler(new Euler(-Math.PI/2-.88+.077*s,
      s*(Math.PI/2+.135),-.275*s,'XZY'));
    const localRotation=fore.getWorldQuaternion(new Quaternion()).invert().multiply(actor).multiply(open);
    hand.quaternion.slerp(localRotation,turn);
    hand.position.copy(wrist).sub(pivot.applyQuaternion(hand.quaternion));
  }
  bentWrists.add(rig);
}

export function errandContacts(p:Performance,id:string,t:number):Contact[]{
  const scene=errandScene(p);
  if(!scene)return [];
  const a=p.visible.find(v=>v.id===id);
  if(!a)return [];
  const mark=errandMark(p,a,t);
  if(!mark)return [];
  const contacts:Contact[]=[];
  const hand=(side:Contact['side'],point:XYZ,weight:number,curl=.19)=>{
    if(weight>0)contacts.push({side,point,weight,curl});
  };
  const at=(x:number,y:number,z:number)=>local(mark,x,y,z);
  switch(scene){
    case 'choose':{
      if(id==='daiyu'){
        // A rising stroke for the bamboo, then a lower sweep for the rail.
        const draw=ease(t,.391,.721);
        hand('left',at(-.174+.18*draw,1.279-.252*draw+.066*Math.sin(draw*6.28),.371),
          between(t,.135,.923,.157),.14);
      }
      break;
    }
    case 'agree':{
      if(id==='baoyu')return clap(mark,t,'agree');
      hand('left',at(-.086,1.092,.275),between(t,.27,.72,.172),.275);
      break;
    }
    case 'news':
      if(id==='jiamu')hand('left',at(-.117,1.045,.337),between(t,.095,.568,.16));
      if(id==='baoyu')hand('right',at(.084,1.082,.259),between(t,.05,.367,.12),.29);
      break;
    case 'story':{
      if(id==='liulaolao'){
        const hair=between(t,.205,.682,.164),skirt=ease(t,.526,.815);
        hand('right',at(.209-.084*hair,.638+.402*hair-.077*skirt,.312-.15*hair),
          between(t,.028,.946,.135),.138);
        hand('left',at(-.15-.097*skirt,.696-.086*skirt,.292),between(t,.394,.948,.143),.107);
      }else if(id==='baoyu')hand('left',at(-.119,.765,.321),between(t,.269,.889,.176),.323);
      else hand('right',at(.093,.712,.249),between(t,.702,1,.113),.268);
      break;
    }
    case 'aside':{
      // A short pull at the sleeve as he draws her aside, then let go
      // before she starts explaining the direction of the shrine.
      const draw=between(t,.218,.464,.104);
      if(id==='baoyu'){
        // Raise clear of her forearm before moving the wrist in or out.
        const pull=between(t,.106,.552,.123),ready=at(.048,1.21,.261);
        const y=1.051+.027*draw+.016*ease(t,.24,.38);
        hand('right',[mix(ready[0],.044-.052*draw,pull),mix(ready[1],y,pull),
          mix(ready[2],.27,pull)],between(t,.01,.674,.105),.181+.408*pull);
      }
      else{
        hand('left',[-.029-.052*draw,.974+.027*draw,.317],between(t,.06,.601,.157),.25);
        hand('right',at(.186,1.023+.093*ease(t,.57,.746),.332),between(t,.442,.97,.188),.168);
      }
      break;
    }
    case 'coins':{
      const money=cashAt(t);
      if(id==='baoyu'){
        hand('right',money.from,money.giving,.83);
        hand('right',at(.129,1.288,.433),between(t,.613,.993,.121),.134);
      }else hand('left',money.to,money.taking,.83);
      break;
    }
    case 'reply':
      if(id==='mingyan')return clap(mark,t,'reply');
      hand('right',at(.145,1.143,.381),between(t,.02,.682,.188),.243);
      break;
  }
  return contacts;
}

export function errandFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  const beat=errandScene(p);
  if(!beat)return;
  const story=beat==='story',trio=story||beat==='news';
  const leave=beat==='coins'?ease(t,.708,1):0;
  // viewAt expands the vertical FOV to 59 degrees. For taller phones
  // move back as well, keeping the same line of sight and both speakers.
  const frame=(eye:XYZ,aim:XYZ,fov:number,halfWidth:number)=>{
    const dist=eye[2]-aim[2];
    const scale=Math.max(1,halfWidth/(dist*Math.max(.35,aspect)*Math.tan(59*Math.PI/360)));
    return compose([mix(aim[0],eye[0],scale),eye[1],aim[2]+dist*scale],aim,fov);
  };
  if(lens==='wide')return frame([.441,story?1.414:1.69,4.31+.61*leave],
    [.378*leave,story?.673:.88,.019+.18*leave],33,trio?1.54:1.19+.58*leave);
  if(lens==='portrait'){
    const lead={choose:'daiyu',agree:'baoyu',news:'jiamu',story:'liulaolao',aside:'baoyu',
      coins:'mingyan',reply:'mingyan'}[beat];
    const a=p.visible.find(v=>v.id===lead)!;
    const m=errandMark(p,a,t)!;
    if(beat==='coins'){
      const cash=cashAt(t).position;
      const aim=mix(cash[0],m.x,.481);
      return frame([aim-.276+.81*leave,1.257,2.451+m.z],[aim,1.091,.149+m.z],30,.71);
    }
    if(beat==='aside')return frame([m.x+.694,1.424,m.z+1.827],
      [m.x+.09,1.278,m.z+.059],30,.457);
    const y=lead==='baoyu'?1.452:lead==='daiyu'?1.338:lead==='jiamu'?1.323:story?.969:1.273;
    const eye=local(m,0,y+.065,1.779);
    return frame(eye,[m.x,y-.117,m.z],27,.348);
  }
  switch(beat){
    case 'choose':return frame([-.52+.268*t,1.447,2.814-.168*t],[.074,1.224,.136],31,.967);
    case 'agree':return frame([.382-.415*t,1.386,2.758],[-.06,1.233,.138],31,.966);
    case 'news':return frame([.396-.714*t,1.469,3.446],[0,1.123,-.031],32,1.362);
    case 'story':return frame([-.372+.622*t,1.207,3.336],[-.048,.838,-.066],32,1.429);
    case 'aside':{
      const step=ease(t,.038,.326);
      return frame([.483-.806*t,1.394,3.105-.64*step],[-.191+.213*step,1.125,.162],31,1.095-.29*step);
    }
    case 'coins':{
      const detail=between(t,.098,.728,.215);
      const cash=cashAt(t).position;
      return frame([.288-.344*detail+.714*leave,1.328-.29*detail,2.878-1.572*detail+1.276*leave],
        [cash[0]*detail+.644*leave,1.134-.141*detail,.146+.071*detail+.16*leave],31-5*detail,
        .981-.62*detail+.692*leave);
    }
    case 'reply':return frame([-.385+.492*t,1.374,2.687],[.041-.062*t,1.194,.139],31,.962);
  }
}
