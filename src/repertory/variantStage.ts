import type {Performance} from './director';
import type {RepertoryActor} from './data';
import {between,compose,ease,forward,mix,type Frame,type Lens,type PoseMark} from './staging';
import {variantDialogue,type Exchange,type Feeling} from './variantDialogue';

type Point=readonly [x:number,z:number,eyes:number];
// Measurements on the streamed rigs. These are local playhouse coordinates,
// independent of the fifteen points on the garden map or the IF save.
const floors:Record<string,Record<string,Point>>={
  'original80.018.guide':{baoyu:[-.52,.013,1.509],yuanchun:[.47,.044,1.458]},
  'original80.034.revisit':{qingwen:[-.55,.01,1.378],daiyu:[.56,.026,1.395]},
  'original80.037.poetry-club':{baoyu:[-.876,-.119,1.509],baochai:[.13,.052,1.447],daiyu:[.48,-.048,1.395]},
  'original80.040.granny-banquet':{yuanyang:[-.64,.012,1.388],liulaolao:[.64,-.112,1.326]},
  'original80.050.snow-poem':{wangxifeng:[-.794,.026,1.448],liwan:[.792,.028,1.393]},
  'original80.063.flower-lots':{baochai:[-.521,.024,1.444],baoyu:[.743,-.021,1.506]},
  'original80.074.search-bamboo':{daiyu:[-.64,-.03,1.395],wangxifeng:[.64,-.02,1.449]},
  'original80.076.tea':{miaoyu:[0,.047,1.404],daiyu:[-.94,-.098,1.395],xiangyun:[1.183,-.063,1.43]},
};
function position(sceneId:string,beatId:string,id:string,t:number):Point{
  const point=floors[sceneId][id];
  const [x,z,h]=point;
  if(beatId==='if-lamp-side'){
    // Leave room for both siblings side by side between the door jambs.
    const walk=id==='baoyu'?ease(t,.687,.982):ease(t,.639,.961);
    return [x+(id==='baoyu'?.183:-.109)*ease(t,.588,.919),z-.427*walk,h];
  }
  if(id==='qingwen'&&(beatId==='if-message-ask'||beatId==='if-linen-correct')){
    const step=1-ease(t,.016,.284);
    return [x-.416*step,z-.124*step,h];
  }
  return point;
}

// The playable top tread at Xiaoxiang is only 1.82 m wide. A full stage
// turn would take Xiangling over the edge. Keep her on the same stone as
// she starts back towards Tanchun. Neither the set nor the book uses it.
export function gardenVerseMark(beatId:'if-search'|'if-verse',t:number):PoseMark{
  if(beatId==='if-search'){
    const out=ease(t,.03,.473),turn=ease(t,.38,.604),back=ease(t,.548,.974);
    return forward(.524-1.126*out+1.214*back,.949+.231*out+.095*Math.sin(turn*Math.PI)+.054*back,
      -1.936+.73*ease(t,.02,.221)+2.398*turn,.722*(between(t,.022,.477)+between(t,.545,.981)),
      -.229+.269*out+.172*between(t,.326,.632),-.321*between(t,.073,.476)+.317*between(t,.491,.924));
  }
  const turn=ease(t,.047,.325),step=ease(t,.225,.538);
  return forward(.612-.224*step,1.234-.33*step,1.192+2.489*turn,.676*between(t,.214,.545,.093),
    .04-.136*between(t,.124,.361),.132*between(t,.218,.481)+.094*between(t,.717,.968));
}

