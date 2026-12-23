import {Vector3,type Mesh} from 'three';
import {actorMark,type Performance} from './director';
import {morph,reach,type Rig} from './rig';
import {between,ease,mix,type XYZ} from './staging';

type Room='bare'|'couch'|'screen-door'|'chair'|'side-table';
// Each entry is an onstage moment, not an inventory of things mentioned
// in the dialogue. In particular no paper figure, soup, or burial clothes.
const rooms:Record<string,Room>={
  'original80.030.dismissal/wave-away':'couch',
  'original80.030.dismissal/whisper':'couch',
  'original80.030.dismissal/send-away':'bare',
  'original80.032.well-news/tidings':'bare',
  'original80.032.consolation/account':'bare',
  'original80.032.consolation/offer-clothes':'bare',
  'original80.033.distracted/dazed':'screen-door',
  'original80.033.accusation/halt':'bare',
  'original80.033.accusation/aside-charge':'bare',
  'original80.033.intercede/stop-blow':'chair',
  'original80.033.intercede/rebuke':'bare',
  'original80.033.second-gate/ask-page':'bare',
  'original80.080.shelter/keep-her':'bare',
  'original80.080.shelter/consent':'bare',
  'cheng120.103.companion/recall':'side-table',
  'cheng120.103.companion/suspicion':'side-table',
  'cheng120.110.mourning/plea':'bare',
  'cheng120.111.loss/grief':'bare',
  'cheng120.111.loss/arrangements':'bare',
};
export const householdRoom=(p:Performance):Room|undefined=>rooms[p.id];
export const rail={x:.268,top:.702,front:.197};
type Side='left'|'right';

function expression(rig:Rig,name:string,value:number){
  for(const mesh of [rig.face,rig.brows,rig.lashes] as Mesh[]){
    const i=mesh?.morphTargetDictionary?.[name];
    if(i!==undefined)morph(mesh,name,Math.max(mesh.morphTargetInfluences?.[i]??0,value));
  }
}

export function chairHand(p:Performance,side:Side,t:number){
  const m=actorMark(p,p.visible.find(a=>a.id==='jiazheng')!,t);
  const x=side==='right'?rail.x:-rail.x,z=rail.front-.033;
  return new Vector3(m.x+x*Math.cos(m.yaw)+z*Math.sin(m.yaw),rail.top+.055,
    m.z+z*Math.cos(m.yaw)-x*Math.sin(m.yaw));
}

// 110 p2 starts after Fengjie has drawn Yuanyang up. In 111 p4 Xiren
// steadies Baoyu before he cries. Both sides share the same timed grip.
function support(rig:Rig,id:string,t:number,mourning:boolean){
  const receiver=id===(mourning?'yuanyang':'baoyu');
  const hold=mourning?1-ease(t,.104,.293):ease(t,.091,.297);
  const x=mourning?.003:.043,y=mourning?1.113-.056*ease(t,.026,.315):
    1.051+.039*ease(t,.143,.389)-.085*ease(t,.54,.877);
  const z=mourning?.185:.151;
  const side:Side=mourning?(receiver?'left':'right'):'left';
  const point=new Vector3(x+(receiver?-.012:.012)*(mourning?1:-1),y+(receiver?.017:-.017),z);
  reach(rig,side,point,hold);
  morph(rig[side+'Hand'],'grasp',mix(.25,receiver?.32:.55,hold));
  if(!mourning&&id==='xiren'){
    // Her other fingertips meet the far side of the wide sleeve. The
    // elbow drops less than the hand when Baoyu bows his head.
    const cuff=y+.155+.047*ease(t,.54,.877)-.005*between(t,.288,.694,.082);
    reach(rig,'right',new Vector3(x+.068,cuff,z-.164),hold);
    morph(rig.rightHand,'grasp',.34);
  }
}

