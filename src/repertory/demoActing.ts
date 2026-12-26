import {MathUtils, Matrix4, Quaternion, Vector3} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {lineActing,listenAtLatch} from './demoInflection';
import {morph,reach,type Rig} from './rig';
import {between,clamp,ease,type XYZ} from './staging';
import {placeWrist} from './visitBambooHands';

type Side='left'|'right';
// Wrist targets use the actor's shoulder height. The next two vectors are
// the direction of the middle finger and the surface normal of the palm.
type Hand=[wrist:XYZ,fingers:XYZ,palm:XYZ,curl:number];
type Part={
  lean:number;twist:number;tilt:number;chin:number;
  rhythm:number;blink:number;leading:Side;
  left:Hand;right:Hand;accent:Hand;
};

const parts:Record<string,Part>={
  daiyu:{
    lean:.013,twist:-.042,tilt:-.046,chin:.032,rhythm:4.17,blink:1.32,leading:'right',
    left:[[-.063,-.316,.169],[.96,-.1,.28],[.17,.51,-1],.289],
    right:[[.063,-.233,.233],[-.96,-.24,.14],[-.16,-.67,-1],.327],
    accent:[[.113,-.157,.206],[-.65,.74,.16],[-.45,.22,-1],.22],
  },
  qingwen:{
    lean:.009,twist:.096,tilt:.016,chin:-.013,rhythm:3.31,blink:2.32,leading:'right',
    left:[[-.038,-.307,.179],[.96,-.12,.22],[.19,-.23,-1],.391],
    right:[[.069,-.217,.248],[-.94,-.24,.12],[-.18,-.59,-1],.348],
    accent:[[.155,-.154,.282],[-.59,.37,.71],[-.53,.73,-.44],.196],
  },
  baochai:{
    lean:-.003,twist:-.032,tilt:.022,chin:-.016,rhythm:4.88,blink:2.83,leading:'right',
    left:[[-.10,-.316,.206],[.97,-.15,.31],[.23,.16,-1],.295],
    right:[[.073,-.243,.26],[-.95,-.31,.19],[-.27,-.41,-1],.252],
    accent:[[.143,-.203,.292],[-.78,.26,.61],[-.35,.69,-.54],.165],
  },
  xiaohong:{
    lean:.019,twist:.038,tilt:.041,chin:.018,rhythm:3.62,blink:1.73,leading:'right',
    left:[[-.093,-.275,.193],[.92,-.08,.40],[.12,.47,-1],.408],
    right:[[.083,-.203,.261],[-.95,-.31,.18],[-.16,-.32,-1],.385],
    accent:[[.164,-.185,.295],[-.72,.44,.54],[-.59,.65,-.39],.203],
  },
  zhuier:{
    lean:.025,twist:-.068,tilt:-.037,chin:-.038,rhythm:3.79,blink:2.09,leading:'right',
    left:[[-.154,-.356,.172],[.66,-.68,.32],[.73,.12,-.79],.336],
    right:[[.112,-.284,.213],[-.92,-.29,.32],[-.23,-.37,-.95],.305],
    accent:[[.184,-.145,.269],[-.54,.58,.61],[-.63,.77,-.12],.169],
  },
  baoyu:{
    lean:.017,twist:.045,tilt:-.013,chin:-.017,rhythm:4.28,blink:1.97,leading:'right',
    left:[[-.114,-.365,.203],[.88,-.36,.36],[.15,-.33,-1],.353],
    right:[[.106,-.277,.278],[-.89,-.31,.18],[-.27,-.23,-1],.34],
    accent:[[.192,-.167,.337],[-.44,.21,.87],[-.67,.87,-.1],.156],
  },
};

type Acting={
  voice:number;gesture:number;stride:number;fan:boolean;
  smile:number;surprise:number;sorrow:number;
};

// The particles and ripples already share this pause-aware clock. Start
// counting from the last frame of a line. Reset on every rewind.
export function idleClock(){
  let finish:number|undefined;
  return (t:number,ambient:number|undefined,still:boolean)=>{
    if(still||t<1||ambient===undefined){
      finish=undefined;
      return 0;
    }
    if(finish===undefined||ambient<finish)finish=ambient;
    return (ambient-finish)/.128;
  };
}

