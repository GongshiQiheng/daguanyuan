import {MathUtils,Vector3,type Group} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {between,compose,ease,forward,mix,type Lens,type Frame,type PoseMark} from './staging';
import {morph,reach,type Rig} from './rig';

const withChild=(p:Performance)=>p.visible.some(a=>a.id==='baner');
const salute=(t:number)=>between(t,.531,.821,.118);
const ritual=(t:number)=>between(t,.712,.887,.081);

// 六回 p8. He responds before the street cut. The last marks on the
// street are the first at the corner; neither one steps through the door.
function banerMark(beat:string,t:number){
  switch(beat){
    case 'moment':{
      const yes=between(t,.391,.547,.072)+between(t,.568,.72,.074);
      const ready=ease(t,.714,.966),closer=ease(t,.114,.305);
      return forward(.545-.124*closer,.487-.064*closer,-1.155+.813*ready,
        .57*between(t,.078,.336,.096),-.386+.071*closer+.545*ready,
        -.329+.291*yes+.235*ready);
    }
    case 'dust':{
      const listen=between(t,.218,.716,.186),go=ease(t,.589,.976);
      return forward(-.315+1.55*go,.624-.404*go,.305-1.433*listen+1.11*ease(t,.559,.762),
        between(t,.568,.999,.102),.269-.733*listen-.203*go,
        -.164-.165*listen+.23*between(t,.516,.617,.049)+.131*go);
    }
    case 'corner':{
      const turn=ease(t,.457,.886),follow=ease(t,.504,.932);
      return forward(1.235+.398*follow,.22+.576*follow,1.415-.828*turn-.987*ease(t,.709,.987),
        .81*between(t,.478,.958,.127),.066-.475*turn,-.033-.175*between(t,.064,.679,.143));
    }
  }
}

