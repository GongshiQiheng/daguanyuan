import {Vector3} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {morph,reach,type Rig} from './rig';
import {between,compose,ease,forward,type Frame,type Lens,type PoseMark} from './staging';
import {variantFrame,variantMark,variantMood} from './variantStage';
import {variantGesture} from './variantMotion';

// These are choreographies for the fictional continuations only. A saved
// scene or another chapter may reuse a cue without inheriting the action.
const pavilion='original80.027.butterflies',bamboo='original80.048.rhyme';
function beat(p:Performance){
  const b=p.beat.id;
  if(p.scene.id===pavilion){
    switch(b){
      case 'if-hail':case 'if-peek':case 'if-leave':
      case 'if-back':case 'if-wonder':case 'if-pause':return b;
    }
  }else if(p.scene.id===bamboo){
    switch(b){
      case 'if-ask':case 'if-rest':case 'if-breathe':
      case 'if-rhyme':case 'if-search':case 'if-verse':return b;
    }
  }
}

// The shutter is hinged at the top. Leave the lower rail just above
// the girls' sightline and keep Baochai clear of its outward sweep.
const halfOpen=.744;
export function altWindow(p:Performance,t:number){
  switch(beat(p)){
    case 'if-hail':case 'if-back':case 'if-wonder':case 'if-pause':return 0;
    case 'if-peek':return halfOpen*ease(t,.451,.616);
    case 'if-leave':return halfOpen;
    case 'if-ask':case 'if-rest':case 'if-breathe':
    case 'if-rhyme':case 'if-search':case 'if-verse':return 1;
  }
}

// The fan is round. Lower it by the handle instead of folding its leaf.
export function altFan(p:Performance,t:number){
  switch(beat(p)){
    case 'if-hail':return ease(t,.051,.34);
    case 'if-back':return ease(t,.065,.286);
    case 'if-peek':case 'if-leave':return 1;
  }
}