export function variantMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const b=p.beat.id;
  if('siteFiction' in p&&p.siteFiction===true&&p.scene.id==='original80.048.rhyme'&&
    a.id==='xiangling'&&(b==='if-search'||b==='if-verse'))return gardenVerseMark(b,t);
  const line=variantDialogue(p,a.id);
  if(!line)return;
  const leads=a.id===line[0],motion=line[leads?3:4];
  const [x,z,h]=position(p.scene.id,p.beat.id,a.id,t),[px,pz,ph]=position(p.scene.id,p.beat.id,line[leads?1:0],t);
  const sign=px>x?1:-1;
  const address=Math.atan2(px-x,pz-z);
  // Leave the torso open to the camera. The neck and eyes complete the
  // turn to the other performer. In particular, Yuanyang looks down to Liu.
  let yaw=address-sign*.443;
  const down=Math.atan2(h-ph,Math.hypot(px-x,pz-z));
  let glance=sign*.317,nod=.8*down,stride=0;
  // The peony slip stays in Baoyu's left hand. Open the chest slightly
  // so that his other cuff passes outside the flower when he interrupts.
  const lot=p.scene.id==='original80.063.flower-lots'&&a.id==='baoyu';
  if(lot){yaw+=.283;glance-=.231;}
  const pulse=leads?between(t,.061,.955,.205):between(t,.337,.986,.209);
  const settle=ease(t,.361,.794);
  const dip=between(t,.293,.661,.176);
  switch(motion){
    case 'bow':nod+=.168*pulse;break;
    case 'listen':glance+=.056*sign*pulse;nod-=.049*pulse;break;
    case 'lintel':glance+=sign*.138*pulse;nod-=.289*pulse;break;
    case 'shy':glance-=.288*sign*pulse;nod+=.183*pulse;break;
    case 'trace':nod+=.308*between(t,.061,.552,.161);glance-=sign*.296*(1-settle);break;
    case 'lower':nod+=(lot?.319:.211)*settle;glance-=(lot?.529:.312)*sign*settle;break;
    case 'turn':{
      const lean=between(t,.008,.636,.244);
      const gate=p.set==='threshold';
      yaw+=sign*(gate?.882:-.641)*lean;
      glance+=sign*(gate?.111:-.491)*lean;
      nod-=.036*lean;
      break;
    }
    case 'start':yaw-=sign*.128*pulse;nod-=.092*pulse;glance+=sign*.116*pulse;break;
    case 'lean':yaw+=sign*.099*pulse;glance-=sign*.079*pulse;nod-=.058*pulse;break;
    case 'nod':nod+=.151*between(t,.403,.779,.142);break;
    case 'join':case 'lead':{
      const follows=motion==='join',go=ease(t,follows?.486:.403,follows?.778:.716);
      yaw=mix(yaw,sign*3.047,go);
      glance=sign*(.34-.372*go);
      nod+=.084*between(t,.315,.619,.124);
      stride=.435*between(t,follows?.567:.525,1,.142);
      break;
    }
    case 'appeal':nod-=.066*pulse;glance-=.114*sign*dip;break;
    case 'hesitate':nod+=.137*dip;glance-=.181*sign*dip;break;
    case 'cover':nod+=.132*pulse;break;
    case 'ask':nod+=.143*pulse;glance-=.243*sign*pulse;break;
    case 'deny':glance+=.092*Math.sin(t*22)*between(t,.026,.469,.104);break;
    case 'self':nod+=.077*dip;break;
    case 'settle':nod+=.107*pulse;glance-=.102*sign*pulse;break;
    case 'shield':nod+=.125*pulse;break;
    case 'one':nod+=a.id==='yuanyang'?.127*between(t,.056,.416,.149):-.037*pulse;break;
    case 'count':glance-=.18*sign*pulse;nod+=.203*pulse;break;
    case 'return':{
      const shift=1-ease(t,.184,.629);
      yaw-=.51*sign*shift;glance-=.521*sign*shift;nod-=.138*shift;
      break;
    }
    case 'halt':nod-=.033*dip;glance+=.052*sign*dip;break;
    case 'weigh':nod+=.251*(1-settle);glance-=.246*sign*(1-settle);break;
    case 'span':nod+=.137*dip;break;
    case 'laugh':nod+=.121*pulse-.05*dip;glance-=.129*sign*pulse;break;
    case 'decline':glance-=.148*sign*dip;nod+=.132*dip;break;
    case 'host':case 'offer':yaw-=.282*sign*pulse;glance-=.15*sign*dip;break;
    case 'erase':nod+=.127*dip;break;
    case 'raise':nod+=.334*(1-settle);glance-=.537*sign*(1-settle);break;
    case 'order':{
      const turn=ease(t,.027,.315);
      yaw=mix(yaw,.481,turn);glance=mix(glance,.25,turn);nod-=.054*turn;
      break;
    }
    case 'moon':glance-=.621*sign*pulse;nod-=.242*pulse;yaw-=sign*.241*pulse;break;
    case 'withdraw':nod+=.229*settle;glance-=.303*sign*settle;break;
  }
  if(a.id==='qingwen'&&(p.beat.id==='if-message-ask'||p.beat.id==='if-linen-correct'))stride=.426*between(t,.015,.303,.098);
  return forward(x,z,yaw,stride,glance,nod);
}

function expression(key:Feeling,u:number,w:number){
  switch(key){
    case 'unsure':return [.063,.069,.321*w];
    case 'warm':return [.151+.189*u,0,0];
    case 'smile':return [.186+.381*w,0,0];
    case 'shy':return [.229*w,.098*u,.097*(1-u)];
    case 'hope':return [.089+.147*w,.046,.117*w];
    case 'fade':return [.334*(1-u),.397*u,0];
    case 'shock':return [0,.067*u,.572*w];
    case 'relief':return [.361*u,.176*(1-u),.229*(1-u)];
    case 'tease':return [.256+.367*w,0,.176*(1-u)];
    case 'ache':return [.083*(1-u),.402+.134*w,0];
    case 'joy':return [.319+.516*w,0,.121*u];
    case 'serious':return [0,.153+.037*w,.084*(1-u)];
    case 'firm':return [0,.144,.152*w];
  }
}
export function variantMood(p:Performance,a:RepertoryActor,t:number){
  const line=variantDialogue(p,a.id);
  if(!line)return;
  const leads=a.id===line[0];
  const u=ease(t,leads?.173:.362,leads?.698:.859);
  const w=between(t,leads?.047:.266,1,leads?.244:.293);
  const [smile,sorrow,surprise]=expression(line[leads?5:6],u,w);
  return {smile,sorrow,surprise};
}

