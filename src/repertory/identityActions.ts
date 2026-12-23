import type {RepertoryActor} from './data';
import type {Performance} from './director';
import type {Contact} from './movement';
import {between,compose,ease,forward,mix,type Frame,type Lens,type PoseMark,type XYZ} from './staging';

// Use complete scene keys. A saved walk, even at the same location, must
// never acquire a gift, costume change or hand gesture from these scenes.
const moments = {
  'original80.008.revisit':'lock',
  'original80.066.swords':'gift',
  'original80.066.return-gift':'return',
  'cheng120.095.revisit':'glass',
  'cheng120.103.revisit':'stone',
} as const;
export function identityMoment(p:Performance){
  const key=p.scene.id;
  return p.beat.id==='moment' && Object.hasOwn(moments,key) ? moments[key as keyof typeof moments] : undefined;
}

const blend=(a:XYZ,b:XYZ,s:number):XYZ=>[mix(a[0],b[0],s),mix(a[1],b[1],s),mix(a[2],b[2],s)];
const offset=([x,y,z]:XYZ,dx:number,dy:number,dz:number):XYZ=>[x+dx,y+dy,z+dz];
const hand=(side:Contact['side'],point:XYZ,weight=1,curl=.48):Contact=>({side,point,weight,curl});

export function hidesJade(p:Performance,id:string,t:number){
  return identityMoment(p)==='lock' && (id==='baoyu'||id==='baochai') && t>=0;
}

// Baochai keeps the jade in her right hand. Baoyu's left palm comes up
// under the other ornament, which remains attached to her collar.
export function jewels(t:number){
  const lift=ease(t,.396,.647),turn=ease(t,.058,.306);
  const jade:XYZ=[-.047+.066*lift,1.258+.035*turn-.066*lift,.221+.038*lift];
  const lock=blend([-.274,1.176,.068],[-.14,1.278,.227],lift);
  return {jade,lock,lift,turn};
}

export function pairedSwords(returned:boolean,t:number){
  const hung=!returned&&t>=.678;
  const draw=returned?0:.197*between(t,.282,.644,.137);
  const step=ease(t,.028,.353),pass=ease(t,.354,.57),receive=ease(t,.608,.857);
  // All measurements are relative to the mouth of the sheath. During
  // the second encounter the blades are never drawn, even partially.
  const mouth:XYZ=returned
    ?[-.44+.426*step+.125*pass+.139*receive,1.105+.076*pass-.062*receive,.237-.07*receive]
    :hung?[.434,1.419,-.056]
    :[-.051+.148*ease(t,.02,.234)-.095*ease(t,.238,.437),1.144+.072*ease(t,.078,.311),.235];
  return {mouth,hung,draw,step,receive};
}

// Jia Mu puts down the rubbing hand to receive the glasses. The compact
// cast omits Yuanyang, so the spectacles come up from her own side.
export function inspection(p:Performance,t:number){
  const aided=p.visible.some(a=>a.id==='yuanyang');
  const carry=ease(t,.096,.327),show=ease(t,.323,.577),fit=ease(t,.69,.848);
  const packet=blend(blend([-.716,1.146,.161],[-.143,1.113,.289],carry),[.026,1.171,.401],show);
  const start:XYZ=aided?[.657,1.008,.174]:[.372,.945,.32];
  const glasses=blend(blend(start,[.422,1.207,.362],ease(t,.491,.652)),[.14,1.365,.285],fit);
  return {packet,glasses,fit,show,aided};
}