export function altMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const duet=variantMark(p,a,t);
  if(duet)return duet;
  const id=a.id;
  switch(beat(p)){
    case 'if-hail':{
      if(id!=='baochai')return;
      const retreat=ease(t,.033,.38);
      return forward(-.35-.27*retreat,.65+.87*retreat,2.04+.52*retreat,
        between(t,.027,.396,.095),.31*(1-retreat)+.086*between(t,.395,.84),.05+.117*between(t,.532,.805));
    }
    case 'if-peek':{
      const near=ease(t,.132,.356),lift=ease(t,.404,.652),look=ease(t,.621,.871);
      if(id==='baochai')return forward(-.62,1.52,2.56,0,.092*look,.05+.074*between(t,.64,.93));
      if(id==='xiaohong')return forward(.419-.039*near,-.725+.418*near-.032*look,
        -1.19+.849*near-.093*look,between(t,.128,.363,.068),-.105-.039*look,
        .237+.097*near-.429*lift+.108*look-.166*between(t,.036,.244));
      if(id==='zhuier')return forward(-.45-.066*near+.073*look,-.756-.073*near+.213*look,1.225-.71*lift-.568*look,
        between(t,.615,.872,.071),.147-.203*lift,.213-.339*lift+.098*look-.247*between(t,.028,.312));
      return;
    }
    case 'if-leave':{
      if(id!=='baochai')return;
      const go=ease(t,.316,.968),turn=ease(t,.232,.452);
      return forward(-.62+2.667*go,1.52+.183*Math.sin(go*Math.PI),2.56-.977*turn,
        between(t,.311,.987,.142),-.128*turn+.158*between(t,.146,.49),.05+.244*between(t,.036,.291,.123));
    }
    case 'if-back':{
      if(id!=='baochai')return;
      const back=ease(t,.014,.47),leave=ease(t,.411,.98),turn=ease(t,.321,.59);
      return forward(-.35-.831*back-.918*leave,.65+.706*back-.093*leave,2.04-3.482*turn,
        .69*between(t,.013,.492)+.95*between(t,.463,.991),.31*(1-turn)-.279*between(t,.293,.635),
        .05+.122*between(t,.079,.521));
    }
    case 'if-wonder':{
      const listen=between(t,.05,.631,.216),exchange=ease(t,.514,.779);
      if(id==='xiaohong')return forward(.419,-.725,-1.19-.326*listen-.568*exchange,0,
        -.105-.257*listen+.209*exchange,.237-.18*listen-.126*exchange);
      if(id==='zhuier')return forward(-.45,-.756,1.225+.31*listen+.645*exchange,0,
        .147+.121*listen-.363*exchange,.213-.236*listen-.259*exchange);
      return;
    }
    case 'if-pause':{
      const away=ease(t,.341,.826);
      if(id==='xiaohong')return forward(.419+.22*away,-.725-.369*away,-1.758-1.897*away,
        between(t,.421,.862),.104-.326*between(t,.292,.681),.111+.082*away);
      if(id==='zhuier')return forward(-.45,-.756,1.87+.273*away,0,-.216+.147*away,
        -.046+.173*between(t,.26,.672)+.079*away);
      return;
    }
    case 'if-ask':{
      if(id!=='xiangling')return;
      const near=ease(t,.075,.419);
      return forward(.543-.16*near,1.04-.316*near,-1.936-.622*near,
        between(t,.079,.424),-.229+.179*near,.06*between(t,.105,.348)-.075*near);
    }
    case 'if-rest':case 'if-rhyme':{
      if(id!=='tanchun')return;
      const offer=between(t,.093,.904,.235);
      return forward(-.446+.069*offer,-.612+.09*offer,.625-.17*offer,0,.13-.053*offer,
        .081+.093*between(t,.226,.49)-.084*between(t,.562,.873));
    }
    case 'if-breathe':{
      if(id!=='xiangling')return;
      const step=ease(t,.088,.402),rest=ease(t,.633,.873);
      return forward(.383+.162*step,.724+.731*step,-2.558+.667*step,between(t,.095,.418),
        -.05+.313*step-.195*rest,-.075-.095*between(t,.326,.697)+.218*rest);
    }
    case 'if-search':{
      if(id!=='xiangling')return;
      const out=ease(t,.03,.473),turn=ease(t,.38,.604),back=ease(t,.548,.974);
      return forward(.543-1.693*out+1.869*back,1.04+.474*out+.189*Math.sin(turn*Math.PI)+.026*back,
        -1.936+.73*ease(t,.02,.221)+2.398*turn,between(t,.022,.477)+between(t,.545,.981),
        -.229+.269*out+.172*between(t,.326,.632),-.321*between(t,.073,.476)+.317*between(t,.491,.924));
    }
    case 'if-verse':{
      if(id!=='xiangling')return;
      const turn=ease(t,.047,.325),step=ease(t,.225,.538);
      return forward(.719-.331*step,1.54-.636*step,1.192+2.489*turn,between(t,.214,.545,.093),
        .04-.136*between(t,.124,.361),.132*between(t,.218,.481)+.094*between(t,.717,.968));
    }
  }
}

