import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {between} from './staging';

type Turn = readonly [actor:string,start:number,end:number];

// Normalised staging times, not quotations or audio alignments. Order follows
// the exchange in the beat, which may differ from the order of actors on stage.
// The same timeline also applies to a reverse angle and to a reduced cast.
const turns:Record<string,readonly Turn[]>={
  'original80.001.revisit/moment':[['zhenshiyin',.139,.571]],
  'original80.003.revisit/smile':[['jiamu',.05,.317],['wangxifeng',.385,.95]],
  'original80.003.first-meeting/familiar':[
    ['baoyu',.125,.303],['jiamu',.32,.459],['baoyu',.475,.837],
  ],
  'original80.003.first-meeting/ask-jade':[['baoyu',.092,.363],['daiyu',.452,.844]],
  'original80.003.quarters/assign':[['jiamu',.05,.364],['baoyu',.41,.721],['jiamu',.805,.942]],
  'original80.006.into-town/moment':[['liulaolao',.18,.662]],
  'original80.007.forgotten/confirm':[['zhouruijia',.17,.662],['jinchuan',.72,.882]],
  'original80.014.revisit/moment':[['caiming',.03,.36],['wangxifeng',.39,.695]],
  'original80.016.revisit/moment':[['xiashouzhong',.153,.541]],
  'original80.017.naming-path/moment':[['baoyu',.342,.53],['baoyu',.557,.83]],
  'original80.026.closed-door/call-1':[['daiyu',.152,.448],['qingwen',.481,.953]],
  'original80.026.closed-door/call-2':[['daiyu',.086,.749]],
  'original80.026.closed-door/reply-2':[['qingwen',.04,.75]],
  'original80.027.messenger/moment':[['xiaohong',.04,.57],['wangxifeng',.61,.965]],
  'original80.030.dismissal/wave-away':[['baoyu',.123,.374]],
  'original80.030.dismissal/whisper':[['baoyu',.084,.42],['jinchuan',.629,.881]],
  'original80.032.well-news/tidings':[['xiren',.329,.486],['baochai',.515,.586]],
  'original80.032.consolation/account':[['wangfuren',.052,.526],['baochai',.55,.92]],
  'original80.032.consolation/offer-clothes':[['baochai',.013,.343],['wangfuren',.359,.46],['baochai',.47,.61]],
  'original80.033.summons/moment':[['changshi',.043,.431],['baoyu',.716,.966]],
  'original80.034.railing/moment':[['chunxian',.439,.62]],
  'original80.033.accusation/halt':[['jiazheng',.061,.473],['jiahuan',.513,.746],['jiazheng',.804,.953]],
  'original80.032.confidant/advice':[['xiangyun',.046,.343],['baoyu',.37,.612],['xiren',.646,.96]],
  'original80.037.poetry-club/gather':[
    ['tanchun',.043,.24],['baoyu',.26,.351],['daiyu',.356,.47],
    ['yingchun',.48,.55],['baochai',.578,.71],['liwan',.80,.994],
  ],
  'original80.039.harvest/moment':[['liulaolao',.265,.932]],
  'original80.039.revisit/aside':[['baoyu',.078,.4],['liulaolao',.539,.964]],
  'original80.040.tower/careful':[['liwan',.31,.845]],
  'original80.040.tower/invite':[['liwan',.148,.656]],
  'original80.040.visit-bamboo/books':[['liulaolao',.766,.972]],
  'original80.040.visit-bamboo/name':[['jiamu',.077,.51]],
  'original80.040.granny-banquet/plan':[['wangxifeng',.091,.446],['yuanyang',.476,.922]],
  'original80.042.revisit/moment':[['wangxifeng',.067,.421],['liulaolao',.47,.947]],
  'original80.050.quick-verse/moment':[
    ['xiangyun',.076,.179],['xiangyun',.227,.35],['daiyu',.36,.562],
    ['baoqin',.571,.759],['xiangyun',.763,.948],
  ],
  'original80.055.allowance/moment':[
    ['zhaoyiniang',.048,.324],['tanchun',.374,.578],['zhaoyiniang',.608,.731],['tanchun',.742,.94],
  ],
  'original80.048.picture/recognize':[['xiangling',.162,.735]],
  'original80.048.picture/tease':[['tanchun',.176,.717]],
  'original80.050.urge/ask':[['jiamu',.052,.289],['xichun',.353,.936]],
  'original80.050.urge/enter':[['jiamu',.046,.353],['wangxifeng',.522,.97]],
  'original80.058.revisit/moment':[['baoyu',.371,.837]],
  'original80.060.revisit/moment':[['sheyue',.033,.346]],
  'original80.065.revisit/moment':[['xinger',.015,.376],['youerjie',.39,.553],['xinger',.581,.928]],
  'original80.067.questioning/moment':[['wangxifeng',.014,.109],['wangxifeng',.203,.402],['wangxifeng',.667,.943]],
  'original80.073.revisit/moment':[['xiuju',.096,.344],['yingchun',.356,.603],['xiuju',.63,.79]],
  'original80.074.search-ruhua/moment':[['ruhua',.173,.528],['wangxifeng',.58,.843]],
  'original80.074.search-bamboo/search':[['wangxifeng',.315,.622],['zijuan',.653,.95]],
  'original80.074.confirmation/moment':[['youshi',.054,.414],['xichun',.467,.695],['ruhua',.788,.975]],
  'original80.075.rice/moment':[['jiamu',.093,.31],['yuanyang',.432,.651],['wangfuren',.678,.956]],
  'original80.076.tea/copy':[['daiyu',.087,.461],['xiangyun',.486,.923]],
  'original80.079.match/moment':[['jiamu',.35,.479]],
  'cheng120.081.revisit/float':[['liwen',.082,.39],['tanchun',.44,.783]],
  'cheng120.081.revisit/repay':[['baoyu',.031,.308],['tanchun',.345,.966]],
  'cheng120.089.revisit/moment':[['mingyan',.032,.209],['baoyu',.37,.51],['mingyan',.54,.63],['baoyu',.67,.85]],
  'cheng120.090.revisit/moment':[['xingxiuyan',.061,.275],['pinger',.45,.758],['xingxiuyan',.821,.946]],
  'cheng120.092.school-leave/tease':[['xiren',0,.319],['sheyue',.357,.927]],
  'cheng120.092.revisit/moment':[['baoyu',.036,.208],['qiaojie',.237,.66],['baoyu',.712,.908]],
  'cheng120.096.revisit/moment':[['shadajie',.031,.325],['daiyu',.493,.609],['daiyu',.811,.987]],
  'cheng120.096.switch/idea':[['jiamu',.098,.317],['wangxifeng',.351,.742],['jiamu',.796,.952]],
  'cheng120.098.last-words/moment':[['zijuan',.174,.694],['tanchun',.731,.956]],
  'cheng120.100.revisit/moment':[['baoyu',.026,.544],['xiren',.581,.73],['baochai',.774,.956]],
  'cheng120.101.revisit/moment':[['wangxifeng',.051,.22],['wangxifeng',.764,.947]],
  'cheng120.105.revisit/moment':[['xiping',.052,.431]],
  'cheng120.108.revisit/moment':[['baoyu',.112,.31],['xiren',.335,.546],['baoyu',.569,.696],['qiuwen',.788,.978]],
  'cheng120.111.revisit/moment':[['baoyong',.031,.153],['daopo',.164,.331]],
  'cheng120.115.revisit/moment':[['zhenbaoyu',.072,.351],['zhenbaoyu',.371,.69],['baoyu',.824,.909]],
  'cheng120.118.revisit/moment':[['baoyu',.018,.138],['baochai',.285,.438],['baoyu',.451,.639],['baoyu',.694,.844]],
  'cheng120.111.loss/arrangements':[['jiazheng',.061,.578],['jialian',.607,.685]],
  'cheng120.113.entrust/bracelet':[['wangxifeng',0,.452]],
  'original80.059.revisit/moment':[['yinger',.114,.49],['daiyu',.671,.91]],
  'original80.064.revisit/moment':[['baoyu',.071,.239],['baochai',.733,.943]],
  'original80.075.round/call':[['jiamu',.092,.816]],
  'original80.075.round/sprig':[['jiamu',.03,.231]],
  'original80.076.miaoyu-arrives/appear':[['miaoyu',.561,.943]],
  'original80.076.flute/request':[['jiamu',.156,.846]],
  'original80.076.flute/slower':[['jiamu',.076,.822]],
};

const silent={voice:0,gesture:0,release:0};

export const speechTurns=(p:Performance)=>turns[p.side?p.scene.id+'/'+p.beat.id:p.id];

/** Evaluate directly at the requested instant. No previous speaker state:
 * seeking and switching cameras must never leave the last mouth open. */
export function speechAt(p:Performance,a:RepertoryActor,t:number){
  const lines=speechTurns(p);
  if(lines){
    for(const [actor,start,end] of lines){
      if(actor!==a.id||t<=start||t>=end)continue;
      // The mouth moves more quickly than the wrist. Even a short reply
      // has time to settle, without snapping the folded hands into place.
      const edge=Math.min((end-start)*.49,340/p.beat.durationMs);
      const gesture=between(t,start,end,edge);
      return {voice:between(t,start,end,edge*.4),gesture,release:gesture*between(t,.10,.955,.27)};
    }
    return silent;
  }
  if(a.cue!=='talk')return silent;
  const reply=p.set==='gate'&&a.id==='qingwen';
  return {
    voice:reply?between(t,.04,.75):between(t,.05,.98),
    gesture:between(t,.12,.93,.25),
    release:between(t,.10,.955,.27),
  };
}
