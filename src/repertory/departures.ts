import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {between,compose,ease,forward,type Frame,type Lens,type PoseMark} from './staging';

// Entrances, turns and departures are stage directions. The text and the
// set of actors come from the same reviewed beat, including on narrow screens.
export function departureMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined {
  const id=a.id;
  switch(p.id){
    case 'original80.049.snow-gathering/moment':{
      const step=a.id==='daiyu'?.137:.024,arrive=ease(t,step,step+.61);
      const side=a.id==='baoyu'?-1:1;
      return forward(side*(1.317-arrive*.65),-.71+.74*arrive,
        -side*(.681+.476*arrive),between(t,step,step+.61,.102),.04*side,.105*(1-arrive));
    }
    case 'original80.027.visitors/moment':{
      // Keep both speakers on the same side of the lattice. The two
      // arrivals reach the landing at different moments, behind the pair.
      const alert=ease(t,.23,.388),recover=ease(t,.49,.743);
      if(id==='xiaohong')return forward(.501,-.536,-1.148-.711*alert+.415*recover,0,-.237*alert+.259*recover,.11*(1-alert)-.049*recover);
      if(id==='zhuier')return forward(-.425,-.696,1.194+2.703*alert-.909*recover,0,.39*between(t,.164,.433),-.126*recover);
      const lead=id==='siqi'||!p.visible.some(a=>a.id==='siqi'),at=lead?.124:.303,until=lead?.58:.787,step=ease(t,at,until);
      const x=lead?-2.066+1.301*step:1.899-.702*step;
      return forward(x,-1.854+.286*step,lead?1.179-.824*step:-1.212+.769*step,
        between(t,at,until,.119),lead?.143:-.211,.113*between(t,until,.997,.085));
    }
    case 'original80.072.revisit/moment':{
      // He persuades her to stay. A generic exit would send her out
      // halfway through his request.
      const hurry=between(t,.092,.647,.172);
      if(id==='jialian')return forward(-.685+.196*hurry,.067,1.166-.286*hurry,.452*between(t,.084,.269,.069),.243,.213*hurry);
      const move=ease(t,.012,.281)-ease(t,.448,.792),turn=ease(t,.234,.531);
      return forward(.661+.417*move,-.041-.108*move,1.283-2.374*turn,
        .594*(between(t,.04,.253,.079)+between(t,.465,.787,.072)),-.427*between(t,.131,.46),.137*ease(t,.669,.924));
    }
    case 'cheng120.085.revisit/moment':{
      // The summons comes from stage right. Aunt Xue leads, Baoqin
      // checks on her aunt and follows along the same side of the table.
      const hear=ease(t,.119,.302);
      if(id==='xueyima'){
        const call=between(t,.269,.608,.138),go=ease(t,.526,.988);
        return forward(.471+1.772*go,-.067-.051*go,.151+.794*hear-1.891*call+.633*go,
          between(t,.537,.99,.091),.401*hear-.747*call,.137*call);
      }
      const follow=ease(t,.559,1);
      return forward(-.573+1.719*follow,-.047+.042*follow,.19+.751*hear+.524*follow,
        between(t,.547,1,.091),.433*hear-.464*follow,.097*between(t,.373,.628,.11));
    }
    case 'cheng120.099.trust/moment':{
      const exit=ease(t,.629,.981);
      if(id==='jiazheng')return forward(-.593-1.61*exit,.087+.366*exit,.911-2.181*ease(t,.562,.743),
        between(t,.623,.996,.061),.301-.193*exit,.197*between(t,.278,.67));
      return forward(.58-.313*ease(t,.759,.988),.009,-.945+.413*exit,between(t,.75,.999,.079)*.51,-.213,.256*between(t,.426,.711));
    }
    case 'cheng120.102.departure/moment':{
      const lift=ease(t,.298,.651),farewell=ease(t,.523,.744);
      if(id==='baoyu')return forward(.683,.297,-.946-1.581*ease(t,.711,.987),0,-.184,.368-.369*lift);
      const go=ease(t,.602,1);
      return forward(-.611+.593*go,.184-2.18*go,1.067+1.817*farewell,
        between(t,.59,1,.078),.22-.473*farewell,.156*between(t,.347,.613,.081));
    }
    case 'cheng120.119.revisit/moment':{
      // Ping'er sees them off, then follows. The child never crosses
      // back through her travelling companion's skirts.
      const watch=between(t,.37,.831,.141);
      if(id==='pinger'){
        const go=ease(t,.711,1);
        return forward(1.505-.552*ease(t,.013,.261)-1.25*go,.361-.129*go,-1.226+1.634*watch-.151*go,
          .612*between(t,.012,.268,.07)+between(t,.697,1,.086),.509*watch,.196*between(t,.13,.411));
      }
      const child=id==='qiaojie',start=child?.338:.292,go=ease(t,start,.999);
      return forward((child?-.277:-1.014)-1.715*go,(child?.716:.388)-.132*go,
        (child?.935:1.346)-(child?2.48:2.91)*ease(t,start-.147,start+.129),
        between(t,start,1,.126),-.153+.384*go,child?-.243+.27*go:.17*(1-go));
    }
  }
}

export function departureFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined {
  if(lens==='portrait'&&p.set!=='pavilion')return;
  const wide=lens==='wide';
  const extra=Math.max(0,1.18-aspect);
  switch(p.id){
    case 'original80.049.snow-gathering/moment':{
      const settle=ease(t,.145,.882);
      return compose([.28-.45*settle,1.477,wide?4.68:3.735-.413*settle+extra],
       [-.054,1.116,-.151+.26*settle],wide?39:34);
    }
    case 'original80.027.visitors/moment':{
      const arrive=ease(t,.115,.643),more=p.visible.length>3;
      return compose([.093-.201*arrive,1.511,wide?-5.163:-(3.56+(more?1.221:.951)*arrive+extra*1.9)],
        [more?0:-.159*arrive,1.215,-.736-.273*arrive],wide?38:34);
    }
    case 'original80.072.revisit/moment':{
      const wait=between(t,.062,.674,.199);
      return compose([-.365+.429*t,1.443,wide?4.7:3.604+.306*wait+extra],[.173*wait,1.199,.008],wide?38:33);
    }
    case 'cheng120.085.revisit/moment':{
      const go=ease(t,.524,1);
      return compose([.321+.736*go,1.563,wide?4.9:3.448+.369*go+extra*1.3],
        [wide?.487:-.048+1.628*go,1.183,.024],wide?38:34);
    }
    case 'cheng120.099.trust/moment':{
      const leave=ease(t,.677,.97);
      return compose([.193-.631*leave,1.44,wide?4.79:3.548-1.231*leave+extra],
        [wide?-.245:.261*leave,1.189+.107*leave,.031],wide?38:34);
    }
    case 'cheng120.102.departure/moment':{
      const exit=ease(t,.534,.966);
      return compose([-.324+.799*exit,1.519,wide?4.957:3.621+.487*exit+extra],
        [.086+.173*exit,1.175-.057*exit,.176-.82*exit],wide?38:34);
    }
    case 'cheng120.119.revisit/moment':{
      const go=ease(t,.303,.984);
      return compose([.441-1.356*go,1.591,wide?5.296:4.508+extra*1.6],
        [.103-.993*go,1.012,.468],wide?38:35);
    }
  }
}