export function altFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  const duet=variantFrame(p,t,lens,aspect);
  if(duet)return duet;
  const b=beat(p);
  if(!b)return;
  const wide=lens==='wide',narrow=aspect<.72;
  // Baochai carries the lowered fan on her right. Leave it space when
  // her shoulder turns parallel to the bridge on a tall screen.
  const fanSpace=ease(1.38-aspect,0,.81);
  const move=ease(t,.048,.932);
  switch(b){
    case 'if-hail':return wide?compose([2.78,1.58,.484],[-.412,1.04,.741+.713*ease(t,.033,.38)],38):
      compose([1.53-.305*move+.404*fanSpace,1.486,.233+.252*move],
        [-.35-.253*move,1.241,.65+.87*ease(t,.033,.38)-.303*fanSpace],32);
    case 'if-peek':
      if(wide)return compose([1.024,1.286,-3.861],[.022,1.152,-.45],38);
      if(t<.281)return compose([-.11,1.461,narrow?-3.41:-2.66],[.003,1.231,-.603],34);
      if(t<.581)return compose([-.236,1.318,-1.584+.146*move],[.224,1.182,-.129],33);
      // Reverse through the opening only after there is space to see
      // both faces below the rising rail.
      return compose([.421,.967,narrow?2.71:2.24],[-.026,1.259,-.401],29);
    case 'if-leave':{
      // Cut the exit before the physical side rail at x=2.86.
      const x=-.62+2.667*ease(t,.316,.968);
      return wide?compose([x+3.117,1.605,1.32],[x,1.014,1.521],40):
        compose([x+2.014+.584*fanSpace,1.453,1.323+.63*move],
          [x,1.204,1.433+.203*Math.sin(move*Math.PI)-.355*fanSpace],33);
    }
    case 'if-back':{
      const x=-.35-.831*ease(t,.014,.47)-.918*ease(t,.411,.98);
      const z=.65+.706*ease(t,.014,.47)-.093*ease(t,.411,.98);
      return wide?compose([x+(t<.452?3.116:-3.116),1.596,1.11+.86*move],[x,1.043,z],38):
        compose([x+(t<.452?1.843+.48*fanSpace:-1.893-.3*fanSpace),1.432,z-.349+1.108*ease(t,.085,.431)-.41*move],
          [x,1.225,z+(t<.452?-.314:.23)*fanSpace],33);
    }
    case 'if-wonder':case 'if-pause':
      if(wide)return compose([-.282,1.625,-4.251],[b==='if-pause'?.144:.021,1.024,-.682],38);
      return compose([-.191+.331*move,1.436,narrow?-3.977:-3.062],[b==='if-pause'?.038+.095*move:0,1.23,-.74],32);
    case 'if-ask':case 'if-verse':
      if(wide)return compose([.037,1.46,-2.609],[.388,1.117,.896],37);
      return compose([-.623+.154*move,1.419,-1.281+.122*move],[b==='if-ask'?.467:.719-.333*ease(t,.225,.538),1.246,.894],30);
    case 'if-rest':case 'if-rhyme':
      return wide?compose([.37,1.472,2.596],[-.345,1.198,-.419],37):
        compose([.646-.329*move,1.431,1.432-.207*move],[-.367,1.265,-.536],30);
    case 'if-breathe':return wide?compose([-1.22,1.443,-1.736],[.43,1.128,1.184],37):
      compose([-1.242,1.354,.212+.204*move],[.467,1.216,.724+.731*ease(t,.088,.402)],33);
    case 'if-search':{
      const x=.543-1.693*ease(t,.03,.473)+1.869*ease(t,.548,.974);
      return wide?compose([-.17,1.596,4.814],[narrow?x:-.179,1.031,1.45],38):
        compose([x*.655-.121,1.549,3.947-.196*move],[x,1.205,1.471],33);
    }
  }
}

export function altMood(p:Performance,a:RepertoryActor,t:number){
  const duet=variantMood(p,a,t);
  if(duet)return duet;
  const b=beat(p);
  if(!b||!altMark(p,a,t))return;
  const red=a.id==='xiaohong',settle=ease(t,.24,.75);
  const face=(smile=0,sorrow=0,surprise=0)=>({smile,sorrow,surprise});
  switch(b){
    case 'if-hail':return face(.31*settle,.12*(1-settle),.36*(1-ease(t,.02,.356)));
    case 'if-peek':return a.id==='baochai'?face(.31-.037*settle):
      face(.095*ease(t,.74,.968),.142*settle,(red?.32:.54)*between(t,.502,.961,.177));
    case 'if-leave':return face(.294-.151*settle);
    case 'if-back':return face(0,.19*(1-settle),.368*(1-ease(t,.125,.53)));
    case 'if-wonder':return face(0,.184*settle,(red?.46:.367)*between(t,.03,.885,.257));
    case 'if-pause':return face(0,red?.219:.147,.227*(1-settle));
    case 'if-ask':return face(.156*settle,0,.413*between(t,.099,.852,.264));
    case 'if-rest':return face(.304+.357*between(t,.152,.941,.292));
    case 'if-breathe':return face(.131+.326*settle);
    case 'if-rhyme':return face(.256+.461*settle,0,.157*between(t,.072,.426));
    case 'if-search':return face(.393*ease(t,.717,.933),.147*between(t,.162,.691));
    case 'if-verse':return face(.393+.326*ease(t,.431,.843));
  }
}