export function identityMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined {
  const id=a.id;
  switch(identityMoment(p)){
    case 'lock': {
      const glance=between(t,.182,.454,.093);
      if(id==='baochai')return forward(-.35,-.04,.63,0,.173+.28*glance,.321-.165*glance);
      if(id==='baoyu')return forward(.346,.014,-.793,0,-.226-.294*glance,.347-.239*glance);
      if(id==='yinger')return forward(.026,-.766,-.085,0,-.222,.163);
      break;
    }
    case 'gift': {
      const {hung}=pairedSwords(false,t);
      if(id==='jialian')return forward(hung?-3.3:-.446,-.038,.813,0,.18,.244);
      if(id==='yousanjie')return hung?forward(.024,.013,.497,0,.371+.129*ease(t,.68,.914),.093)
        :forward(.249,-.032,-.544,0,-.23+.214*ease(t,.227,.436),.316);
      break;
    }
    case 'return': {
      const {step}=pairedSwords(true,t);
      if(id==='yousanjie')return forward(-.761+.426*step,-.023,.649,.63*between(t,0,.363),.329,.224);
      if(id==='liuxianglian')return forward(.403,-.083,-.789,0,-.154,.165+.168*ease(t,.28,.639));
      if(id==='jialian')return forward(-.049,-.913,-.068,0,mix(-.42,.37,ease(t,.094,.675)),.188);
      break;
    }
    case 'glass':
      if(id==='jiamu')return forward(.157,.129,-.097,0,-.431*(1-ease(t,.148,.51))-.093,.189);
      if(id==='jialian')return forward(-1.062,-.145,.926,0,.184,.226);
      if(id==='wangxifeng')return forward(-.486,-.016,mix(-.269,.716,ease(t,.066,.323)),0,.203,.228);
      if(id==='yuanyang')return forward(.748,.018,-.668,0,-.289,.139);
      if(id==='wangfuren')return forward(-.216,-.899,.266,0,.119,.169);
      break;
    case 'stone': {
      const ask=ease(t,.537,.756);
      if(id==='jiayucun')return forward(-.588+.291*ask,-.049+.16*ask,mix(-.917,1.225,ease(t,.112,.376)),
        .407*between(t,.515,.767,.08),.148-.429*between(t,.434,.679),.313);
      if(id==='zhenshiyin')return forward(.419,-.05,-.698,0,-.286-.162*ease(t,.39,.67),.147-.319*ease(t,.369,.64));
    }
  }
}

export function identityContacts(p:Performance,id:string,t:number):Contact[]{
  switch(identityMoment(p)){
    case 'lock': {
      const {jade,lock,lift}=jewels(t);
      if(id==='baochai')return [hand('right',offset(jade,-.038-.013*lift,-.038,-.057)),hand('left',offset(lock,-.068,-.026,-.033),ease(t,.25,.396))];
      if(id==='baoyu')return [hand('left',offset(lock,.081,-.069,-.04),ease(t,.497,.719),.193)];
      break;
    }
    case 'gift': {
      const {mouth,draw,hung}=pairedSwords(false,t);
      if(hung)break;
      if(id==='jialian')return [hand('right',offset(mouth,-.291,-.063,.043),1-ease(t,.198,.31))];
      if(id==='yousanjie')return [
        hand('left',offset(mouth,-.097,-.071,.016),ease(t,0,.179)),
        hand('right',offset(mouth,.101+draw,-.07+.017*draw,.029-.139*draw),ease(t,.067,.228),.744)];
      break;
    }
    case 'return': {
      const {mouth}=pairedSwords(true,t);
      if(id==='yousanjie')return [hand('left',offset(mouth,-.32,-.071-.008*ease(t,.45,.594),-.024),1-ease(t,.567,.672)),
        hand('right',offset(mouth,-.151,-.063,.041),1-ease(t,.579,.701))];
      if(id==='liuxianglian')return [
        hand('left',offset(mouth,-.065,-.074,-.046),ease(t,.336,.545)),
        hand('right',offset(mouth,.121,-.059,.03),ease(t,.502,.747))];
      break;
    }
    case 'glass': {
      const {packet,glasses,aided,fit}=inspection(p,t);
      if(id==='jialian')return [hand('right',offset(packet,-.057,-.027,-.021),1-ease(t,.071,.148))];
      if(id==='wangxifeng')return [hand('left',offset(packet,-.035,-.044,-.014),between(t,.004,.366,.069)),
        hand('right',offset(packet,.042,-.029,-.021),1-ease(t,.327,.401))];
      if(id==='jiamu'){
        const rub=offset(packet,.043+.023*Math.cos(55*t),.036,-.016);
        return [hand('left',offset(packet,-.013,-.039,-.016),ease(t,.186,.317),.238),
          hand('right',blend(rub,offset(glasses,.062+.038*fit,-.021-.013*fit,-.007),ease(t,.557,.661)),between(t,.289,.953,.111),.31)];
      }
      if(id==='yuanyang'&&aided)return [hand('left',offset(glasses,-.045,-.019,-.018),1-ease(t,.671,.731))];
      break;
    }
    case 'stone':
      if(id==='jiayucun')return [hand('left',[-.959,1.136,.227],1-ease(t,.097,.217),.174),
        hand('right',[-.484,1.14,-.493],between(t,.378,.64,.119),.17)];
  }
  return [];
}

