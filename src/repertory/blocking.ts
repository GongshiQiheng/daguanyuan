import {familyMark,familyFrame} from './household';
import {householdEventFrame,householdEventMark} from './householdEvents';
import type {RepertoryActor} from './data';
import {manuscriptFrame,manuscriptMark} from './manuscript';
import {requiemFrame,requiemMark} from './requiem';
import {visitObjectMark,visitObjectFrame} from './visitObjects';
import {visitMark,visitFrame} from './courtVisits';
import {witnessFrame,witnessMark} from './witness';
import {errandFrame,errandMark} from './errandActions';
import {identityFrame,identityMark} from './identityActions';
import {rainMark,rainAngle} from './rainActions';
import {winterMark,winterAngle} from './winterActions';
import {chamberMark,chamberAngle} from './chamberActions';
import {poetryMark,poetryFrame} from './poetryActions';
import {rideMark} from './riding';
import type {Performance} from './director';
import {between, compose, ease, forward, sceneCode, type Lens, type PoseMark, type Frame} from './staging';

const pillow:Record<string,string>={
  '034.entrusted':'baoyu','041.granny-sleep':'liulaolao',
  '057.explanation':'baoyu','069.revisit':'youerjie','082.revisit':'daiyu','098.revisit':'daiyu',
  '113.entrust':'wangxifeng','110.revisit':'jiamu','062.revisit':'xiangyun',
};
const bedSeats:Record<string,string>={
  '010.revisit':'qinkeqing','035.revisit':'baoyu','012.revisit':'jiarui','013.revisit':'wangxifeng',
  '051.revisit':'qingwen','052.revisit':'qingwen','077.revisit':'qingwen',
  '097.revisit':'daiyu','109.revisit':'baoyu','113.revisit':'wangxifeng',
  '097.veil':'baochai','103.soup':'xiangling',
};
export const lyingDown=(p:Performance,id:string)=>pillow[sceneCode(p.scene)]===id;
export const bedSeat=(p:Performance,id:string)=>bedSeats[sceneCode(p.scene)]===id;
export const inSedan=(p:Performance)=>p.set==='sedan'&&p.scene.chapter===3;
export const tracing=(p:Performance)=>p.set==='roses';
export const writingAtDesk=(p:Performance)=>!tracing(p)&&!['050.snow-poem','050.brazier'].includes(sceneCode(p.scene))&&p.visible.some(a=>a.cue==='write');
export const sleeping=(p:Performance,id:string)=>lyingDown(p,id)&&[41,62,82,98].includes(p.scene.chapter);
export function bow(t:number){
  return between(t,.063,.879,.105)*Math.pow(Math.sin(Math.PI*4*easeBows(t)),2);
}
const easeBows=(t:number)=>Math.min(1,Math.max(0,(t-.08)/.798));