// A reused shot can carry an audible reply, an inner thought, or narration.
// Only the speaker for this particular line should move their mouth.
export function demoSpeech(p:Performance,a:RepertoryActor,t:number){
  if(p.demoVoice===undefined)return;
  if(p.demoVoice!==a.id)return {voice:0,gesture:0,release:0};
  const voice=between(t,.039,.975,.086);
  const gesture=between(t,.107,.89,.246);
  return {voice,gesture,release:gesture};
}

// Height and forward offset of the eye midpoints on the six shipped GLBs.
// These anchors let each actor look at their partner without depending on
// which React child happened to receive the current frame first.
const pupils:Record<string,[height:number,depth:number]>={
  daiyu:[1.441,.087],baoyu:[1.546,.107],baochai:[1.487,.091],
  qingwen:[1.412,.076],xiaohong:[1.386,.079],zhuier:[1.324,.077],
};
function exchange(rig:Rig,p:Performance,a:RepertoryActor,t:number){
  if(!p.demoBlocking||p.visible.length!==2)return;
  const other=p.visible.find(actor=>actor.id!==a.id);
  if(!other||!pupils[other.id])return;
  const mark=p.demoBlocking(other,t);
  if(!mark)return;
  const [height,depth]=pupils[other.id];
  const point=new Vector3(mark.x+depth*Math.sin(mark.yaw),height,mark.z+depth*Math.cos(mark.yaw));
  const aim=rig.eyes.worldToLocal(point.clone());
  if(aim.z<.225)return;
  const down=aim.y-rig.leftEye.position.y;
  // Daiyu first looks up, then turns her head. Let a silence return the
  // eyes to the actor's own mark before the cut.
  const delay=a.id==='daiyu'?.225:.049;
  const turn=between(t,delay+.07,1.08,.24);
  const look=between(t,delay,1.01,.145);
  rig.head.rotation.y+=MathUtils.clamp(Math.atan2(aim.x,aim.z),-.375,.375)*turn*.72;
  rig.head.rotation.x-=MathUtils.clamp(Math.atan2(down,Math.hypot(aim.x,aim.z)),-.21,.21)*turn*.63;
  rig.eyes.worldToLocal(point);
  const delta=new Vector3();
  for(const eye of [rig.leftEye,rig.rightEye]){
    const {x,y,z}=delta.copy(point).sub(eye.position);
    const yaw=MathUtils.clamp(Math.atan2(x,z),-.202,.202);
    const pitch=MathUtils.clamp(Math.atan2(-y,Math.hypot(x,z)),-.155,.227);
    eye.rotation.y=MathUtils.lerp(eye.rotation.y,yaw,look);
    eye.rotation.x=MathUtils.lerp(eye.rotation.x,pitch,look);
  }
}

// The original fan, gate and sash solves use a forearm-space grip. Do not
// pre-bend that wrist or move its hinge out of the director's contact frame.
function grip(p:Performance,id:string,side:Side,fan:boolean){
  const b=p.beat.id;
  if(fan&&side==='right')return true;
  if(id==='baoyu'&&p.scene.id.endsWith('027.burial'))return true;
  if(p.set==='gate'&&!p.demoBlocking){
    if(id==='daiyu'&&side==='left'&&['call-1','laughter','if-stay'].includes(b))return true;
    if(id==='qingwen'&&p.scene.id.endsWith('closed-door')){
      if(b==='if-unbolt')return true;
      if(b.startsWith('if-'))return b!=='if-face'&&side==='right';
      return b==='call-2'&&side==='right'&&listenAtLatch(p.demoLine);
    }
  }
  if(p.set==='pavilion'){
    if(b==='if-hail')return id==='baochai'&&side==='left';
    if(b==='if-peek')return id==='xiaohong'||id==='zhuier'&&side==='left';
    if(b==='if-wonder')return side===(id==='xiaohong'?'left':'right');
    if(b==='if-pause')return id==='xiaohong';
    if(b==='open'||b==='hear')return id==='xiaohong'&&side==='left'||id==='zhuier'&&side==='right';
  }
  return false;
}