// Keep an absent daughter or unknown interlocutor outside
// the frame. The motion and framing here are stage directions only.
export function witnessMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  if(p.scene.id==='original80.006.into-town'&&a.id==='baner')return banerMark(p.beat.id,t);
  switch(p.id){
    case 'original80.001.revisit/moment': {
      // 一回 p27. Acknowledge the instruction. End before the trip to the
      // lanterns, without staging a missing child or a return to the house.
      if(a.id==='huoqi'){
        const turn=ease(t,.583,.884),step=ease(t,.707,.994);
        return forward(.469+.703*step,-.206+.182*step,-.953+2.25*turn,
          .88*between(t,.681,1,.104),-.263+.43*ease(t,.546,.747),.052+.307*between(t,.339,.631,.139));
      }
      const follow=ease(t,.569,.951);
      // Stagger their depth. The portrait lens looks across the threshold
      // from the right and must pass in front of Huo Qi's shoulder.
      const paired=p.visible.some(v=>v.id==='huoqi');
      return forward(-.513,paired?.242:-.317,1.049+(paired?.746:1.23)*follow,
        0,.235+.406*between(t,.129,.875,.214)-.221*follow*Number(paired),.096-.084*follow);
    }
    case 'original80.001.revisit/no-news': {
      const sink=ease(t,.427,.914);
      return forward(-.513,-.317,2.279-1.699*sink,0,.095+.253*between(t,.04,.696,.161),.34-.378*between(t,.067,.568,.184));
    }
    case 'original80.006.into-town/moment': {
      const warn=between(t,.111,.885,.232);
      if(withChild(p))return forward(-.383,.304,.753,0,.217+.367*warn,.159+.319*warn);
      return forward(-.214,.144,.568,0,.076+.301*warn,.092+.441*warn);
    }
    case 'original80.006.into-town/dust': {
      const step=ease(t,.58,.957);
      // Stop on the street side of the leaf (z=-.43). The same mark
      // opens the next shot, leaving room for the turn and the sleeves.
      const check=withChild(p)?between(t,.448,.609,.073):0;
      return forward(-1.015+1.563*step,.326-.41*step,.849+.756*step,between(t,.56,.993,.108),
        .369*(1-step)-.696*between(t,.179,.616,.115)+.489*check,-.072+.492*between(t,.257,.603,.086)+.326*step+.115*check);
    }
    case 'original80.006.into-town/corner': {
      const turn=ease(t,.418,.904);
      return forward(.548+.572*turn,-.084+.203*turn,1.605-2.363*turn,between(t,.537,.986,.139),-.328*ease(t,.217,.622),.254-.285*between(t,.046,.67,.152));
    }
    case 'original80.006.revisit/moment':{
      if(!withChild(p))return;
      // 六回 pp12–13. The two attendants go out to meet their mistress.
      // Keep Ban'er with Liu. Do not advance to the later visit on the kang.
      const clock=ease(t,.126,.372),startle=between(t,.413,.622,.078);
      if(a.id==='liulaolao')return forward(-.226,-.158,-.955+1.169*clock,0,
        -.253+.614*clock-.285*ease(t,.735,.993),.082-.357*clock-.087*startle+.218*ease(t,.69,.98));
      if(a.id==='baner'){
        const tuck=ease(t,.469,.747);
        return forward(.561-.233*tuck,-.27-.137*tuck,-.973+.739*clock-.707*tuck,
          .691*between(t,.455,.778,.093),-.237+.473*clock-.344*tuck,-.284-.123*clock+.139*tuck);
      }
      const left=a.id==='pinger',side=left?-1:1,at=left?.687:.749;
      const go=ease(t,at,1),turn=ease(t,at-.091,at+.154);
      return forward(side*(1.236+.521*go),-.027+.273*go,side*(-.89+2.101*turn),
        between(t,at-.027,1,.077),side*(-.206+.416*turn),.06);
    }
    case 'original80.039.harvest/moment':{
      if(!withChild(p))return;
      // 三十九回 p4. Ping'er enters, Liu greets her. The servants emptying
      // the sacks remain out of frame. Ban'er is not the bearer of a gift.
      if(a.id==='pinger'){
        const inRoom=ease(t,.023,.369);
        return forward(1.57-.811*inRoom,-.313+.368*inRoom,-1.313+.342*inRoom,
          between(t,0,.386,.107),-.245,.06+.149*between(t,.301,.643,.156));
      }
      if(a.id==='liulaolao'){
        const up=ease(t,.127,.358);
        return forward(-.512+.218*up,-.405+.489*up,.476+.491*up,
          .74*between(t,.097,.39,.103),.34+.139*up,.053+.246*between(t,.269,.48,.093)-.127*up);
      }
      if(a.id==='baner'){
        const follow=ease(t,.316,.586);
        return forward(-1.128+.152*follow,-.518+.369*follow,.486+.482*follow,
          .624*between(t,.293,.618,.101),.16+.229*follow,.157-.394*ease(t,.121,.277));
      }
      return forward(.157,-1.044,.69-.947*ease(t,.394,.646),0,-.304,.081);
    }
    case 'original80.053.revisit/moment':{
      // 五十三回 p17. Jia Jing presides. The three offerings have distinct
      // bearers even on the smaller stage; never transfer a missing part.
      const lower=.223*ritual(t);
      switch(a.id){
        case 'jiajing':return forward(0,-1.024,-.139+.233*ease(t,.249,.626),0,0,.122+lower);
        case 'jiazhen':{
          const step=ease(t,.051,.303);
          return forward(-.796+.19*step,-.376+.506*step,.341+.213*step,
            .751*between(t,.026,.335,.117),-.159,.181-.124*between(t,.205,.579,.145)+lower);
        }
        case 'jiacong':return forward(.641,.056,-.481,0,.087,.144+lower);
        case 'jialian':return forward(1.446,-.568,-.519,0,-.131,.154+lower);
        case 'baoyu':return forward(-1.476,-.641,.643,0,.117,.163+lower);
      }
      break;
    }
    case 'original80.058.revisit/moment':{
      // 五十八回 p9. She is already crouching beside the ash. She hears
      // the question but never answers or identifies the person mourned.
      const lift=ease(t,.576,.824);
      if(a.id==='ouguan')return forward(-.474,.035,.354,0,.141+.213*lift,.307-.351*lift);
      const step=ease(t,.05,.428);
      return forward(1.031-.469*step,-.683+.771*step,-.707-.482*step,
        between(t,.026,.45,.128),-.19,.221+.289*step);
    }
    case 'original80.065.ceremony/moment':{
      // 六十五回 p1. Mother is already there. The two arrivals precede
      // the shared bow; the procession itself remains outside the court.
      const bow=salute(t);
      if(a.id==='youlaoniang')return forward(-.067,-.482,-.559+.97*between(t,.243,.679,.192),
        0,.12-.245*ease(t,.675,.941),.087+.114*bow);
      const left=a.id==='youerjie',side=left?-1:1,start=left?.029:.194,end=left?.367:.522;
      const enter=ease(t,start,end),settle=ease(t,end-.159,end+.031);
      return forward(side*mix(left?1.329:1.381,.617,enter),mix(left?-.376:-1.627,.28,enter),
        -side*mix(left?.845:.359,.089,settle),between(t,start-.021,end+.011,.085),
        -side*(.126-.104*settle),.102+.303*bow+.038*settle);
    }
    case 'original80.066.revisit/dream': {
      const listen=ease(t,.114,.34),move=ease(t,.508,.788);
      return forward(.454-.688*move,.183+.159*move,.485-1.507*listen,between(t,.466,.846,.139),
        -.521*between(t,.064,.551,.177)+.371*ease(t,.716,.975),.217-.294*listen+.14*move);
    }
    case 'original80.066.revisit/moment':
      return forward(-.234,.342,-1.022+1.822*ease(t,.218,.677),0,.316*between(t,.279,.886,.19),.413-.391*ease(t,.194,.384)+.144*ease(t,.598,.946));
    case 'original80.066.revisit/salute':
      return forward(-.234,.342,.8,0,.126,.166+.12*between(t,.122,.594,.128));
    case 'original80.079.match/moment':
      return forward(-.155,.125,.418,0,.242-.461*ease(t,.676,.924),.119+.114*between(t,.351,.558,.096));
    case 'original80.079.match/linger': {
      const step=ease(t,.138,.785);
      return forward(-1.307+2.065*step,.072-.424*step,1.351-.172*step-3.577*ease(t,.647,.937),
        between(t,.116,.806,.163),-.393*between(t,.512,.906,.138),.13+.216*between(t,.021,.44,.126));
    }
    case 'original80.079.match/chess':
      return forward(.758,-.352,-2.398+.902*ease(t,.259,.916),0,.187+.397*ease(t,.07,.527),.152+.215*ease(t,.429,.844));
  }
}

