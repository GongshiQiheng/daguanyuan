import type {Onlooker,RepertoryActor} from './data';
import type {Performance} from './director';
import {between,compose,ease,forward,type Frame,type PoseMark,type XYZ} from './staging';

export const sideNames={gate:['门外','门内'],pavilion:['亭外','亭内'],bamboo:['窗外','窗内']} as const;
export function viewpoints(plan:Performance|null) {
  if (!plan?.beat.sides)return;
  if(plan.set==='gate'||plan.set==='pavilion'||plan.set==='bamboo')return sideNames[plan.set];
}

/** The editorial cut never allocates the unseen models or changes the
 * canonical participants. A deliberately empty side still has a camera. */
export function fromSide(p:Performance|null,side:Onlooker|undefined,available:Set<string>):Performance|null{
  const shot=side&&p?.beat.sides?.[side];
  if(!shot||!p)return p;
  if(!shot.actors.every(a=>available.has(a.id)))return null;
  return {...p,id:side+':'+p.id,visible:shot.actors,away:[],second:side==='inner',side};
}

export function viewpointMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const b=p.beat.id;
  if(p.set==='gate'){
    if(a.id==='qingwen'){
      const speak=b==='reply-2',turn=b==='call-1'?1-ease(t,.146,.391):speak?ease(t,.498,.803):0;
      const listen=b==='call-2'?between(t,.083,.936,.241):0;
      return forward(-.362-.119*turn,-.673-.193*turn+.097*listen,.837+1.378*turn-.259*listen,0,
        .116*(1-ease(t,.18,.874))+.563*listen-.316*turn,speak?-.113:.136*listen);
    }
    if(b==='call-2')return forward(0,.51,2.5+.213*ease(t,.04,.739),0,-.175,-.093*between(t,.146,.864));
  }
  if(p.set==='bamboo'){
    if(a.id==='tanchun'&&b==='mishear')return forward(-.446,-.612,.625,0,.084,-.106*ease(t,.48,.762));
    if(a.id==='xiangling'&&b==='window')return forward(.543,1.04,-2.448+.324*ease(t,.542,.839),0,-.092,.05);
  }
  if(p.set!=='pavilion')return;
  if(a.id==='baochai'&&b==='open'){
    const step=ease(t,.118,.49);
    return forward(-.35-.236*step,.675+.866*step,2.04-.961*step,between(t,.107,.514),.28,.061);
  }
  if(b==='hear'&&a.id!=='baochai'){
    return a.id==='xiaohong'?forward(.419,-.725,-1.19,0,-.105,.237):forward(-.45,-.756,1.225,0,.147,.213);
  }
  if(b==='pretend'){
    if(a.id==='baochai')return forward(-.586+2.536*ease(t,.11,.907),1.541-.817*ease(t,.376,.921),1.15+1.101*between(t,.293,.873,.211),between(t,.05,.967),.214);
    const gaze=1-ease(t,.12,.77);
    return a.id==='xiaohong'?forward(.635,-.678,.461-.844*gaze,0,.021,.093):
      forward(-.563,-.753,.351+.603*(1-gaze),0,.188,.056);
  }
}

export function viewpointFrame(p:Performance,t:number):Frame|undefined{
  const b=p.beat.id;
  if(p.set==='gate'){
    if(p.side==='inner'){
      if(b==='laughter')return compose([.64+.62*t,1.352,-2.352-.25*t],[.046-.772*t,1.182+.087*t,-.126],34);
      if(b==='reply-2')return compose([1.486,1.496,-1.636],[-.261,1.261,-.683],31);
      if(b==='call-2')return compose([1.066,1.546,-.897],[-.297,1.344,-.613],29);
      return compose([1.913-.14*t,1.449,-1.636],[-.317,1.225,-.654],32);
    }
    if(b==='call-2')return compose([1.59,1.481,1.223],[.047,1.317,.546],31);
  }
  if(p.set==='pavilion'){
    if(p.side==='inner'){
      if(b==='chase')return compose([-.527,1.491,-2.601],[.038,1.577,0],35);
      if(b==='hear')return compose([.111,1.485,-3.223+.216*t],[.032,1.178,-.753],31);
      if(b==='pretend')return compose([-.549+.129*t,1.483,-3.57],[.065+.568*ease(t,.21,.953),1.201,-.309],36);
    }
    if(p.side==='outer'){
      if(b==='open'){
        const move=ease(t,.118,.5);
        return compose([1.483,1.368,1.852+.514*move],[-.321-.165*move,1.227,.684+.737*move],32);
      }
      if(b==='pretend')return compose([1.23+1.34*t,1.327,3.78],[-.439+2.131*ease(t,.193,.876),1.136,1.202],33);
      if(b==='believe')return compose([2.687,1.181,3.616],[1.355,1.257,1.358],33);
    }
  }
  if(p.set==='bamboo'){
    if(p.side==='inner')return compose([.951,1.518,-2.659],[-.059,1.199,.155],35);
    if(b!=='pace')return compose([-1.154,1.416,.242],[.5,1.297,1.041],31);
  }
}

// The first handkerchief is shown for recognition. What is sent in return
// is left out of frame. The novel does not specify an identical object.
export function windowCloth(t:number){
  const show=ease(t,.012,.347),take=ease(t,.482,.789);
  const position:XYZ=[-.248+.21*show+.228*take,1.061+.051*show-.041*take,-.643+.067*show];
  return {position,giver:1-ease(t,.53,.69),receiver:ease(t,.231,.447)};
}
