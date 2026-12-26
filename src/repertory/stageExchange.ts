import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {speechTurns} from './speech';
import {manner} from './actorDelivery';
import {between,ease} from './staging';

// Silent witnesses have their own marks in listeningNotes. In these
// exchanges the actor taking a breath between lines also has a reaction.
// Keep one-way addresses through doors and the prescribed props separate.
type Beat = 'acknowledge'|'amused'|'question'|'hold';
const replies:Record<string,Record<string,Beat>> = {
  'original80.003.first-meeting/familiar':{baoyu:'amused',jiamu:'amused'},
  'original80.003.quarters/assign':{baoyu:'question',jiamu:'acknowledge'},
  'original80.027.messenger/moment':{wangxifeng:'amused',xiaohong:'acknowledge'},
  'original80.032.confidant/advice':{xiangyun:'hold',baoyu:'question',xiren:'hold'},
  'original80.032.consolation/account':{baochai:'hold',wangfuren:'hold'},
  'original80.037.poetry-club/gather':{tanchun:'amused',daiyu:'amused',yingchun:'acknowledge',baochai:'acknowledge'},
  'original80.040.granny-banquet/plan':{yuanyang:'amused',wangxifeng:'amused'},
  'original80.055.allowance/moment':{zhaoyiniang:'question',tanchun:'hold'},
  'original80.065.revisit/moment':{youerjie:'question',xinger:'acknowledge'},
  'original80.073.revisit/moment':{xiuju:'question',yingchun:'hold'},
  'original80.074.search-bamboo/search':{wangxifeng:'question',zijuan:'hold'},
  'original80.074.confirmation/moment':{xichun:'hold',youshi:'question'},
  'cheng120.092.school-leave/tease':{xiren:'hold',sheyue:'amused'},
  'cheng120.092.revisit/moment':{baoyu:'amused',qiaojie:'acknowledge'},
  'cheng120.096.switch/idea':{jiamu:'hold',wangxifeng:'acknowledge'},
  'cheng120.100.revisit/moment':{baoyu:'hold',xiren:'hold',baochai:'question'},
  'cheng120.115.revisit/moment':{baoyu:'hold',zhenbaoyu:'question'},
  'cheng120.118.revisit/moment':{baoyu:'hold',baochai:'question'},
};

export function exchangeAt(p:Performance,a:RepertoryActor,t:number){
  const beat=replies[p.id]?.[a.id];
  if(!beat||p.side)return;
  const line=speechTurns(p)?.find(([,start,end])=>t>start&&t<end);
  if(!line||line[0]===a.id)return;
  const to=p.visible.find(actor=>actor.id===line[0]);
  if(!to)return;
  const note=manner(a.id),length=(line[2]-line[1])*p.beat.durationMs*.001;
  const s=(t-line[1])*p.beat.durationMs*.001;
  const lag=Math.min(.11,note.first*.042,length*.12);
  // Short interjections receive a glance. A long reply has time for the
  // neck and the expression to follow, then settle before the next cue.
  const glance=between(s,lag,length,Math.min(.15,length*.32));
  const head=between(s,lag+.078,length,.324);
  const accent=between(s,lag+.14,length,.32)*note.accent;
  const answer=between(s,.39,Math.min(length,1.19),.317);
  const dip=beat==='acknowledge'?.106*answer:beat==='question'?-.048*accent:
    beat==='amused'?.048*answer:.028*accent;
  return {to,glance,head,dip,
    roll:note.tilt*head*(beat==='question'?1.6:.89),
    smile:beat==='amused'?.295*accent:0,
    brow:beat==='question'?.43*accent:beat==='hold'?.16*accent:.066*accent,
    lower:beat==='hold'?.063*head*ease(s,length*.58,length*.84):0,
  };
}
export type ExchangeCue=NonNullable<ReturnType<typeof exchangeAt>>;