export function identityFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  const moment=identityMoment(p);
  if(!moment)return;
  if(lens==='wide')return compose([.17,1.538,3.896],[moment==='stone'?-.376:moment==='glass'?-.143:0,.946,0],34);
  if(lens==='portrait'){
    // Follow the principal witness instead of the prop. In particular,
    // Jia Lian is off-stage after the cut to Sanjie's room.
    switch(moment){
      case 'lock':return compose([.354,1.516,1.373],[-.219,1.393,.049],27);
      case 'gift':return t<.678?compose([-.371,1.514,1.437],[.198,1.39,.05],28)
        :compose([.512,1.466,1.273],[.142,1.416,.028],28);
      case 'return': {
        const x=-.761+.426*pairedSwords(true,t).step;
        return compose([x+.771,1.527,1.458],[x+.127,1.38,.033],28);
      }
      case 'glass':return compose([-.114,1.398,1.493],[.126,1.314,.2],29);
      case 'stone':return compose([-.312,1.384,1.071],[.351,1.17,.018],26);
    }
  }
  const close=(eye:XYZ,aim:XYZ,fov:number)=>compose(eye,aim,fov*(aspect<.77?1.056:1));
  switch(moment){
    case 'lock': {
      const {jade,lock}=jewels(t);
      const inlay=ease(t,.212,.445), shift=ease(t,.452,.815);
      const focus=blend(jade,lock,shift*.833);
      return close(blend([.099,1.506,1.896],offset(focus,.107,.14,.692),inlay),
        blend([0,1.342,.072],focus,inlay),mix(32,22,inlay));
    }
    case 'gift': {
      const {mouth,draw,hung}=pairedSwords(false,t);
      if(hung)return close([.158,1.453,mix(1.71,1.074,ease(t,.677,1))],[.225,1.428,0],31);
      const front=ease(t,.111,.371),focus=offset(mouth,.5*draw-.045,0,0);
      return close(blend([-.11,1.506,2.03],offset(focus,.05,.189,.731),front),
        blend([-.055,1.334,.066],focus,front),mix(33,24,front));
    }
    case 'return': {
      const {mouth}=pairedSwords(true,t);
      const front=ease(t,.247,.831),focus=offset(mouth,-.151,.006,0);
      return close(blend([-.037,1.566,2.527],offset(focus,0,.235,.894),front),
        blend([-.132,1.321,.024],focus,front),mix(32,26,front));
    }
    case 'glass': {
      const {packet}=inspection(p,t);
      const closer=ease(t,.235,.853),aim=blend(offset(packet,.048,.151,0),[.12,1.294,.324],closer);
      return close(offset(aim,.05,.275,mix(1.962,.946,closer)),aim,mix(32,27,closer));
    }
    case 'stone': {
      const pan=ease(t,.131,.477),pair=ease(t,.61,.848);
      return close(blend(blend([-.705,1.34,1.811],[-.164,1.396,.934],pan),[.086,1.533,2.143],pair),
        blend(blend([-.992,1.026,.212],[.39,1.208,-.015],pan),[.059,1.428,.066],pair),mix(32,28,pan-pair));
    }
  }
}
