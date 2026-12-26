import type {Performance} from './director';
import type {RepertoryActor} from './data';
import {between,compose,ease,forward,mix,type Lens,type XYZ} from './staging';

export const lanternGate='original80.018.guide';
export const roundTable='original80.075.round';
export const twoAirs='original80.076.flute';
export const moonFeast=(id:string)=>id===roundTable||id===twoAirs;
export const feastZ=.438;

// Keep a whole half of the table vacant. The family changes between
// chapters, but the spectator can still recognise the same three places.
export function festivalMark(p:Performance,a:RepertoryActor,t:number){
  if(p.beat.id.startsWith('if-'))return;
  const id=p.scene.id,b=p.beat.id;
  if(id===lanternGate){
    const lead=a.id==='baoyu';
    if(b==='lead'){
      const follow=ease(t,.71,1);
      return lead?forward(-.52,.013,1.41+.47*follow,.241*follow,.106+.281*follow,.037+.235*between(t,.34,.79,.203)):
        forward(.47,.044,-1.26-.246*follow,0,-.215*between(t,.274,.942,.296),-.041+.102*between(t,.095,.469,.176));
    }
    const r=lead?ease(t,.008,.252):ease(t,.116,.403);
    const step=lead?ease(t,.146,.915):ease(t,.314,.982);
    const listen=between(t,.44,.988,.243);
    return lead?forward(-.52+.206*step,.013-1.617*step,1.88+1.143*r,.752*between(t,.023,.926,.18),
      .387*(1-r)+.187*listen,-.143*listen):
      forward(.47-.142*step,.044-1.119*step,-1.506-1.51*r,.563*between(t,.128,1,.216),
        -.33*between(t,.102,.549,.2)+.368*listen,-.018-.182*listen);
  }
  if(!moonFeast(id))return;
  if(a.id==='jiamu'){
    const look=b==='half'?mix(.524,-.392,ease(t,.114,.86)):
      b==='call'?-.392+.859*ease(t,.18,.58):
      b==='sprig'?-.199-.391*ease(t,.151,.486):
      b==='request'?.347-.881*ease(t,.144,.701):
      b==='slower'?-.48+.482*between(t,.093,.828,.266):-.48+.409*ease(t,.18,.795);
    const down=b==='half'?.145:b==='call'?.123-.321*ease(t,.33,.72):b==='sprig'?.079+.123*between(t,.141,.778,.243):
      b==='slower'?-.117+.413*between(t,.112,.801,.279):b==='tears'?-.109+.344*ease(t,.245,.786):
      -.118-.132*between(t,.219,.929,.327);
    return forward(0,feastZ-.948,0,0,look,down);
  }
  const sign=a.id==='jiashe'||a.id==='wangfuren'?-1:1;
  const answer=b==='tears'?ease(t,sign<0?.448:.57,sign<0?.76:.885):0;
  return forward(.827*sign,feastZ-.469,-.991*sign,0,
    b==='listen'||b==='tears'?sign*(.514-.975*answer)+(sign<0?-.034:-.12):
    b==='sprig'?sign*(.38+.115*ease(t,.037,.586)):0,
    b==='sprig'?.251*between(t,.006,1,.308):b==='listen'||b==='tears'?-.151+.23*answer:.038);
}

// One sprig with a short stem between two definite handholds. The elder
// keeps her fingers closed until the recipient has closed his.
export function passingSprig(t:number){
  const out=ease(t,.078,.462),take=ease(t,.574,.927);
  const point:XYZ=[-.145-.288*out-.217*take,.858+.094*between(t,.065,.986,.363)+.028*take,
    -.174+.052*out+.427*take];
  return {point,release:1-ease(t,.542,.815),grip:ease(t,.157,.484)};
}

export function festivalView(b:string,t:number,phone:number,inside=false){
  const w=ease(t);
  if(b==='lead')return compose([.512-.619*w,1.592,2.93-.384*w+phone*.91],[0,1.302+.031*w,0],33);
  if(b==='lights'){
    const walk=ease(t,.139,.97);
    return compose([-.085+.24*w,1.462-.36*w,3.668-.97*walk+phone*.384],[0,1.041+.627*w,-.945*walk],41);
  }
  const centre=feastZ-.948;
  const long=4.01+1.009*phone;
  if(b==='half')return compose([.318-.691*w,2.48-.686*w,long-.679*w],[0,.733+.192*w,.296-.271*w],32);
  if(b==='call')return compose([-.762+.515*w,1.212+.199*w,2.171+1.23*phone],[-.094+.276*w,1.022,centre],24);
  if(b==='sprig'){
    const hand=ease(t,.328,.873);
    return compose([.153-.492*hand,1.36-.128*w,2.181+.892*phone],[-.332-.148*hand,1.021,-.127+.17*hand],24);
  }
  if(b==='request')return compose([.965-.902*w,1.25+.264*w,3.918-.946*w+phone],[0,.911,-.034],28);
  if(b==='listen')return compose([-.167-.436*w,1.229-.28*w,long-.185*w],[0,.796+.074*w,-.027],30);
  if(b==='slower')return compose([-.57+.341*w,1.57+.092*w,2.197+phone],[.065,.963,-.152],27);
  const back=ease(t,.578,.993);
  return compose([-.433+.761*back,1.101+.273*back,mix(inside?1.423:1.319,long,back)],
    [0,1.088-.207*back,centre+.411*back],21+9*back);
}

export function festivalFrame(p:Performance,t:number,lens:Lens,aspect:number){
  if(p.beat.id.startsWith('if-'))return;
  if(lens==='portrait')return;
  if(p.scene.id!==lanternGate&&!moonFeast(p.scene.id))return;
  const phone=1-ease(aspect,.48,1.28);
  if(lens==='wide')return compose([0,2.041,4.703+1.394*phone],[0,.961,.012],36);
  return festivalView(p.beat.id,t,phone);
}