export function witnessFrame(p:Performance,t:number,lens:Lens):Frame|undefined{
  // Leave portrait tracking on the principal actor. These two-shots use a
  // lower centre line so the child's expression stays clear of the captions.
  if(lens==='director'&&withChild(p))switch(p.id){
    case 'original80.006.into-town/moment': {
      const answer=ease(t,.257,.718);
      return compose([.276-.527*answer,1.084,3.137-.263*answer],[.012+.104*answer,1.103-.061*answer,.353],31);
    }
    case 'original80.006.into-town/dust': {
      const step=ease(t,.564,.966),brush=between(t,.099,.749,.218);
      return compose([.095+1.38*step,1.146,3.548-.39*brush],[-.714+1.514*step,1.093-.074*step,.353-.276*step],32);
    }
    case 'original80.006.into-town/corner':
      return compose([1.482-.663*t,1.263,3.385],[.86+.509*ease(t,.47,.917),1.064,.049+.34*t],31);
    case 'original80.006.revisit/moment':{
      const turn=ease(t,.296,.694);
      return compose([.161-.466*turn,1.257,4.241-.46*turn],[-.119+.193*turn,1.12+.056*turn,-.187],35);
    }
    case 'original80.039.harvest/moment':{
      if(t<.141)return compose([.176-.119*t/.141,.392,1.727],[-.153,.098,.902],34);
      const arrive=ease(t,.056,.53);
      return compose([.335-.492*arrive,1.194,4.54-.578*arrive],[.129-.248*arrive,1.116,-.13],35);
    }
  }
  if(lens!=='director')return;
  switch(p.id){
    case 'original80.053.revisit/moment':{
      const enter=ease(t,.061,.796),full=p.visible.length>3;
      return compose([-.31+.676*enter,1.291+.149*enter,(full?4.33:3.627)-.327*enter],
        [-.134+.212*enter,1.104+.089*enter,-.202],full?35:32);
    }
    case 'original80.058.revisit/moment':{
      const rise=ease(t,.051,.415);
      if(t<.671)return compose([.179-.226*rise,.51+.52*rise,2.159+.922*rise],
        [-.074+.197*rise,.271+.601*rise,.621-.53*rise],35);
      // Do not turn the lens towards the unseen speaker in the bushes.
      return compose([.171+.159*ease(t,.671,1),.709,1.55],[-.387,.722,.285],29);
    }
    case 'original80.065.ceremony/moment':{
      const enter=ease(t,.093,.397),bow=ease(t,.358,.764);
      return compose([-.838+1.318*enter-.29*bow,1.47-.127*bow,4.427-.695*bow],
        [-.334+.529*enter-.309*bow,1.076-.076*salute(t),-.318+.468*bow],36-4*bow);
    }
    case 'original80.001.revisit/moment':
    case 'original80.001.revisit/no-news':{
      const pull=p.beat.id==='moment'?ease(t,.351,.91):1-ease(t,.319,.842);
      if(p.visible.some(a=>a.id==='huoqi')){
        return compose([.207+1.034*pull,1.491,2.984+.814*pull],[-.068+.322*pull,1.322-.062*pull,.076],31);
      }
      return compose([1.52-.768*pull,1.524,2.45+1.66*pull],[-.364+.456*pull,1.316-.163*pull,-.403],33);
    }
    case 'original80.006.into-town/moment':
      return compose([.718,1.147,2.872-.262*t],[-.082,1.167,.324],31);
    case 'original80.006.into-town/dust': {
      const step=ease(t,.55,.96),brush=between(t,.082,.769,.242);
      return compose([1.353+step,1.131,3.175-.853*brush],[-.892+1.551*step,1.068-.095*step,.236-.33*step],34);
    }
    case 'original80.006.into-town/corner':
      return compose([2.023-1.858*t,1.389,3.055],[.734+.316*ease(t,.514,.886),1.169,-.246],31);
    case 'original80.066.revisit/dream':
      return compose([-.474-.673*t,1.392,3.394-.718*t],[.352-.802*ease(t,.34,.815),1.279,.239],32);
    case 'original80.066.revisit/moment':{
      const k=ease(t,.305,.836);
      return compose([-1.324+2.358*k,1.283+.293*k,1.907+1.168*k],[-.223,1.183+.171*k,.368],28);
    }
    case 'original80.066.revisit/salute':
      return compose([1.894-.522*t,1.327,3.745],[.082,1.12-.451*between(t,.103,.829,.217),.423],34);
    case 'original80.079.match/moment':
      return compose([.769-.527*t,1.323,2.866],[-.144,1.236,.191],29);
    case 'original80.079.match/linger':
      return compose([-.641+.868*t,1.471,3.394-.246*t],[-1.076+1.673*ease(t,.117,.783),1.167,-.173],34);
    case 'original80.079.match/chess':
      if(t>=.671){
        const view=ease(t,.671,1);
        return compose([-.768+.367*view,1.604-.18*view,-1.113],[-.195+.234*view,.723-.132*view,-2.764],29);
      }
      return compose([-1.727-.693*t,1.259+.567*ease(t,.335,.645),1.742-.472*t],[.551-.113*t,1.285-.231*ease(t,.338,.644),-.493],32);
  }
}