const support:Hand=[[.156,-.266,.176],[-.7,-.67,.15],[-.21,-.2,-1],.346];
function hand(rig:Rig,side:Side,part:Part,weight:number,accent:number,breath:number,hold:boolean,clear:boolean,release:number){
  const sign=side==='left'?-1:1;
  const arm=rig[side+'Arm'];
  const [wrist,tip,normal,curl]=clear?support:part[side];
  const [lift,ray,open,loose]=part.accent;
  const blend=(from:XYZ,to:XYZ)=>new Vector3(...from).lerp(new Vector3(...to),accent);
  const position=blend(wrist,lift);
  // Clear the opposite set of fingers before unfolding the arms to walk.
  const sweep=Math.sin(Math.PI*accent)+Math.sin(Math.PI*weight);
  position.x+=sign*.044*sweep;
  position.y+=arm.position.y+.004*breath;
  const forward=blend(tip,ray).normalize();
  if(hold&&release<1){
    const target=position.clone();
    if(side==='right'&&part===parts.qingwen)target.x=.208;
    if(side==='left'&&(part===parts.xiaohong||part===parts.daiyu||part===parts.qingwen))target.x=-.146;
    reach(rig,side,rig.body.localToWorld(target.addScaledVector(forward,.065)),weight);
  }
  if(!hold||release>0){
    // The GLB's fingers point down -Y and the palm faces -Z. Keep the
    // knuckles and fingernails on the outside as a sleeve turns over.
    const y=forward.negate();
    const z=blend(normal,open).projectOnPlane(y).normalize().negate();
    const x=new Vector3().crossVectors(y,z);
    const rotation=rig.body.getWorldQuaternion(new Quaternion())
      .multiply(new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)));
    placeWrist(rig,side,rig.body.localToWorld(position),new Vector3(sign*.37,-1,-.27),rotation,hold?release:weight);
  }
  morph(rig[side+'Hand'],'grasp',MathUtils.lerp(.235,MathUtils.lerp(curl,loose,accent),weight));
}

/** Absolute score time, including every glance and blink. Seeking to an
 * earlier line and replaying it must reproduce both wrists and all morphs. */