// These are staged gestures. Keep all targets in the actor's own frame
// except for an actual contact with another actor or the chair.
export function householdAct(rig:Rig,p:Performance,id:string,t:number){
  if(!householdRoom(p))return;
  function hand(side:Side,local:XYZ,amount:number,curl=.19){
    if(amount<=0)return;
    reach(rig,side,rig.body.localToWorld(new Vector3(...local)),amount);
    morph(rig[side+'Hand'],'grasp',mix(.26,curl,amount));
  }
  function tears(side:Side,amount:number){
    const sign=side==='left'?-1:1;
    const eye=rig[side+'Eye'].getWorldPosition(new Vector3());
    const point=rig.body.worldToLocal(eye);
    hand(side,[point.x+sign*.051,point.y-.044,point.z+.047],amount,.35);
  }
  switch(p.id){
    case 'original80.030.dismissal/wave-away':
    case 'original80.030.dismissal/whisper':{
      if(id!=='jinchuan')break;
      const first=p.beat.id==='wave-away';
      const wake=first?between(t,.093,.831,.21):ease(t,.57,.88);
      expression(rig,'blink',.96*(1-wake));
      if(first){
        const lift=between(t,.217,.819,.169),wave=Math.sin(6.6*Math.PI*(t-.251));
        hand('left',[-.176+.083*wave,1.361+.019*wave,.295-.028*wave],lift,.115);
        rig.leftHand.rotation.y+=lift*(.875+.33*wave);
        expression(rig,'smile',.463*between(t,.166,.738,.158));
      }
      break;
    }
    case 'original80.032.well-news/tidings':
      if(id==='xiren'){
        expression(rig,'surprise',.55*between(t,.016,.502,.145));
        expression(rig,'sorrow',.49*ease(t,.41,.75));
        tears('left',between(t,.52,1,.198));
      }
      break;
    case 'original80.032.consolation/account':
    case 'original80.032.consolation/offer-clothes':{
      const offer=p.beat.id==='offer-clothes';
      if(id==='wangfuren'){
        expression(rig,'sorrow',.44);
        tears('left',offer?between(t,.066,.562,.178):1-ease(t,.12,.437));
      }
      if(offer&&id==='baochai'){
        // 032 p8: she offers her own clothing and leaves to fetch it.
        hand('right',[.064,1.181,.105],between(t,.111,.634,.162),.225);
        expression(rig,'smile',.364*between(t,.331,.769,.124));
      }
      break;
    }
    case 'original80.033.distracted/dazed':
      if(id==='baoyu'){
        // With his arms hanging loose, a short IK target would instead
        // force both elbows out. Let the sleeves fall with their own length.
        for(const side of ['left','right'] as const){
          const sign=side==='left'?-1:1;
          rig[side+'Arm'].rotation.set(-.026,0,sign*.107);
          rig[side+'Forearm'].rotation.set(-.093,0,-sign*.038);
          morph(rig[side+'Hand'],'grasp',.206);
        }
        expression(rig,'sorrow',.316);
        expression(rig,'surprise',.43*between(t,.056,.41,.121));
      }
      break;
    case 'original80.033.intercede/stop-blow':
      if(id==='jiazheng'){
        for(const side of ['left','right'] as const)reach(rig,side,chairHand(p,side,t),1);
        expression(rig,'sorrow',.52*ease(t,.06,.53));
        tears('left',between(t,.345,.984,.244));
      }
      break;
    case 'original80.080.shelter/keep-her':
      if(id==='baochai'){
        hand('left',[-.163,1.056,.32],between(t,.085,.491,.142));
        hand('right',[.091,1.153,.145],between(t,.44,.989,.175));
        expression(rig,'smile',.242*between(t,.07,.751));
      }
      break;
    case 'original80.080.shelter/consent':
    case 'cheng120.110.mourning/plea':{
      const mourning=p.beat.id==='plea';
      if(id===(mourning?'yuanyang':'xiangling')){
        const fold=between(t,mourning?.203:.042,1,.194);
        const y=1.152+.05*between(t,.431,.79,.143);
        hand('left',[-.018,y,.253],fold,.38);
        hand('right',[.02,y+.021,.228],fold,.51);
        expression(rig,'sorrow',.514);
      }
      if(mourning)support(rig,id,t,true);
      break;
    }
    case 'cheng120.111.loss/grief':
      support(rig,id,t,false);
      if(id==='baoyu'){
        const grief=ease(t,.46,.733);
        expression(rig,'surprise',.673*(1-grief));
        expression(rig,'sorrow',.553*grief);
        expression(rig,'blink',.733*between(t,.519,.932,.121));
        tears('right',ease(t,.479,.758));
      }else expression(rig,'sorrow',.34);
      break;
  }
}
