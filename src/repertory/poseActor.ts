import {towerAct,towerScene} from './towerActions';
import {studyAct} from './studyVisitsActions';
import {basketShot} from './studyVisitsCamera';
import {festivalAct} from './festivalActions';
import {pictureAct} from './pictureActions';
import {afterTears,afterTrip,visitAct} from './courtVisits';
import {visitObjectAct} from './visitObjects';
import {pulseHand} from './pulse';
import {altFan,altGesture} from './alternateMoves';
import {promise,placeBangle} from './household';
import {listening,stillFeet,strokeBeard} from './listening';
import {bambooPose} from './visitBambooMoves';
import {bambooHands,resetStudyHands} from './visitBambooHands';
import {speechAt} from './speech';
import {deliveryAt} from './actorDelivery';
import {freeHands,speakingGestures,supportFolds,turnTrunk,writeOnSilk} from './actorHands';
import {doorHands,doorTap,hasFingers} from './actorDoor';
import {actorReaction} from './actorReaction';
import {handOverSilk,workSilk} from './actorMending';
import {actTea} from './visitTeaAct';
import {layRecord} from './appealRecordAct';
import {visitId} from './visitTea';
import {grounded,namingGaze,pairBalance,pairBody,pairHands,pairedRole,resetBalance} from './pairedActing';
import {exchangeAt} from './stageExchange';
import {demoActing,demoSpeech} from './demoActing';
import {demoAvailable} from './demoCast';
import {inFall,playFall} from './demoFall';
import {listenAtLatch} from './demoInflection';
import {playLatch} from './demoLatch';
import * as THREE from 'three';
import {facePerformance} from '../scene/characterPresentation';
import {applyHandPose} from '../scene/characterHands';
import type {RepertoryActor} from './data';
import {actorMark, between, ease, propState, type Performance} from './director';
import {brushHold,contacts,crease,emotions,foldedLegs,sits,type Contact} from './movement';
import {morph,reach,type Rig} from './rig';
import {business,embroidery,rescueAt} from './stageActions';
import {sceneCode, type XYZ} from './staging';
import {bedSeat,bow as courtesy,inSedan,lyingDown,sleeping,writingAtDesk} from './blocking';
import {windowCloth} from './viewpoint';
import {hidesJade} from './identityActions';
import {rideXuepan} from './riding';
import {poseClap} from './errandActions';
import {witnessGesture} from './witness';
import {floorPose,kneeFrame,plantFoldedFeet} from './floorPose';
import {indoor} from './indoorPose';
import {footwork} from './footwork';
import {carryVolume,resetStageGaze,stageGaze} from './stageGaze';
import {morningLeaf,resetPageWrists} from './pageTurn';
import {householdAct} from './householdProps';
import {actOnMoss,mossShot,resetSlip} from './mossSlip';
import {carryFan,resetFanWrist} from './butterfly';
import {moonPoem} from './craneFlight';
import {deliverShot,overDesk,poemShot,railingShot} from './oldKerchiefs';
import {moonExpression,poemArms,poemHands,resetPoemHands} from './moonPoem';

