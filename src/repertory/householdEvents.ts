import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {between,compose,ease,forward,type Frame,type Lens,type PoseMark} from './staging';

// Three departures happen only after the exchange. Leave time for the
// listener to answer and for a still to show the pair before they part.
function exitRight(t:number,start:number){
  const turn=ease(t,start-.102,start+.098);
  const step=ease(t,start,.991);
  return forward(.55+1.21*step,.45*step,-.87+2.07*turn,
    between(t,start,1,.071),.16*between(t,start-.138,start+.108,.081),.097*(1-turn));
}

export function householdEventMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const id=a.id;
  switch(p.id){
    case 'original80.030.dismissal/wave-away':
    case 'original80.030.dismissal/whisper':{
      const first=p.beat.id==='wave-away';
      if(id==='jinchuan'){
        const wake=first?between(t,.093,.831,.21):ease(t,.57,.88);
        return forward(-.51,.08,.87,0,-.24*(1-wake),.154-.377*wake);
      }
      const approach=first?1-ease(t,.018,.31):0;
      return forward(.52+.176*approach,-.04,-.927,.317*(first?between(t,.001,.337,.077):0),
        .18*approach,.219+.052*between(t,.186,.784));
    }
    case 'original80.030.dismissal/send-away':
      return id==='wangfuren'?forward(-.55,.08,.962,0,-.12*ease(t,.68,.95),.083):
        forward(.55,0,-.876,0,.165*ease(t,.63,.904),.24*ease(t,.421,.849));
    case 'original80.032.well-news/tidings':
      if(id==='baochai')return exitRight(t,.63);
      return forward(-.55,.08,.248,0,-.566*ease(t,.062,.241),-.091+.356*ease(t,.41,.914));
    case 'original80.032.consolation/account':
    case 'original80.032.consolation/offer-clothes':{
      const offer=p.beat.id==='offer-clothes';
      if(id==='wangfuren')return forward(-.55,.08,.93,0,offer?0:-.201*(1-ease(t,.162,.54)),
        offer?-.22+.253*ease(t,.63,.94):.139-.126*between(t,.17,.618));
      return offer?exitRight(t,.667):forward(.55,0,-.982,0,0,.076*between(t,.195,.655));
    }
    case 'original80.033.distracted/dazed':
      return id==='baoyu'?forward(-.512,.074,.651,0,.414*between(t,.149,.579),.23-.233*between(t,.102,.622)):
        forward(.551,-.078,-1.025,0,0,.121);
    case 'original80.033.accusation/halt':
      if(id==='jiazheng')return forward(-.55,.08,.971,0,0,.146);
      return forward(.55,0,-.74,0,.11*ease(t,.12,.329),.263*ease(t,0,.271)-.151*ease(t,.654,.887));
    case 'original80.033.accusation/aside-charge':
      // Jia Huan has knelt outside the crop. His father first looks
      // past him to dismiss the attendants, then down to listen.
      return forward(-.55,.08,.971-.536*ease(t,.056,.381),0,
        -.585*between(t,.046,.482,.167)+.397*ease(t,.445,.695),.082+.272*ease(t,.36,.721));
    case 'original80.033.intercede/stop-blow':
      return forward(0,0,-.24,0,-.176*(1-ease(t,.163,.517)),.135+.22*ease(t,.277,.856));
    case 'original80.033.intercede/rebuke':
      return forward(0,0,.327,0,.116,.19+.102*between(t,.37,.779));
    case 'original80.033.second-gate/ask-page':
      return id==='mingyan'?forward(-.55,.08,.983,0,0,-.076+.146*between(t,.335,.563,.099)):
        forward(.55,0,-.921,0,.114*ease(t,.661,.903),.113+.112*ease(t,.713,.963));
    case 'original80.080.shelter/keep-her':
    case 'original80.080.shelter/consent':{
      // Keep mother and daughter on the same marks as Xiangling arrives.
      const plea=p.beat.id==='consent';
      if(id==='baochai')return forward(-.77,.17,1.225,0,plea?-.194:0,.041);
      if(id==='xueyima')return forward(0,-.51,-.424+(plea?.851*ease(t,.013,.32):0),0,0,
        .052+(plea?.114*between(t,.571,.912):0));
      return forward(.77,.17,-1.227,0,0,.197-.137*ease(t,.291,.529)+.148*ease(t,.77,.986));
    }
    case 'cheng120.103.companion/recall':
    case 'cheng120.103.companion/suspicion':
      return id==='xueyima'?forward(-.55,.08,.979,0,0,.221):
        forward(.55,0,-.985,0,0,-.204+.127*between(t,.293,.662));
    case 'cheng120.110.mourning/plea':
      return id==='yuanyang'?forward(-.382,.074,1.025,0,0,.192-.197*ease(t,.114,.578)+.129*ease(t,.774,.99)):
        forward(.382,-.03,-.861,0,0,.103);
    case 'cheng120.111.loss/grief':
      return id==='xiren'?forward(-.358,.127,1.172,0,0,.082):
        forward(.383,-.034,-.204,0,-.128,-.117+.372*ease(t,.52,.895));
    case 'cheng120.111.loss/arrangements':
      return id==='jiazheng'?forward(-.55,.08,.928,0,0,.097):exitRight(t,.704);
  }
}

export function householdEventFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  if(lens==='portrait')return;
  const wide=lens==='wide',narrow=1-ease(aspect,.54,1.19);
  const follow=ease(t,.137,.858);
  switch(p.id){
    case 'original80.030.dismissal/wave-away':
    case 'original80.030.dismissal/whisper':
    case 'original80.032.consolation/account':
    case 'cheng120.103.companion/recall':
    case 'cheng120.103.companion/suspicion':{
      // Keep the seated face in the lower half, alternating the near
      // shoulder between a question and the person hearing it.
      const side=p.beat.id==='whisper'||p.beat.id==='suspicion'?-1:1;
      const height=p.beat.id==='account'?1.017:1.161;
      return compose([side*(.797-.19*follow),1.364,wide?4.46:3.136+.38*narrow-.22*follow],
        [side*-.09*follow*(1-narrow),height,.04],wide?38:32);
    }
    case 'original80.032.well-news/tidings':
    case 'original80.032.consolation/offer-clothes':
    case 'cheng120.111.loss/arrangements':{
      const leftBehind=wide?0:ease(t,.62,.993);
      const seated=p.beat.id==='offer-clothes';
      return compose([.43+.239*leftBehind,1.427,wide?4.76:3.41-.596*leftBehind],
        [-.43*leftBehind,(seated?1.13:1.246)-(seated?.099:.024)*leftBehind,.02],wide?38:32);
    }
    case 'original80.033.accusation/aside-charge':
      return compose([.535,1.427,wide?4.093:2.789-.227*follow],[-.421,1.32,.08],wide?39:29);
    case 'original80.033.intercede/stop-blow':
      return compose([-.523,1.232,wide?4.106:2.593-.174*follow],[0,.984,.019],wide?38:30);
    case 'original80.080.shelter/keep-her':
      return compose([.19,1.449,wide?4.524:3.125],[-.382,1.215,-.115],wide?38:32);
    case 'original80.080.shelter/consent':
      return compose([.444-.278*follow,1.562,wide?4.898:3.84+.537*narrow-.21*follow],
        [.067*follow*(1-narrow),1.144,0],wide?38:33);
    case 'cheng120.110.mourning/plea':
    case 'cheng120.111.loss/grief':
      return compose([p.beat.id==='grief'?-.547:.433,1.432,wide?4.269:3.15-.343*follow+.275*narrow],
        [0,1.244,.038],wide?38:31);
  }
}
