import type {RepertoryActor,RepertoryCue} from '../repertory/data';
import {stagePlan,viewAt,type Frame,type Performance} from '../repertory/director';
import {compose,ease,forward,between,type XYZ} from '../repertory/staging';
import {fromSide} from '../repertory/viewpoint';
import {gardenOf,names,type Role,type Beat} from './journey';
import book from 'virtual:demo-book';

const actors=new Set(['baoyu','daiyu','baochai','qingwen','xiaohong','zhuier']);
const act=(id:Role,cue:RepertoryCue='stand',slot='center'):RepertoryActor=>({id,cue,slot});
const q=act('qingwen','talk'),d=act('daiyu','listen'),b=act('baoyu','talk');
const girls=[act('xiaohong','talk'),act('zhuier','listen')];
const poses:Record<string,RepertoryActor[]>={
  bridge:[act('baochai','walk')],flight:[],paper:[],kerchief:girls,inside:girls,half:girls,
  latch:[],outside:[],quiet:[],threshold:[q,d],report:[q,act('baoyu','listen')],
  walking:[act('baoyu','walk')],gather:[],hollow:[],bend:[act('baoyu','listen')],place:[],bundle:[],grave:[],
  arrival:[act('baoyu','walk'),d],duet:[act('daiyu','talk'),act('baoyu','listen')],leaving:[act('daiyu','leave'),act('baoyu','wait')],
  pursue:[act('daiyu','turn'),b],parting:[act('daiyu','walk'),act('baoyu','walk')],
  'morning-door':[act('qingwen','wait')],'morning-close':[q],visitor:[q,d],'visit-reverse':[q,d],
  meeting:[act('baochai','gesture'),act('xiaohong','talk')],watch:[],dust:[act('daiyu','observe'),act('baoyu','wait')],
  listening:[act('baoyu','listen')],pair:[d,b],alone:[act('daiyu','turn')],
};
export function scoreFor(n:Beat):Performance{
  const demoVoice=[...actors].find(id=>names(id as Role)===n.speaker)??null;
  const [group,cut,side]=(n.shot==='kerchief'?'pool.hear.inner':n.shot).split('.');
  const index=({door:0,send:1,pool:2,bank:3,recognise:4} as Record<string,number>)[group];
  if(index!==undefined){
    const scene=book.scenes[index],beat=scene.beats.find(s=>s.id===(cut??'part'))!;
    const score=stagePlan(scene,beat,actors,false)!;
    const active=fromSide(score,side==='inner'||side==='outer'?side:undefined,actors)!;
    return {...active,detail:true,demoVoice,demoLine:n.id};
  }
  const visible=group==='bend'&&n.id!=='fall'?[]:poses[group];
  if(!visible)throw new Error('未知的演绎镜头 '+group);
  const set=gardenOf(n);
  const scene={...book.scenes[set==='gate'?0:set==='pavilion'?2:4],id:'demo.'+n.section+'.'+group};
  const beat={...scene.beats[0],id:'stage-'+n.id,actors:visible,durationMs:n.duration??5300};
  const score:Performance={scene,beat,id:'immersive/'+n.id,visible,set,second:['latch','report','half','inside','kerchief','watch','morning-door','morning-close'].includes(group),
    night:set==='gate'&&n.section!=='visit',detail:true,away:[],demoVoice,demoLine:n.id,demoBlocking:(a,t)=>{
      const pause=between(t,.21,.68,.22),turn=ease(t,.13,.74);
      if(n.id==='fall')return forward(-.48,.13,.65);
      if(group==='walking')return forward(-1.57+1.38*turn,-.56+.72*turn,1.12-.42*turn,between(t,.1,.8),-.32,.18);
      if(group==='arrival')return a.id==='daiyu'?forward(-.71,.02,1.19,0,.2,.22-.17*turn):forward(1.87-1.28*turn,.47-.46*turn,-1.93,between(t,.1,.79),.12,.12);
      if(group==='parting')return forward((a.id==='baoyu'?.77:-.37)-.69*turn,(a.id==='baoyu'?-.49:-.18)+1.35*turn,-.48,between(t,.07,.81),a.id==='baoyu'?-.29:.32,.1);
      if(group==='leaving')return a.id==='baoyu'?forward(.67,.027,-1.13,0,-.15,.134):forward(-.48-.77*ease(t,.49,.95),.07+.34*turn,1.33-2.51*ease(t,.33,.64),between(t,.42,.95),.2-.36*turn,.07+.21*turn);
      if(group==='pursue')return a.id==='baoyu'?forward(1.01-.73*turn,-.41+.54*turn,-1.13,between(t,.09,.75),-.23,.156*turn):forward(-.95,.44,-1.09+1.98*turn,0,.28,.16);
      if(group==='meeting')return a.id==='baochai'?forward(-1.75+1.02*turn,1.2,1.17,between(t,.12,.72),.24,.04):forward(.78-.33*turn,1.16,-1.03,between(t,.31,.77),-.18,-.05);
      if(group.startsWith('morning'))return forward(-.51+.26*turn,-1.11+.43*turn,.52-.12*turn,between(t,.14,.72),-.21,.13*pause);
      if(['threshold','visitor','visit-reverse'].includes(group))return a.id==='qingwen'?forward(-.27,-.78,.48,0,.064,.12*pause):
        forward(.21,.58,-2.81,0,-.072,.08+.14*turn);
      if(group==='report')return a.id==='qingwen'?forward(-.61,-1.54,1.26,0,-.08,-.1):
        forward(.68,-1.13,-1.81,0,.08,.08+.13*pause);
      if(group==='bridge')return forward(-1.8+1.5*turn,1.65-.3*turn,1.78+.54*turn,between(t,.1,.77),-.12*pause,-.12);
      if(['kerchief','inside','half'].includes(group)){
        const listen=group==='half'?ease(t,.21,.72):0;
        return a.id==='xiaohong'?forward(.46,-.71,-1.27+.84*listen,0,-.17,.135-.17*listen):
          forward(-.513,-.91,1.22-.81*listen,0,.23,.12+.14*pause);
      }
      if(visible.length===1)return forward(0,.04,.2-.54*turn,0,-.2,.17*pause);
      return a.id==='baoyu'?forward(.68,-.06,-1.02,0,-.125,.14*pause):forward(-.65,.17,1.38,0,.1,.22-.15*turn);
    },demoProps:t=>({window:group==='half'?.744:group==='watch'?1:0,fan:group==='meeting',gate:['threshold','visitor','visit-reverse'].includes(group)?.921:group==='quiet'?1-ease(t,.06,.89):0})};
  return score;
}