export function demoActing(rig:Rig,p:Performance,a:RepertoryActor,t:number,still:boolean,act:Acting,idle=0){
  const part=parts[a.id];
  if(!part)return;
  const time=t*p.beat.durationMs*.001+idle;
  const breath=still?0:Math.sin(time*1.89+part.blink);
  const beat=p.beat.id;
  const reaction=lineActing(p.demoLine,a.id,p.demoVoice,t);
  const listening=p.demoVoice?p.demoVoice!==a.id:a.cue==='listen'||a.cue==='observe';
  const listen=listening?between(t,.068,.953,.237):0;
  const address=between(t,.118,.907,.219);
  const anxious=a.id==='xiaohong'||a.id==='zhuier';
  const turn=a.cue==='turn'?1:0;
  const weight=1-clamp(Math.abs(act.stride))*(a.id==='daiyu'?.46:a.id==='baochai'?.64:.91);
  const gate=p.set==='gate'&&p.scene.id.endsWith('closed-door')&&!p.demoBlocking;
  const gated=gate&&a.id==='qingwen';
  const defiant=gated&&beat==='reply-2'?between(t,.03,.82,.18):0;
  // Turn the listening ear to the wood, retaining the line of sight at
  // the door. The hand follows its own independent bolt or knock solve.
  const listenAtDoor=!gate?0:beat==='if-stay'?-.32-.105*between(t,.21,.91,.24):
    beat==='if-own'?-.41+.117*ease(t,.36,.81):
    beat==='if-voice'||beat==='if-listen'?.181*ease(t,.34,.69):0;
  const startled=gated&&beat==='call-1'&&p.demoLine!=='sleep'?1-ease(t,.084,.421):0;
  const emphasis=still?0:Math.sin(time*4.16+part.blink)*.008*act.voice;
  const accent=gated?(beat==='call-1'?.34*act.gesture:beat==='reply-2'?.78*defiant:0):
    Math.max(a.cue==='gesture'?address:0,act.gesture*.72*reaction.accentScale);
  const anticipation=between(t,.071,.301,.081)-.58*between(t,.584,.853,.084);
  const wait=idle%(part.rhythm*1.64);
  const refocus=.048*between(wait,.31,1.09,.148)-.032*between(wait,2.71,4.27,.138);
  const glance=(anxious?.082:.044)*anticipation*(.39+listen+.63*turn+.19*act.gesture)+refocus;
  const blinkTime=(time+part.rhythm-part.blink)%part.rhythm;
  const close=ease(blinkTime,0,.075)*(1-ease(blinkTime,.094,.224));
  const crying=beat==='laughter'&&a.id==='daiyu'?ease(t,.731,.872):0;
  const sorrow=clamp(Math.max(reaction.sorrow,act.sorrow-.23*defiant+.054*listen*(1-act.smile)));
  const smile=Math.max(reaction.smile,act.smile*(.83+.17*address));
  const surprise=Math.max(reaction.surprise,act.surprise*(1-.82*smile));
  const blink=Math.max(reaction.blink,.884*crying,still?0:close,.102*sorrow);
  // Vary the syllable length, with a return almost to closure between
  // phrases. Motion ends with the active speech window.
  const syllable=time*10.92+part.blink+.51*Math.sin(4.71*time+.84*part.blink);
  const articulation=.013+.171*Math.sin(syllable)**2*(.79+.21*Math.sin(6.94*time));
  const jaw=still?0:act.voice*articulation;
  const round=still?0:act.voice*(.066+.774*Math.sin(syllable*.48+.36)**4);
  morph(rig.face,'round',round);
  for(const mesh of [rig.face,rig.lashes,rig.brows]){
    morph(mesh,'blink',blink);
    morph(mesh,'speak',jaw);
    morph(mesh,'smile',smile);
    morph(mesh,'sorrow',Math.min(.785,sorrow));
    morph(mesh,'surprise',surprise*(1-blink));
  }
  const uncertain=anxious?.23:gated?.316:.134;
  const questioning=uncertain*(.75*listen+.50*act.voice)+.28*defiant;
  morph(rig.brows,'question',Math.max(questioning,reaction.brow)*(1-surprise)*(1-.7*blink));
  const twist=part.twist*weight+.048*anticipation*turn;
  rig.body.rotation.y+=twist;
  rig.body.rotation.x+=part.lean+.009*listen+.004*breath;
  rig.body.rotation.z+=.021*startled;
  rig.head.rotation.y+=listenAtDoor-twist*.77-.361*startled+.34*refocus;
  rig.head.rotation.z+=part.tilt+.018*anticipation*(listen+act.gesture);
  rig.head.rotation.x+=part.chin+.032*sorrow-.032*act.surprise+.018*listen+emphasis-.047*defiant;
  for(const eye of [rig.leftEye,rig.rightEye]){
    eye.rotation.y=MathUtils.clamp(eye.rotation.y+glance-.33*listenAtDoor-.09*startled,-.196,.196);
    eye.rotation.x=MathUtils.clamp(eye.rotation.x+.08*sorrow-.022*act.surprise-.29*part.chin,-.115,.183);
  }
  exchange(rig,p,a,t);
  rig.head.rotation.y+=reaction.turn;
  rig.head.rotation.x+=reaction.pitch;
  rig.head.rotation.z+=reaction.tilt;
  for(const eye of [rig.leftEye,rig.rightEye]){
    eye.rotation.y=MathUtils.clamp(eye.rotation.y+reaction.glance,-.208,.208);
    eye.rotation.x=MathUtils.clamp(eye.rotation.x+reaction.down,-.163,.227);
  }
  for(const side of ['left','right'] as const){
    const hold=grip(p,a.id,side,act.fan);
    const clear=side==='right'&&(a.id==='daiyu'&&(beat==='call-1'||beat==='if-stay')||
      a.id==='xiaohong'&&['open','hear','if-wonder'].includes(beat));
    const release=gated&&beat==='if-unbolt'?ease(t,.789,.984):0;
    hand(rig,side,part,weight,side===part.leading&&!hold&&!clear?accent:0,breath,hold,clear,release);
  }
}