// Keep the axis between the actors. Cross-cut on a turn, but stay in
// front of the set. The two-shot widens only as far as a phone requires.
export function variantFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  const line=variantDialogue(p);
  if(line)return exchangeAngle(p.scene.id,p.beat.id,line,t,lens,aspect);
}
// Camera-only entry point for the garden. No actor rigs or theatre
// renderer are required to reconstruct a saved playhead position.
export function exchangeAngle(sceneId:string,beatId:string,line:Exchange,t:number,lens:Lens,aspect:number):Frame{
  const [x,z,y]=position(sceneId,beatId,line[0],t),[bx,bz,by]=position(sceneId,beatId,line[1],t);
  const side=bx>x?1:-1,u=ease(t,.036,.979);
  // Clear the tall silk lantern at Xiangyun's end of the tea table.
  const shoulder=line[0]==='xiangyun'?.372:0;
  if(lens==='portrait'){
    // Ease back on the turn. A lateral move would put Baoyu's head
    // directly between the lens and his sister as they cross the gate.
    const shift=line[2]==='gate'?ease(t,.348,.753):0;
    return compose([x+side*(.802+shoulder+.071*u-.474*shift),y+.018+.066*u+.148*shift,z+1.516-.105*u+.539*shift],
      [x+side*(.059+.137*shift),y-.106-.093*shift,z],28);
  }
  if(lens==='director'&&beatId==='if-tea-hear'){
    // Look across the brush pot. The tips fall below Xiangyun's wrist
    // and the painted lotus stays to the left of her hair as she turns.
    return compose([x-1.915+.156*u,y+.464-.058*u,z+1.602-.14*u],
      [x-.149-.044*u,y-.127,z+.025],29.7);
  }
  if(lens==='director'&&(line[2]==='across'||line[2]==='reverse')){
    const sign=line[2]==='across'?1:-1;
    const near=.078*sign*(1-2*u);
    const lot=sceneId==='original80.063.flower-lots'?.059:0;
    return compose([x+side*(1.052+shoulder+near),y+.092*sign-.058*u,z+1.745+.075*sign-.14*u],
      [x+side*(.149+.044*u),y-.127-lot,z+.025],29.7);
  }
  const mid=(x+bx)/2,mz=(z+bz)/2,eyes=(y+by)/2,width=Math.abs(x-bx);
  const phone=1-ease(aspect,.425,.854);
  const wide=lens==='wide';
  const gap=Math.max(0,width-.916);
  const dist=(2.50+1.28*gap+phone*(.645+.633*gap))*Math.max(1,.47/Math.max(.36,aspect));
  if(wide)return compose([mid+side*(.23-.309*u),2.013,dist+1.488],[mid,.924,mz],35);
  // As Fengjie turns to the door, keep the commanding hand in frame.
  const pan=line[3]==='order'?phone*ease(t,.071,.377):0;
  return pair(line,mid+.142*pan,mz,eyes,dist+.232*pan,side,u);
}
function pair(line:Exchange,mid:number,z:number,h:number,d:number,side:number,t:number){
  const bias=side*(.172+.294*t);
  switch(line[2]){
    case 'gate':return compose([mid+.211-.442*t,h+.021+.598*t,z+d+.219+.736*t],[mid,h-.193-.245*t,z-.14*t],34);
    case 'high':return compose([mid+.364-.521*t,h+.189+1.129*t,z+d+.194],[mid,h-.19-.17*t,z+.148],33);
    case 'lower':return compose([mid+bias,h-(line[3]==='decline'?.17:.308)+.362*t,z+d+.32-.13*t],[mid,h-.319+.14*t,z+.058],32);
    case 'pull':return compose([mid+bias,h+.094+.095*t,z+d-.126+.925*t],[mid,h-.162-.184*t,z],32);
    case 'push':return compose([mid+bias,h+.111-.128*t,z+d+.54-.618*t],[mid-.036*side,h-.218+.08*t,z+.041],31);
    default:return compose([mid+side*(.456-.679*t),h+.093-.112*t,z+d+.279-.318*t],[mid,h-.17,z],32);
  }
}