const closeUps:Record<string,Frame>={
  wingA:compose([-.36,1.136,1.88],[-.819,.856,.891],28),
  wingB:compose([.41,1.56,1.71],[.877,1.561,.405],29),
  paper:compose([.14,1.63,1.66],[-.31,1.395,0],31),
  bridge:compose([1.42,1.6,1.14],[2.23,0,1.96],46),
  kerchief:compose([-.085,1.165,-1.47],[-.025,.977,-.58],33),
  sleeve:compose([-.42,1.54,-1.75],[.315,1.122,-.662],39),
  balsam:compose([-.64,.47,1.22],[-.83,.02,.58],31),
  pomegranate:compose([-.12,.47,1.31],[-.29,.02,.74],31),
  rock:compose([-1.7,1.55,3.25],[1.29,1,-1.38],41),
  turn:compose([.76,1.51,2.84],[-1.82,1.21,-2.32],44),
  hoe:compose([.06,1.08,1.42],[1.29,.746,-1.52],34),
  earth:compose([.65,.68,.58],[1.02,.172,-1.65],29),
  bolt:compose([.65,1.36,-1.48],[0,1.12,-.145],27),
  lamp:compose([.46,1.99,-2.03],[1.3,2.08,-.62],33),
  ring:compose([.29,1.34,1.126],[.022,1.195,.116],28),
  eave:compose([.43,1.77,3.21],[1.51,2.23,.16],39),
  qing:compose([.4,1.51,.15],[-.27,1.37,-.78],38),
  threshold:compose([1.07,1.47,2.78],[0,.87,-.23],42),
};
export type Angle='normal'|'wide'|'close';
export function frameFor(n:Beat,p:Performance,t:number,aspect:number,focus:string|undefined,angle:Angle){
  let view:Frame;
  const h=ease(t,.04,.95);
  if(focus&&closeUps[focus])view=closeUps[focus];
  else if(n.id==='gift'||n.id==='see')view=compose([.39,1.347,-.28],[-.33,1.30,-.72],40);
  else if(['vow','fear','knows'].includes(n.id))view=compose([-.43,1.39,-.253],[.301,1.36,-.67],40);
  else if(n.id==='light')view=compose([.72,1.52,-.71],[.12,1.32,.54],34);
  else switch(n.shot){
    case 'walking':view=compose([1.3-h*.29,1.59,3.66],[-.97+.82*h,1.1,.02],38);break;
    case 'gather':view=compose([-.53,.87,1.54],[-.55,.02,.65],35);break;
    case 'hollow':view=compose([-1.57+.66*h,1.49,3.47-.71*h],[.42+.44*h,1.11,-1.27],46);break;
    case 'bend':view=n.id==='fall'?compose([.82+h*.41,1.51+.39*h,2.77+.35*h],[-.44,1.23-ease(t,.28,.78)*1.132,.18+.097*h],37):compose([.12-.41*h,1.49,3.84-1.46*h],[.56+.47*h,1.09,-2],48);break;
    case 'place':view=compose([.38,.82,.74],[1.24,.39,-1.33],36);break;
    case 'bundle':view=compose([.74,.52,-.19],[1.03,.064,-1.02],32);break;
    case 'grave':view=compose([-.68,1.42,1.61],[1.03,.73,-1.63],42);break;
    case 'arrival':view=compose([.97,1.47,3.93],[.37-.31*h,1.13,.02],36);break;
    case 'leaving':view=compose([-.25-1.15*h,1.52,3.16],[-.22-.39*h,1.19,.16],35);break;
    case 'pursue':view=compose([-1.91,1.44,2.77],[-.36,1.14,.11],37);break;
    case 'duet':view=compose([.68+.19*h,1.47,1.2],[-.61,1.364,.19],32);break;
    case 'parting':view=compose([.63+1.41*h,1.73,3.61+1.18*h],[.13-.46*h,1.19,.23+.86*h],40);break;
    case 'visitor':view=compose([-.89,1.52,2.21],[-.16,1.217,.04],37);break;
    case 'visit-reverse':view=compose([-.61,1.51,-.77],[.21,1.346,.57],36);break;
    case 'morning-door':case 'morning-close':view=compose([1.52,1.5,-.43],[-.42,1.28,-.86],34);break;
    case 'watch':view=compose([-.25+.32*h,1.63,-1.57],[.46+1.43*h,1.12,2.31],40);break;
    case 'meeting':view=compose([.46,1.52,4.29],[-.12,1.14,1.11],36);break;
    case 'dust':view=compose([.42,1.6,3.6],[.38,1.02,-.39],36);break;
    case 'bridge':view=compose([-.12+h,1.57,5.4],[-.61+.64*h,1.3,.5],46);break;
    case 'flight':view=compose([.02,1.39,3.63],[0,1.23,.73],39);break;
    case 'paper':view=compose([-.58+.37*h,2.22-.05*h,5.07-.04*h],[.04+.05*h,.59,.187],51);break;
    case 'half':case 'inside':case 'kerchief':view=compose([-.18+.48*h,1.52,-3.06],[0,1.22,-.717],35);break;
    case 'latch':view=compose([.08,1.66,-3.55+.23*h],[0,1.27,.12],44);break;
    case 'outside':view=compose([-.25,1.56,3.81-.14*h],[.15,1.35,.14],43);break;
    case 'quiet':view=compose([.71+.34*h,1.52,4.45],[.1,1.19,.26],41);break;
    case 'threshold':view=n.id==='message'?compose([-.61,1.51,-.67],[.21,1.346,.57],36):compose([-.83-.1*h,1.52,2.33],[.03,1.2,.14],36);break;
    case 'report':view=compose([.63-.36*h,1.51,-3.85],[-.02,1.18,-1.39],35);break;
    case 'send':view=viewAt(p,t,aspect,'director');break;
    case 'pair':view=demoHero(n)?compose([-.82-.18*h,1.62,1.09],[.62,1.449,-.06],31):compose([-.73+.18*h,1.47,2.72],[-.03,1.23,.07],34);break;
    case 'alone':case 'listening':view=compose([.65-.56*h,1.56,2.08],[0,1.26,.08],32);break;
    default:view=viewAt(p,t,aspect,angle==='wide'?'wide':'director');
  }
  // Original repertory shots have a second physical wide camera. For detail
  // shots change the lens instead of driving the camera through a wall.
  const wide=angle==='wide',close=angle==='close';
  const physical=wide&&!focus&&!p.demoBlocking&&!['gift','see','light'].includes(n.id);
  const portrait=n.close==='face'&&p.visible.length===1&&!wide&&!focus;
  const detail=close&&!focus;
  const zoom=wide?(physical?1.035:1.23):close?(portrait?.75:n.inspect&&!focus?.93:.852):portrait?.86:1;
  const aim:XYZ=[...view.aim];
  if(!n.inspect&&!focus)aim[1]-=(p.visible.length>1?.08:.055);
  if(portrait||detail&&p.visible.length===1)aim[1]+=portrait&&close?.116:.07;
  else if(detail&&p.visible.length>1&&!n.inspect)aim[1]+=.063;
  if(n.id==='answer'&&!wide)aim[1]-=.055;
  return {eye:[...view.eye],aim,fov:Math.min(67,view.fov*zoom*Math.max(1,1.48/aspect))};
}

function demoHero(n:Beat){return n.speaker==='贾宝玉'}