export const actorPhase=(id:string)=>[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%7;

// Household props driven by the scene's common rig. Only actors on the
// inside touch the sash, even when the reader switches sides mid-shot.
export function sharedContacts(p:Performance,a:RepertoryActor,t:number,demo=false):Contact[]{
  const b=p.beat.id,id=a.id;
  // 五美吟 uses two fitted wrist pivots instead of a generic palm target.
  if(a.cue==='write'&&writingAtDesk(p)&&p.id!=='original80.064.revisit/moment')return [
    {side:'right',point:brushHold(p,t),weight:1,curl:.93},
    {side:'left',point:[-.142,p.id===poemShot?.825:.794,p.set==='snow'?.81:.678],weight:1,curl:.29},
  ];
  if(p.set==='gate'&&b==='call-1'&&id==='daiyu'){
    const tap=doorTap(t);
    return [{side:'left',point:[.205,1.096,.174+.076*(1-tap)],weight:propState(p,t).knock,curl:.64}];
  }
  if(p.set==='pavilion'&&b==='open'&&(id==='xiaohong'||id==='zhuier')){
    const angle=propState(p,t).window*1.3,left=id==='xiaohong';
    const point:XYZ=[left?.137:-.137,2.244-1.2*Math.cos(angle)-.052*Math.sin(angle),1.2*Math.sin(angle)-.052*Math.cos(angle)];
    return [{side:left?'left':'right',point,weight:left?between(t,.141,.413,.089):between(t,.053,.486,.118),curl:.508}];
  }
  if(p.set==='pavilion'&&p.side==='inner'&&b==='hear'){
    const {position,giver,receiver}=windowCloth(t),giving=id==='zhuier';
    // The fitted fingers curl around the outer folds, leaving clearance
    // between both sets of knuckles while the two hands share the cloth.
    position[0]+=demo?(giving?-.041:.043):(giving?-.032:.036);
    return [{side:giving?'right':'left',point:position,weight:giving?giver:receiver,curl:.68}];
  }
  if(p.scene.id.endsWith('026.handkerchief')){
    const event=crease(t),giving=id==='jiayun';
    event.position[0]+=giving?-.031:.04;
    return [{side:giving?'left':'right',point:event.position,weight:giving?event.giver:event.receiver}];
  }
  if(b==='egg'&&id==='liulaolao')return [
    {side:'right',point:[.19,1.084+.11*ease(t,.21,.52),.534],weight:between(t,0,.91)},
  ];
  return [];
}

/** Rebuild the actor at any point of the score. Keep the renderer out of
 * the pose pass so headless contact checks use the same transforms. */
export function poseActor(rig: Rig, root: THREE.Group, score: Performance, a: RepertoryActor, t: number, still: boolean, phase: number, book: THREE.Group|null, fan: THREE.Group|null, waterY?:number,demo=false,idle=0) {
  const {beat} = score;
  root.visible=!(score.id==='original80.050.urge/enter'&&a.id==='wangxifeng'&&t<.39||
    score.id==='cheng120.090.revisit/moment'&&a.id==='pinger'&&t<.4||
    score.id==='cheng120.081.revisit/moment'&&a.id==='baoyu'&&t<.381||
    score.id==='cheng120.101.revisit/moment'&&a.id!=='wangxifeng'&&t<afterTrip||
    score.id==='cheng120.108.revisit/moment'&&a.id==='qiuwen'&&t<afterTears);
  resetStageGaze(rig);
  resetSlip(rig);
  if(a.id==='baochai')resetFanWrist(rig);
  resetStudyHands(rig);
  resetBalance(rig);
  if(a.id==='xiangyun')resetPoemHands(rig);
  const mark = actorMark(score,a,t);
  const code=sceneCode(score.scene);
  const reclining=lyingDown(score,a.id),bed=bedSeat(score,a.id);
  const asleep=sleeping(score,a.id);
  const lastBow=score.set==='boat'&&a.id==='baoyu';
  const bowing=lastBow&&beat.id==='bows'?courtesy(t):0;
  const lunar=score.scene.id===moonPoem;
  const clock = t*beat.durationMs/1000+(lunar?(beat.id==='verse'?10:beat.id==='crane'?5:0):0);
  const speech=(demoAvailable&&demo?demoSpeech(score,a,t):undefined)??speechAt(score,a,t);
  const moving = !still && mark.stride > .02;
  const stride = moving ? Math.sin(clock*8.15)*mark.stride : 0;
  const rest=demoAvailable&&demo&&t>=1&&!still?idle:0;
  const breathing = still ? 0 : Math.sin((clock+rest)*1.9+phase*2);
  const reading = !!book;
  const laughing = beat.id === 'laugh' && !still ? Math.sin(clock*12) : 0;
  const sit = sits(score,a);
  const mode=floorPose(score,a.id);
  const low=mode?kneeFrame(mode,beat.id,t):null;
  const drop=low?.drop??foldedLegs(score,a);
  const falling=mode==='slip';
  const recoil=beat.id==='protest'&&a.id==='wangshanbaojia'?between(t,.66,.96,.082):0;
  const sorrow=score.scene.id.endsWith('114.revisit')||code==='043.revisit'&&a.id==='baoyu';
  const bow=sorrow?code==='043.revisit'?between(t,.219,.467,.086):between(t,.196,.805,.29):0;
  const poem=lunar?moonExpression(beat.id,a.id,t):null;
  const mood=poem??emotions(score,a,t);
  const response=listening(score,a,t,phase);
  const exchange=demo||response?undefined:exchangeAt(score,a,t);
  if(exchange)mood.smile+=exchange.smile*(1-mood.smile);
  const study=bambooPose(score.id,a.id,t);
  const duet=!demo&&!reading&&!fan&&!sit&&!mode&&!reclining&&!study?pairedRole(score,a.id):undefined;
  const planted=duet&&(grounded(duet)||beat.id==='lead');
  if(study){
    mood.smile=Math.max(mood.smile,study.smile);
    mood.surprise=Math.max(mood.surprise,study.surprise);
  }
  if(response){
    mood.smile+=response.smile*(1-mood.smile);
    mood.surprise=Math.max(mood.surprise,response.startled);
    mood.sorrow=Math.max(mood.sorrow,response.sorrow);
  }
  const target=a.targetId&&score.visible.find(v=>v.id===a.targetId);
  let gaze=mark.look;
  if(target && score.set!=='gate') {
    const to=actorMark(score,target,t);
    const aim=Math.atan2(to.x-mark.x,to.z-mark.z)-mark.yaw;
    gaze+=THREE.MathUtils.clamp(Math.atan2(Math.sin(aim),Math.cos(aim)),-.47,.47);
  }
  const foreCurve=reclining?0:low?low.lean:bed&&a.id==='qingwen'&&code==='052.revisit'?.104+.014*breathing:
    a.cue==='write'?.137:score.id===deliverShot?overDesk(a.id==='qingwen',t):bow*.208;
  const dip=mode==='laughStep'?drop:0;
  const nudge = still ? 0 : Math.sin(clock*3.6)*.035*speech.voice;
  root.position.set(mark.x,-drop+(falling?0:Math.abs(stride)*.012),mark.z);
  if(inSedan(score))root.position.y+=.123+.036*Math.sin(t*19);
  if(reclining){
    root.position.y=.719;
    root.rotation.set(0,score.set==='peonies'?.121:.691,1.441,'ZYX');
  }else{
    root.rotation.set(0,mark.yaw,-.107*recoil,'YXZ');
  }
  if(code==='116.revisit'&&a.id==='yuanyang')root.scale.setScalar(Math.max(.0001,1-ease(t,.699,.868)));
  else root.scale.setScalar(1);
  const {body,head,skirt} = rig;
  if (body) {
    body.position.set(0,low?.height??0,low?.depth??0);
    body.rotation.set(laughing*.016+foreCurve, .066*stride+(low&&!indoor(mode)?0:.064*gaze), falling||lunar?0:.008*breathing+.013*stride+dip*.74,'YXZ');
    if(score.id===railingShot&&a.id==='qingwen'){
      // Keep the two held corners steady through the last steps.
      body.rotation.y-=.066*stride;
      body.rotation.z-=.013*stride;
    }
    if(study){
      body.rotation.y=study.turn;
      body.rotation.x+=study.lean;
    }
    if(response){
      body.rotation.y=response.stance+response.twist;
      body.rotation.x+=.012*response.lift+.035*response.dip;
    }
    if(planted)pairBody(rig,duet,t,breathing,speech.gesture);
  }
  if (skirt) skirt.rotation.x = stride*.021;
  if (head) {
    head.rotation.x = mark.nod + nudge + (reading ? .226 : 0) + .017*breathing + laughing*.079;
    head.rotation.y = gaze + breathing*.036 - .34*recoil;
    head.rotation.x+=.14*bow+(sit?.048:0);
    if(lastBow)head.rotation.x+=.28*bowing;
    if(reclining){
      head.rotation.y=score.set==='peonies'?.143:-.271;
      if(code==='082.revisit')head.rotation.y+=.486*(1-ease(t,.24,.69));
      head.rotation.x=.023+.064*breathing;
      if(score.scene.id===promise){
        head.rotation.x=-.167+.071*breathing+mark.look;
        head.rotation.y=-.589+.137*mark.look;
      }
    }
    head.rotation.z = (a.cue === 'listen' ? -.092 : 0) + nudge*.45;
  }
  for(const eye of [rig.leftEye,rig.rightEye])if(eye)eye.rotation.set(
    THREE.MathUtils.clamp((reading?.107:0)+mark.nod*.22,-.095,.095),
    THREE.MathUtils.clamp(gaze*.32+.023*breathing,-.148,.148),0);
  const voice=poem?.voice??speech.voice;
  const face = demo?{...facePerformance(clock+.3,phase,'talk',!still),round:0,brow:0}:deliveryAt(a.id,clock,voice,still);
  if(!demo){
    actorReaction(rig,score,a.id,t,still,mood,face);
    morph(rig.face,'round',face.round);
    morph(rig.brows,'question',(face.brow+(exchange?.brow??0)*(1-face.blink))*(1-mood.surprise)*(1-mood.sorrow));
  }
  for(const mesh of [rig.face,rig.lashes,rig.brows]){
    const eyelids=score.id==='original80.066.revisit/moment'?1-ease(t,.183,.267):
      code==='103.revisit'&&a.id==='zhenshiyin'?1-ease(t,.377,.518):asleep?(code==='082.revisit'?1-ease(t,.308,.581):
      code==='098.revisit'?ease(t,.413,.824):1):0;
    const crying=code==='026.closed-door'&&beat.id==='laughter'&&a.id==='daiyu'?ease(t,.731,.872)*.866:0;
    morph(mesh,'blink',Math.max(eyelids,crying,face.blink));
    morph(mesh,'speak',face.speak*(demo?voice:1)+Math.abs(laughing)*.27);
    morph(mesh,'smile',mood.smile);
    morph(mesh,'surprise',mood.surprise*(1-face.blink));
    morph(mesh,'sorrow',Math.min(.56,mood.sorrow));
  }
  // A prior seek or hand solve may have changed every Euler channel.
  for(const part of ['leftArm','leftForearm','rightArm','rightForearm','leftHand','rightHand'])rig[part].rotation.set(0,0,0);
  applyHandPose(rig, moving ? 'move' : 'wait',clock,!still,0,true);
  const featured=demoAvailable&&demo&&!reading&&!sit&&!mode&&!reclining;
  if (!featured&&!study&&!duet && (a.cue === 'gesture' || speech.gesture || a.cue === 'observe') && score.set!=='gate') {
    const gesture = a.cue==='gesture'||a.cue==='observe'
      ? between(t,.12,.93,.25)*(a.cue==='gesture'?1:.66) : speech.gesture*.66;
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x,-.26,gesture);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z,.205,gesture);
    rig.rightForearm.rotation.x = THREE.MathUtils.lerp(rig.rightForearm.rotation.x,-1.065-nudge,gesture);
    rig.rightForearm.rotation.z = -.36*gesture;
  }
  // Offset the two wrists in height and depth, so two resting palms do
  // not meet inside a single sleeve. Walkers release this pose on departure.
  const fold=score.set==='lunargate'?1-.119*Math.abs(mark.stride):falling?0:1-Math.abs(mark.stride);
  const formality=sit?.24:['tanchun','baochai','daiyu','liwan','wangxifeng','jiamu','yingchun','xichun','xiangling','miaoyu','xiren','pinger'].includes(a.id)?.98:.54;
  const fittedGate=!demo&&score.set==='gate'&&hasFingers(rig)&&
    (beat.id!=='if-unbolt'||(rig.rightHand as THREE.Mesh).morphTargetDictionary?.lift!==undefined);
  const atDoor=fittedGate&&doorHands(rig,score,a.id,t,breathing,waterY!==undefined);
  const openReply=!demo&&!duet&&a.cue==='talk'&&!response&&!study&&!sit&&!mode&&!reclining&&!reading&&!fan&&
    speakingGestures.has(score.id)&&freeHands(rig,a.id,speech.gesture*(.77+.117*Math.sin(clock*3.4+phase)),breathing,fold);
  if(duet){
    pairHands(rig,duet,t,breathing,speech.gesture,stride,beat.id==='lead');
  }else if(featured){
    demoActing(rig,score,a,t,still,{...mood,...speech,stride:mark.stride,fan:!!fan},rest);
  }else if(fold>.02&&!reading&&!openReply&&!atDoor){
    const y=rig.leftArm.position.y-.337+(sit?.044:0);
    const localHand=(x:number,dy:number,z:number)=>rig.body.localToWorld(new THREE.Vector3(x,y+dy,z));
    const settle=response?.settle??0,wrist=response?.wrist??0;
    // Even seated, keep the resting fingers in front of the layered skirt.
    const folded=response||study;
    const rest=folded?Math.max(formality,.848):formality;
    const weight=fold*(rest+(sit?.062:.021)*(settle+.64*wrist)*(1-rest));
    const rise=.026*settle+.036*wrist;
    const shift=-(response?.twist??0)*.049;
    reach(rig,'left',localHand(.029+shift,.87*rise,.224+.012*wrist),weight);
    const release=study?0:a.cue==='gesture'?between(t,.10,.955,.27):speech.release;
    reach(rig,'right',localHand(-.018+shift,(folded?.108:.043)+rise,(folded?.291:.253)+.015*wrist+.014*settle),weight*(1-release));
    morph(rig.leftHand,'grasp',.26+.078*wrist);morph(rig.rightHand,'grasp',.27+.12*settle);
  }
  if(!atDoor&&code==='026.closed-door'&&!beat.id.startsWith('if-')&&(!featured||!score.demoBlocking)){
    if(a.id==='daiyu'&&beat.id==='laughter'&&(!featured||score.demoLine!=='weigh')){
      const wipe=ease(t,.712,.884);
      const sleeve=rig.head.localToWorld(new THREE.Vector3(-.105+.047*wipe-.051*ease(t,.894,.999),-.076+.119*wipe-.044*ease(t,.873,.994),featured?.154:.139));
      reach(rig,'left',sleeve,wipe);morph(rig.leftHand,'grasp',.066);
    }
    if(a.id==='qingwen'){
      if(beat.id==='call-2'&&(!featured||listenAtLatch(score.demoLine))){
        const attend=between(t,.073,.957,.27);
        const arc=featured?.065*Math.sin(Math.PI*attend):0;
        reach(rig,'right',rig.head.localToWorld(new THREE.Vector3(.148+arc,-.017,.088+arc)),attend);
        morph(rig.rightHand,'grasp',.036);rig.head.rotation.z-=attend*.083;
      }else if(!featured){
        const replyAt=beat.id==='reply-2'?between(t,.025,.653,.173):between(t,.447,.929,.147);
        reach(rig,'left',new THREE.Vector3(-.285+.087*replyAt,1.036+.139*replyAt,-.262),replyAt);
        morph(rig.leftHand,'grasp',.16);
      }
    }
  }
  if(lunar)poemArms(rig,beat.id,a.id,t,waterY);
  // Guide the free wrist clear of the waving/reaching hand without
  // counting it as a grip on the handkerchiefs.
  if(score.id===railingShot&&a.id==='chunxian'||score.id===deliverShot&&a.id==='daiyu'){
    const railing=score.id===railingShot;
    const weight=railing?between(t,.217,.94,.107):1-ease(t,.17,.331);
    if(weight>0){
      const rest=railing?new THREE.Vector3(-.349,.89,.634):new THREE.Vector3(.52,.989,.32);
      reach(rig,'right',rest,weight);
      morph(rig.rightHand,'grasp',railing?.23:.216);
    }
  }
  for(const {side,point,weight,curl} of atDoor?[]:sharedContacts(score,a,t,featured)){
    if(score.id===poemShot&&!demo&&side==='right'&&a.id==='daiyu'&&hasFingers(rig)){
      writeOnSilk(rig,t);
      continue;
    }
    reach(rig,side,new THREE.Vector3(...point),weight);
    if(curl!==undefined)morph(rig[side+'Hand'],'grasp',curl);
  }
  const targets=contacts(score,a.id,t,waterY);
  if(mode==='tipChest'&&!demo&&hasFingers(rig))turnTrunk(rig,t,targets);
  else for(const {side,point,weight,curl} of targets){
    reach(rig,side,new THREE.Vector3(...point),weight);
    if(curl!==undefined)morph(rig[side+'Hand'],'grasp',curl);
  }
  if(!demo&&score.id===deliverShot&&a.id==='qingwen'&&t<.245&&hasFingers(rig))supportFolds(rig,t);
  if(beat.id==='laugh'&&(a.id==='daiyu'||a.id==='xiangyun')){
    const hand=rig.head.localToWorld(new THREE.Vector3(.019,-.039,.186));
    reach(rig,'right',hand,between(t,.053,.951,.171));
    morph(rig.rightHand,'grasp',.049);
  }
  if(reclining){
    for(const side of ['left','right'] as const){
      const hand=rig.body.localToWorld(new THREE.Vector3(side==='left'?.021:-.038,
        rig.leftArm.position.y-(side==='left'?.187:.258),.205));
      reach(rig,side,hand,1);morph(rig[side+'Hand'],'grasp',.172);
    }
  }
  const liftBolt=(featured||fittedGate)&&a.id==='qingwen'&&score.id==='original80.026.closed-door/if-unbolt';
  const silk=!demo&&score.scene.id==='original80.052.revisit'&&hasFingers(rig)
    &&(a.id==='qingwen'||a.id==='baoyu'&&beat.id==='inspect');
  for(const {side,point,weight,curl} of atDoor||silk||liftBolt&&t<.423?[]:business(score,a.id,t)){
    reach(rig,side,new THREE.Vector3(...point),weight);
    if(curl!==undefined)morph(rig[side+'Hand'],'grasp',curl);
  }
  if (rig.pendant) {
    const removed=code==='003.first-meeting'&&((beat.id==='throw-jade'&&t>.117)||(beat.id==='soothe'&&t<.677))
      ||code==='117.take-jade';
    rig.pendant.visible=!removed&&!hidesJade(score,a.id,t);
  }
  if(a.id==='baochai'){
    const ornament=rig.body.getObjectByName('baochai_body_Brushed_gold_thread');
    if(ornament)ornament.visible=!hidesJade(score,a.id,t);
  }
  witnessGesture(score,rig,root,t,drop,low?.lean??0,a.id);
  if(mode==='prayer'&&low){
    for(const side of ['left','right'] as const){
      const hand=root.localToWorld(new THREE.Vector3(side==='left'?-.113:.113,low.drop+.736-.591*low.lean,.289+.344*low.lean));
      reach(rig,side,hand,ease(t,.397,.583));
    }
  }
  if(lastBow){
    for(const side of ['left','right'] as const){
      const sign=side==='left'?-1:1;
      const handsTogether=beat.id==='recognize'?1:ease(t,.836,.982);
      const h=low?.drop??0;
      const contact=root.localToWorld(new THREE.Vector3(sign*(.102-.069*handsTogether),
        h+.814-.14*h-.636*bowing+.303*handsTogether,.297+.384*bowing+.052*handsTogether));
      reach(rig,side,contact,1);
      morph(rig[side+'Hand'],'grasp',.104+.36*handsTogether);
    }
  }
  if(code==='051.revisit'&&a.id==='qingwen')pulseHand(rig,t);
  resetPageWrists(rig);
  if (book) {
    // The same book transform supplies both independent contact points.
    carryVolume(rig,book,breathing);
    if(score.id==='garden.morning/leaf'&&a.id==='daiyu')morningLeaf(rig,book,t);
    else for (const side of ['left','right'] as const) {
      const point = book.localToWorld(new THREE.Vector3(side === 'left' ? -.146 : .146, -.029,.001));
      reach(rig,side,point,1);
    }
  }
  altGesture(score,rig,a.id,t);
  if (fan&&!carryFan(score,rig,root,fan,t,stride,breathing)) {
    const lower=altFan(score,t)??0;
    const fore = rig.rightForearm;
    rig.rightArm.rotation.x=-.52+.281*lower;
    rig.rightArm.rotation.z=.39 + stride*.14-.156*lower;
    fore.rotation.x=-1.15+breathing*.21+.826*lower;
    fore.rotation.z=-.17;
    morph(rig.rightHand,'grasp',.92);
    const palm = fore.localToWorld(new THREE.Vector3(0,fore.userData.handAnchorY ?? -.27,0));
    fan.position.copy(root.worldToLocal(palm));
    fan.rotation.set(-.22 + stride*.21, -.47, -.31+stride*.22-.98*lower);
  }
  poseClap(rig,score,a.id,t);
  if(lunar)poemHands(rig,beat.id,a.id,t);
  if(score.scene.id===promise&&a.id==='wangxifeng')placeBangle(rig,beat.id,t);
  stageGaze(rig,score,a,t,book,breathing,waterY,response,study,exchange);
  if(silk){
    const work=embroidery(score,t);
    if(a.id==='qingwen')workSilk(rig,work,t,breathing);
    else handOverSilk(rig,work,t);
  }
  if(duet)namingGaze(rig,duet,t,breathing);
  if(study)bambooHands(rig,score.id,a.id,t);
  if(response?.stroke)strokeBeard(rig,t);
  householdAct(rig,score,a.id,t);
  visitObjectAct(rig,score,a.id,t);
  visitAct(rig,root,score,a.id,t,drop,low?.lean??0);
  towerAct(rig,score,a.id,t);
  pictureAct(rig,score,a.id,t);
  festivalAct(rig,score,a.id,t,duet==='guide'||duet==='command');
  studyAct(rig,score,a.id,t);
  if(score.siteRecord&&score.siteRecord!=='filed'&&a.id===score.siteRecord)layRecord(rig,score.siteRecord,t);
  if(!falling&&!footwork(rig,score,a,t,mark,root.position.y,still)){
    if(rig.leftLeg)rig.leftLeg.rotation.x=stride*.164;
    if(rig.rightLeg)rig.rightLeg.rotation.x=-stride*.164-(mode==='rescue'?rescueAt(t).stamp*.163:0);
  }
  if(duet)pairBalance(rig,response?.stance??0,!!planted);
  else if(score.id===deliverShot||response||study||score.id===basketShot&&a.id!=='zijuan'||score.scene.id===towerScene&&a.id==='liwan')stillFeet(rig,response?.stance??0);
  if(mode==='stone')plantFoldedFeet(rig,drop);
  if(mode==='seated'||mode==='laughSeated')plantFoldedFeet(rig,drop,a.id==='xiangyun'?.117:.201);
  if(score.id===mossShot)actOnMoss(rig,root,a.id,t,drop);
  if(score.set==='crossing'&&a.id==='xuepan')rideXuepan(rig,root,t);
  if(score.id==='thread.028.hillside/fall'&&a.id==='baoyu'||featured&&inFall(score,a.id))playFall(rig,root,t,still,rest);
  if(a.id==='qingwen')playLatch(rig,liftBolt,t);
  if(score.scene.id===visitId)actTea(rig,beat.id,a.id,t,still);
  for (const name of ['leftArm','rightArm','leftForearm','rightForearm']) {
    rig['cloth_'+name]?.quaternion.copy(rig[name].quaternion);
  }
}