// Sample the partner on the same clock. The second actor's bones may still
// belong to the preceding shot while scrubbing, so never read their pose.
const standing:Record<string,number>={zhenshiyin:1.557,huoqi:1.529,liulaolao:1.358,baner:.99,pinger:1.458};
function witnessEyes(p:Performance,rig:Rig,id:string,t:number){
  function watch(other:string,weight:number){
    if(weight<=0||!rig.eyes||!rig.leftEye||!rig.rightEye)return;
    const partner=p.visible.find(v=>v.id===other);
    const mark=partner&&witnessMark(p,partner,t);
    if(!mark)return;
    const depth=other==='baner'?.071:.098;
    const face=rig.eyes.worldToLocal(new Vector3(mark.x+depth*Math.sin(mark.yaw+mark.look),
      standing[other]-depth*Math.sin(mark.nod),mark.z+depth*Math.cos(mark.yaw+mark.look)));
    for(const eye of [rig.leftEye,rig.rightEye]){
      const {x,y,z}=face.clone().sub(eye.position);
      eye.rotation.set(mix(eye.rotation.x,MathUtils.clamp(Math.atan2(-y,z),-.159,.259),weight),
        mix(eye.rotation.y,MathUtils.clamp(Math.atan2(x,Math.hypot(y,z)),-.191,.191),weight),0);
    }
  }
  switch(p.id){
    case 'original80.001.revisit/moment':
      return watch(id==='huoqi'?'zhenshiyin':'huoqi',between(t,.017,.596,.102));
    case 'original80.006.into-town/moment':
      return watch(id==='baner'?'liulaolao':'baner',between(t,.074,.798,.124));
    case 'original80.006.into-town/dust':
      return watch(id==='baner'?'liulaolao':'baner',between(t,.424,.614,.061));
    case 'original80.006.revisit/moment':
      if(id==='liulaolao'||id==='baner')watch('pinger',1-ease(t,.078,.279));
      else watch('liulaolao',1-ease(t,.514,.746));
      break;
    case 'original80.039.harvest/moment':
      watch(id==='pinger'?'liulaolao':'pinger',between(t,.119,.935,.143));
      break;
  }
}