export function blocking(p:Performance,a:RepertoryActor,t:number): PoseMark|undefined {
  const event=householdEventMark(p,a,t);
  if(event)return event;
  const b=p.beat.id, key=sceneCode(p.scene),id=a.id;
  const specific=familyMark(p,a,t)??requiemMark(p,a,t)??visitMark(p,a,t)??visitObjectMark(p,a,t)??witnessMark(p,a,t)??errandMark(p,a,t)??rainMark(p,a,t)??winterMark(p,a,t)??poetryMark(p,a,t)??chamberMark(p,a,t)??identityMark(p,a,t);
  if(specific)return specific;
  if(key==='048.rhyme'){
    if(b==='pace')return forward(-1.027+1.979*ease(t,.014,.924),1.237,1.227+.432*ease(t,.662,.951),between(t,.019,.923),.112,.159);
    if(id==='tanchun')return forward(-.446,-.612,.625,0,.13,.081);
    return forward(.543,1.04,-2.448+.512*ease(t,.369,.799),0,-.229,b==='mishear'?.111:0);
  }
  if (inSedan(p))return forward(.046,.039,-.181,0,-.406+.758*ease(t,.223,.773),.045);
  if (key==='003.arrival')return forward(-.741+.683*ease(t,.058,.86),-.827+1.123*ease(t,.013,.782),
    .578+.367*ease(t,.651,.922),between(t,.018,.823,.217),.273*ease(t,.466,.916),.023);
  if(key==='003.revisit'){
    const close=['tears','smile'].includes(b);
    const hear=ease(t,.284,.663);
    if(id==='jiamu')return forward(-.18,-.74,-.35+.825*hear,0,.153*hear,.126);
    if(id==='daiyu')return forward(close?-.466:-.826,.126,
      b==='laughter'?2.522-1.64*hear:1.168,0,.27*hear,b==='enter'?.193*between(t,.588,.967):-.106);
    return forward(close?.39:.934+1.396*(1-ease(t,0,.542)),.126-.581*(b==='enter'?1-ease(t,.01,.512):0),
      b==='enter'?-1.52+.68*ease(t,.373,.764):-.917,b==='enter'?between(t,0,.595):0,.093,.095);
  }
  if(key==='003.first-meeting'){
    const early=b==='crown'||b==='return';
    const enter=early?1-ease(t,.02,.417):0;
    const release=b==='throw-jade'?ease(t,.346,.71):b==='soothe'?1:0;
    if(id==='jiamu')return forward(-.024-.184*release,-.811+.977*release,
      -.19-.49*release,b==='throw-jade'?between(t,.343,.753):0,-.156,.102+.068*release);
    if(id==='daiyu')return forward(.69+.179*release,.144-.157*release,-1.02-.438*release,
      0,b==='throw-jade'?-.521*ease(t,.321,.745):-.17,.049+.124*release);
    return forward(-.557-1.536*enter-.166*release,.171-.329*enter,
      early?1.597+.544*between(t,.508,.896):.878-.447*(b==='throw-jade'?between(t,.12,.61):0),
      early?between(t,.012,.431):0,.042,early?.31*between(t,.434,.791):b==='familiar'?.253*between(t,.043,.362):.083*release);
  }
  if (key==='007.revisit'){
    if(id==='baoyu')return forward(-.16,-.791,.28,0,.056,.119);
    return id==='daiyu'?forward(-.499,.078,.867):forward(.519,.078,-.918);
  }
  if (key==='007.forgotten'){
    if(id==='xiangling'){
      const walk=b==='compare'?1-ease(t,.012,.532):0;
      return forward(.079,-.014-1.113*walk,-.626*(1-walk),b==='compare'?between(t,.022,.543):0,
        b==='forget'?.25*Math.sin(6*Math.PI*t):-.175,b==='forget'?.132:.033);
    }
    return a.slot==='left'?forward(-.821,.06,.869,0,.112,.06):forward(.969,-.111,-.981);
  }
  if(key==='015.revisit'){
    return id==='shuirong'?forward(-.736,.063,.624):id==='baoyu'?forward(.12,.08,-.852+1.892*ease(t,.578,.903),0,.01,.124)
      :forward(1.07,.055,-1.18);
  }
  if(key==='104.revisit')return forward(-.793-.986*ease(t,.673,.985),.288+.23*ease(t,.68,1),
    1.735-3.205*ease(t,.537,.863),between(t,.619,1),.113,.292);
  if(key==='006.gift'){
    if(id==='pinger')return forward(-.017,.053,.761);
    if(id==='liulaolao')return forward(.915,.117,-.842);
    if(id==='zhouruijia')return forward(-.479,-.862,.426);
    return forward(-1.148,.117,.978);
  }
  if(key==='019.revisit')return id==='daiyu'?forward(.681,.347,-.947+.729*ease(t,.596,.799),0,-.326*ease(t,.653,.833))
    :forward(-.596,.369,.938,0,.092,.029);
  if(key==='028.exchange')return id==='baoyu'?forward(-.533,.026,.801,0,.063,.162):forward(.557,.081,-.749,0,-.041,.122);
  if(key==='040.painting'){
    if(id==='jiamu')return forward(-1.318,-.282,1.138,0,.052);
    if(id==='xichun')return forward(.807,.126,-1.083,0,.034,.13*ease(t,.684,.891));
    const meet=ease(t,.36,.783);
    return forward(-.617+.667*meet,.167+.118*Math.sin(meet*Math.PI),-.894+1.943*ease(t,.189,.418),between(t,.278,.786),.183);
  }
  if(p.set==='roses'){
    const turn=b==='rain'?ease(t,.469,.839):0;
    if(id==='lingguan')return forward(-.397,.112,.103+.514*turn,0,.014+.832*turn,.287-.716*turn);
    return forward(.398,-.609,-.816,0,-.112,b==='palm'?.346:.269);
  }
  if(key==='032.confidant'&&b==='overhear')return forward(-.115,.428,1.516-.438*ease(t,.616,.837),0,.276,.106);
  if(key==='036.revisit'){
    if(id==='jiaqiang'&&b==='release')return forward(-.631,.138,.413,0,.065-.393*ease(t,.338,.475),.257-.476*between(t,.291,.658,.125));
    if(id==='jiaqiang')return forward(-1.568+.937*ease(t,.05,.644),.138,1.17-.757*ease(t,.216,.679),between(t,.01,.651));
    return id==='lingguan'?forward(.513,.121,-.983,0,-.106,.023+.236*ease(t,.414,.816)):forward(1.102,-1.115,-.854);
  }
  if(key==='047.revisit'){
    if(id==='liuxianglian')return forward(-.36,.32,1.278+2.99*ease(t,.368,.681)-1.214*ease(t,.764,.97),0,.186,-.164*between(t,.42,.789));
    const m=rideMark(t);
    return forward(m.x,m.z,m.yaw,0,.027,-.063);
  }
  if(key==='113.revisit'&&id==='qiaojie'){
    const go=ease(t,.393,.914);
    return forward(-.629+.976*go,.462+.277*Math.sin(go*Math.PI),1.783+.584*go,between(t,.397,.909),.048,-.117);
  }
  if(key==='097.veil'&&b==='unveil'&&id==='baoyu')return forward(-.691,.226,1.214,0,.027,.118);
  if(pillow[key]){
    if(id===pillow[key])return forward(.715,p.set==='peonies'?.083:-.547,.672);
    if(key==='110.revisit'){
      if(id==='baoyu')return forward(-1.472,.25,.69);
      if(id==='liwan')return forward(1.617,-.034,-.829);
      if(id==='jialan')return forward(.053+.907*(1-ease(t,0,.391)),.469,-1.731,between(t,.011,.432));
      if(id==='wangxifeng')return forward(2.044-1.213*ease(t,.51,.94),.77,-1.81,between(t,.491,.983));
    }
    if(key==='098.revisit')return id==='zijuan'?forward(-1.429,.334,1.62,0,.013,.271):
      id==='tanchun'?forward(1.672,.277,-1.316):forward(.856,.626,-1.512,0,-.12,.214);
    return forward(-1.382+.127*ease(t,.104,.532),.381,1.84,0,.235,.264);
  }
  if(key==='113.revisit'&&id==='wangxifeng')return forward(-.122,.036,-.22,0,-.651,.21);
  if(key==='052.revisit'){
    if(id==='sheyue')return forward(-.867,.328,1.136,0,.022,.193);
    if(id==='baoyu'){
      const bend=b==='inspect'?between(t,.089,.887,.217):0;
      return forward(.928-.194*bend,.251+.04*bend,-.827,0,-.276,.221);
    }
  }
  if(key==='097.revisit')return manuscriptMark(p,id,t);
  if(bedSeats[key]){
    if(id===bedSeats[key])return forward(key==='051.revisit'?.426:-.103,key==='051.revisit'?-.316:-.046,.014,0,.047,
      key==='052.revisit'?.297:.076);
    if(key==='051.revisit')return forward(2.472,-1.303,-.79);
    if(key==='010.revisit')return id==='zhangyoushi'?forward(-.843,.241,1.188,0,.012,.236):forward(1.051,.153,-1.086);
    const right=a.slot==='right'||id==='liulaolao';
    const step=a.cue==='walk'?1-ease(t,.018,.773):0;
    return forward((right?1:-1)*((right?1.013:.943)+step*1.144),.291+.083*step,
      (right?-1:1)*(1.184+.296*step),a.cue==='walk'?between(t,.023,.771):0,.022,.193);
  }
  if(p.set==='wedding'&&b==='escort'){
    if(id==='baoyu')return forward(-.876,.239,1.02);
    return forward(.916+.365*(1-ease(t,.05,.71)),.24,-1.169,between(t,.02,.734));
  }
  if(key==='112.revisit')return forward(-1.213+.45*ease(t,.06,.819),.24-.991*ease(t,.042,.82),
    1.676+.859*ease(t,0,.61),between(t,.016,.865),.114);
  if(key==='116.revisit')return id==='yuanyang'?forward(.64,-1.568,-.49,0,.143)
    :forward(-.865+.395*ease(t),.835-1.787*ease(t,.056,.896),2.297,between(t,.028,.891));
  if(p.set==='shore')return forward(-.885+.584*ease(t,.037,.372),.225-1.126*ease(t,0,.466),2.636-2.81*between(t,.318,.69,.167),
    between(t,.012,.481,.151),.33*between(t,.407,.701,.112),-.091);
  if(p.set==='boat'&&b!=='letter'){
    if(id==='baoyu')return forward(.78,-.107,-1.19,0,-.21,.068);
    const run=b==='bows'?1-ease(t,.819,.993):0;
    return forward(-.816-.815*run,.16,1.087,b==='bows'?between(t,.801,.996,.065):0,.141);
  }
  if(p.set==='school'){
    if(p.visible.length===2)return forward(a.slot==='left'?-.434:.43,.171,a.slot==='left'?.581:-.58,0,.16,.217);
    if(id==='mingyan')return forward(-1.684+.498*ease(t,.04,.502),.17,1.391,between(t,0,.53));
    return id==='jinrong'?forward(-.405,.064,-1.31):id==='qinzhong'?forward(1.224,.146,-1.18):forward(.398,.046,-.93);
  }
  return undefined;
}

