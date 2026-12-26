import {Vector3} from 'three';
import type {Performance} from './director';
import {between,ease,type XYZ} from './staging';
import {morph,reach,type Rig} from './rig';
import {lanternGate,moonFeast,passingSprig,roundTable} from './festival';

function hand(rig:Rig,side:'left'|'right',target:XYZ,grasp=.24,weight=1){
  reach(rig,side,new Vector3(...target),weight);
  morph(rig[side+'Hand'],'grasp',grasp);
}

export const leadGesture=(guide:boolean,t:number)=>guide?between(t,.317,.873,.243):between(t,.064,.878,.272);

export function festivalAct(rig:Rig,p:Performance,id:string,t:number,fitted=false){
  const code=p.scene.id,b=p.beat.id;
  if(code===lanternGate&&b==='lead'){
    if(fitted)return;
    if(id==='baoyu'){
      const bow=leadGesture(true,t);
      rig.body.rotation.x+=.121*bow;
      hand(rig,'right',[-.246,1.156-.078*bow,.011],.489,bow);
      hand(rig,'left',[-.214,1.214-.078*bow,.023],.219,bow);
    }else{
      const indicate=leadGesture(false,t);
      hand(rig,'right',[.146,1.184,-.287],.113,indicate);
    }
    return;
  }
  if(!moonFeast(code))return;
  const elder=id==='jiamu',left=id==='jiashe'||id==='wangfuren';
  const ordinary=code===roundTable,tall=ordinary&&!elder;
  const listen=b==='listen'?between(t,.062,1,.277):0;
  const moved=b==='tears'?ease(t,elder?.161:left?.482:.584,elder?.682:.921):0;
  const close=b==='tears'&&elder?between(t,.444,.614,.067):0;
  const smile=b==='call'?.141*between(t,.02,.532,.203):b==='sprig'?.335*between(t,.213,.984,.263):.391*listen;
  rig.head.rotation.z+=(left?-.06:.053)*listen+(elder?-.107:left?-.042:.049)*moved;
  for(const mesh of [rig.face,rig.brows,rig.lashes]){
    morph(mesh,'smile',smile);
    morph(mesh,'sorrow',b==='half'&&elder?.254*ease(t,.28,.91):moved*(elder?.692:.326));
    if(close>.005)morph(mesh,'blink',close);
  }

  // The table is higher than the lap. Set resting hands on either side
  // of the body before adding speech, then replace only the active hand.
  for(const side of ['left','right'] as const){
    const h=rig.body.localToWorld(new Vector3(side==='left'?-.126:.126,
      rig.leftArm.position.y-(tall?.215:.133),.334));
    hand(rig,side,h.toArray(),.28);
  }
  if(b==='sprig'){
    const {point:[x,y,z],release,grip}=passingSprig(t);
    if(elder)hand(rig,'left',[x+.047,y,z],.189+.732*release,release);
    if(left)hand(rig,'right',[x-.047,y,z],.199+.719*grip,grip);
  }else if(elder){
    if(b==='request')hand(rig,'left',[-.312,1.083,-.081],.151,between(t,.198,.931,.331));
    if(b==='call')hand(rig,'right',[.421,.96,-.177],.134,between(t,.471,.952,.179));
    if(b==='slower'){
      const point=ease(t,.397,.667);
      hand(rig,'left',[-.071-.313*point,.858+.159*point,-.041-.06*point],.133,between(t,.089,.974,.221));
    }
  }
}