export function witnessGesture(p:Performance,rig:Rig,root:Group,t:number,drop:number,lean:number,id:string){
  const h=rig.leftArm.position.y;
  const arm=(target:'left'|'right',x:number,y:number,z:number,w:number,curl=.083)=>{
    reach(rig,target,rig.body.localToWorld(new Vector3(x,y,z)),w);
    morph(rig[target+'Hand'],'grasp',curl);
  };
  if(p.visible.some(a=>a.id==='huoqi'||a.id==='baner'))witnessEyes(p,rig,id,t);
  if(id==='huoqi'&&p.id==='original80.001.revisit/moment'){
    const acknowledge=between(t,.221,.717,.19);
    arm('left',-.043,h-.302,.301,acknowledge,.251);
    arm('right',.023,h-.238,.326,acknowledge,.209);
    return;
  }
  if(id==='baner'){
    // Child rigs have a shorter world-space reach. Work in the local
    // shoulder frame, with absolute targets so repeated seeks are stable.
    if(p.id==='original80.006.into-town/moment'){
      const promise=between(t,.302,.817,.188);
      arm('right',.093,h-.093,.332,promise,.281);
      arm('left',-.108,h-.178,.279,between(t,.392,.847,.149),.36);
      morph(rig.face,'smile',.81*ease(t,.177,.462));
    }else if(p.id==='original80.006.into-town/dust'){
      arm('left',-.016,h-.204,.223,between(t,.179,.586,.105),.266);
    }else if(p.id==='original80.006.into-town/corner'){
      arm('right',.032,h-.254,.291,between(t,.096,.509,.113),.281);
    }else if(p.id==='original80.006.revisit/moment'){
      arm('left',-.033,h-.121,.241,between(t,.436,.965,.087),.336);
    }else if(p.id==='original80.039.harvest/moment'){
      arm('right',.032,h-.274,.292,ease(t,.575,.782),.194);
    }
    return;
  }
  switch(p.id){
    case 'original80.053.revisit/moment':{
      const lift=between(t,.201,.639,.159),offer=between(t,.421,.811,.156);
      for(const side of ['left','right'] as const){
        const s=side==='left'?-1:1;
        if(id==='jiazhen')arm(side,s*.08,h-.254+.247*lift,.317+.096*lift,1,.416);
        if(id==='jialian'||id==='jiacong')arm(side,s*.108,h-.32+.183*offer,.298+.112*offer,1,.217);
        if(id==='baoyu')arm(side,s*.037,h-.214+.116*lift+.021*s,.354,1,.512);
        if(id==='jiajing')arm(side,s*.047,h-.314+.112*ritual(t)+s*.029,.276,1,.23);
      }
      break;
    }
    case 'original80.058.revisit/moment':
      if(id==='ouguan'){
        arm('right',.23,h-.335+.073*ease(t,.571,.869),.316,1,.423);
        arm('left',-.124,h-.247,.218,1,.178);
        morph(rig.face,'sorrow',.633);
        morph(rig.brows,'sorrow',.633);
      }
      break;
    case 'original80.065.ceremony/moment':{
      if(id==='youlaoniang'){
        morph(rig.face,'smile',.629*ease(t,.603,.962));
        break;
      }
      const bow=salute(t),bend=.478*bow,join=ease(t,id==='youerjie'?.306:.388,.521);
      rig.body.position.set(0,.70*(1-Math.cos(bend)),-.70*Math.sin(bend));
      rig.body.rotation.x=bend;
      arm('left',-.033,h-.249,.296,join,.253);
      arm('right',.023,h-.189,.324,join,.276);
      break;
    }
    case 'original80.001.revisit/moment':
      arm('right',.311,h-.094,.411,between(t,.182,.769,.247));break;
    case 'original80.001.revisit/no-news':
      arm('right',.198,h-.148,.36,between(t,.091,.81,.195));break;
    case 'original80.006.into-town/moment':
      arm('right',.132,h-.183,.394,between(t,.206,.804,.167));break;
    case 'original80.006.into-town/dust':{
      const dust=ease(t,.289,.374)+ease(t,.421,.506)-ease(t,.375,.419);
      arm('right',.005+.226*dust,h-.237-.205*dust,.169+.074*dust,between(t,.147,.59,.089),.046);
      break;
    }
    case 'original80.006.revisit/moment':
      if(id==='liulaolao'&&withChild(p)){
        const startled=between(t,.41,.782,.083);
        arm('right',.076,h-.072,.298,startled,.257);
        morph(rig.face,'surprise',.783*startled);
      }
      break;
    case 'original80.039.harvest/moment':
      if(id==='liulaolao'&&withChild(p)){
        const offer=between(t,.461,.944,.188);
        arm('right',.317,h-.141,.413,offer,.074);
        morph(rig.face,'smile',.482*between(t,.166,.98,.215));
      }
      break;
    case 'original80.066.revisit/dream':
      arm('left',-.106,h-.09,.437,between(t,.431,.938,.203),.349);break;
    case 'original80.066.revisit/salute': {
      const lift=between(t,.018,.928,.136);
      for(const side of ['left','right'] as const){
        const target=root.localToWorld(new Vector3(side==='left'?-.054:.054,
          drop+h-.305-.652*lean,.313+.466*lean+.038*drop));
        reach(rig,side,target,lift);morph(rig[side+'Hand'],'grasp',.461);
      }
      break;
    }
  }
}