export function altGesture(p:Performance,rig:Rig,id:string,t:number){
  const b=beat(p);
  if(!b)return variantGesture(p,rig,id,t);
  const hand=(side:'left'|'right',x:number,dy:number,z:number,w:number,curl=.17)=>{
    if(!w)return;
    const target=rig.body.localToWorld(new Vector3(x,rig[side+'Arm'].position.y+dy,z));
    reach(rig,side,target,w);
    morph(rig[side+'Hand'],'grasp',curl);
  };
  const speaking=between(t,.112,.925,.202);
  if(id==='baochai'&&b==='if-hail'){
    const greet=between(t,.317,.821,.202);
    hand('left',-.071-.117*greet,-.168+.098*greet,.218+.135*greet,speaking);
  }else if(b==='if-peek'&&id==='xiaohong'){
    // The hand follows the inner face of the lower rail, then releases
    // as the momentum of the push carries it beyond the girl's reach.
    const press=ease(t,.228,.36),angle=altWindow(p,t)!*1.3;
    const c=Math.cos(angle),s=Math.sin(angle),lean=between(t,.325,.771,.154);
    rig.body.rotation.x+=.118*lean;
    const release=ease(t,.596,.813);
    const push=new Vector3(.146,2.244-1.188*c-.056*s,1.188*s-.056*c);
    reach(rig,'left',push.lerp(new Vector3(.193,.848,-.068),release),press);
    morph(rig.leftHand,'grasp',.337);
    reach(rig,'right',new Vector3(.579,.848,-.064),between(t,.216,.851,.156));
    morph(rig.rightHand,'grasp',.186);
  }else if(b==='if-peek'&&id==='zhuier'){
    hand('left',-.039,-.113,.223,between(t,.412,.933));
  }else if(b==='if-wonder'){
    if(id==='xiaohong')hand('left',-.152,.077,.136,between(t,.073,.726,.191),.068);
    if(id==='zhuier')hand('right',.235,-.187,.329,speaking);
  }else if(b==='if-pause'&&id==='xiaohong'){
    hand('right',.094+.084*Math.sin(29*t),.089,.241,between(t,.007,.512,.157),.084);
  }else if(id==='tanchun'&&(b==='if-rest'||b==='if-rhyme')){
    const drop=ease(t,.274,.743);
    if(b==='if-rest')hand('right',.121,-.026-.227*drop,.365,speaking,.07);
    else {
      rig.body.rotation.x+=.091*speaking;
      hand('right',.213-.185*drop,.087-.157*drop,.309,speaking,.36);
    }
  }else if(id==='xiangling'){
    if(b==='if-ask')hand('right',.173,-.082+.121*speaking,.284,speaking,.085);
    if(b==='if-breathe'){
      const rest=ease(t,.397,.827),breath=between(t,.259,.823,.24);
      rig.body.rotation.x-=.042*breath;
      for(const sign of [-1,1])hand(sign<0?'left':'right',sign*(.095+.16*rest),
        -.279+.066*breath-.191*rest,.229-.122*rest,ease(t,.211,.406),.734-.569*rest);
    }
    if(b==='if-search'){
      const sleeve=between(t,.464,.946,.174);
      hand('right',.09-.061*speaking,.035-.172*sleeve,.205+.084*sleeve,speaking,.382);
    }
    if(b==='if-verse'){
      const say=between(t,.327,.964,.203);
      hand('right',.079+.132*say,-.161+.179*say,.221+.153*say,say,.093);
    }
  }
}