export function angleFor(p:Performance,t:number,lens:Lens,aspect:number): Frame|undefined {
  const event=householdEventFrame(p,t,lens,aspect);
  if(event)return event;
  const b=p.beat.id,key=sceneCode(p.scene),wide=lens==='wide';
  const specific=familyFrame(p,t,lens,aspect)??requiemFrame(p,t,lens)??visitFrame(p,t,lens,aspect)??visitObjectFrame(p,t,lens,aspect)??witnessFrame(p,t,lens)??errandFrame(p,t,lens,aspect)??rainAngle(p,t,lens,aspect)??winterAngle(p,t,lens,aspect)??poetryFrame(p,t,lens,aspect)??chamberAngle(p,t,lens,aspect)??identityFrame(p,t,lens,aspect);
  if(specific)return specific;
  if(key==='048.rhyme'&&!wide){
    if(b==='pace')return compose([-.32+.723*t,1.574,4.068],[-.51+.882*t,1.218,.916],32);
    if(b==='window')return compose([1.137,1.557,-2.727],[-.089,1.291,.041],33);
    return compose([-.789,1.55,-1.469],[.511,1.349,1.055],28);
  }
  if(inSedan(p))return compose([.093,1.029,wide?4.151:1.936],[.044,1.04,.014],wide?38:23.6);
  if(key==='051.revisit'){
    // The hand emerging below the canopy is the only visible part.
    const follow=ease(t,.091,.507);
    if(lens==='portrait')return compose([.124,.926,.529],[.535,.666,.156],27);
    if(wide)return compose([-.314,1.119,2.53],[.247,1.158,-.013],37);
    return compose([-.013+.029*follow,1.037-.064*follow,1.475-.846*follow],
      [.404+.115*follow,1.023-.353*follow,-.039+.177*follow],35-5*follow);
  }
  if(pillow[key]){
    const peony=p.set==='peonies';
    if(lens==='portrait')return compose([-.286,1.434,1.19],[-.67,.939,peony?.059:-.521],26);
    if(key==='110.revisit'&&p.visible.length>3){
      // Leave a gap between the women as Xifeng crosses the foot of the bed.
      if(wide)return compose([.357,1.766,5.197],[.309,1.107,.097],36);
      return compose([.643-.439*t,1.793,4.817],[.293-.196*ease(t,.537,.992),1.079,.117],35);
    }
    if(key==='098.revisit'&&p.visible.length>3&&!wide)
      return compose([.001,1.74,4.707],[.086,1.079,-.061],34);
    if(peony)return compose([.648-.822*t,2.416,wide?4.163:2.62],[0,.741,.02],wide?37:34);
    if(wide)return compose([.386,1.763,5.064],[-.115,1.024,.039],35);
    const group=p.visible.length>2;
    return compose([group?.334:.603,1.65,group?4.65:3.465],[-.398,1.061,-.314],group?33:29);
  }
  if(lens==='portrait')return undefined;
  if(p.set==='roses'){
    if(wide)return compose([-1.703,1.62,4.072],[-.041,.78,.034],34);
    if(b==='trace'){
      const detail=p.visible.some(a=>a.id==='lingguan')?between(t,.13,.998,.149):0;
      return compose([.33-.487*detail,1.598-.419*detail,3.224-1.914*detail],[-.063-.091*detail,.745-.684*detail,.219+.644*detail],35-6*detail);
    }
    if(b==='palm')return compose([-.736,1.815,-.661],[.202,1.154,-.464],34);
    return compose([-.495,.949,3.156-.487*ease(t)],[-.037+.143*ease(t),.824+.261*ease(t),.03],35);
  }
  if(p.set==='shore'&&!wide){
    const empty=ease(t,.6,.98);
    return compose([1.43+1.574*empty,1.524,2.969],[-.272+2.71*empty,.913,-.662-3.941*empty],39);
  }
  if(p.set==='boat'){
    if(b==='bows'&&!wide)return compose([2.84-3.125*ease(t,.66,1),1.18,2.871+1.411*ease(t,.53,.98)],[.089,.681+.344*ease(t,.743,.997),.041],36);
    if(b==='recognize'&&!wide)return compose([-.439,1.557,3.43-.66*ease(t)],[.119,1.216,.011],31);
  }
  if(wide)return undefined;
  if(p.set==='vision')return compose([.247,1.277,3.343],[.08,1.323,-.654],37);
  if(p.set==='cell')return compose([.03,1.241,3.836-1.253*ease(t)],[-.186,1.179,-1.283],33);
  if(key==='104.revisit')return compose([.673,1.612,4.652],[-.15,1.07,-.057],37);
  if(key==='015.revisit')return compose([.457,1.443,3.754],[-.067,1.09,.041],34);
  if(key==='003.arrival')return compose([1.218,1.107,3.492-.52*t],[-.198,.831,-.106],34);
  if(key==='003.revisit')return b==='laughter'?compose([-.17,1.279,2.418],[-.511,1.098,.016],30)
    :compose([.492,1.465,b==='enter'?4.556:3.342],[-.047+.187*ease(t),1.078,.11],33);
  if(key==='003.first-meeting'){
    const early=b==='crown'||b==='return';
    const focus=b==='throw-jade'?between(t,.295,.793,.168):0;
    return compose([.381-.649*t,1.323+.64*focus,early?3.891:3.337],[-.139-.269*(early?1-ease(t,0,.54):0),1.074-.577*focus,.068+.54*focus],34);
  }
  if(key==='003.quarters'||key==='007.forgotten')return compose([.322,1.384,3.582],[0,1.07,-.034],34);
  if(key==='036.revisit'){
    if(b==='rise')return compose([.024,1.487,3.739-.721*ease(t,.45,.843)],[-.213+.334*ease(t,.043,.677),1.156,.045],33);
    const fly=between(t,.406,.727,.136),detail=between(t,.178,.97,.153);
    return compose([.286+.38*fly,1.357+.232*fly,2.986-1.014*detail+.659*fly],
      [-.431+.705*fly,1.222-.229*detail+.386*fly,.271+.281*fly],32);
  }
  if(key==='047.revisit')return compose([.306-.729*t,1.485,4.196],[.678-1.247*ease(t,.492,.721),1.152,-.08],35);
  if(bedSeats[key]||p.set==='wedding'){
    if(key==='097.revisit')return manuscriptFrame(b,t,wide);
    const look=key==='052.revisit'&&b==='stitch';
    const closer=look?between(t,.129,.904,.216):0;
    const narrow=aspect<1?1:0;
    return compose([.384+.129*closer,1.455+.136*closer,3.869+.224*narrow-1.81*closer],
      [-.118+.178*closer,1.008-.168*closer,.044+.208*closer],33);
  }
  return undefined;
}
