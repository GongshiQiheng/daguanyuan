import {useCallback, useLayoutEffect, useRef, useState} from 'react';
import {clothLanding} from './chestMotion';
import {notes as birdNotes} from './morning';
import {actorMark, type Performance} from './director';
import {footfalls} from './footwork';
import {splashAt,landsAt} from './fishing';
import {knocks as ringHits} from './courtVisits';
import {strikes} from './winterActions';
import {jadeAt, roseCount, roseCut} from './stageActions';
import {silkCharacters} from './actorInscription';
import {poemShot} from './oldKerchiefs';

// Generate small mono samples only when heard. Panning, pitch and gain belong
// to the performance, so a repeated footfall does not duplicate the buffer.
const sampleRate = 24000;
const lengths = {
  coin:.296,clap:.197,knock:.34, wood:.24, hinge:.84, step:.22, crunch:.27, page:.43, tear:.49, brush:.24,
  silk:.43, snip:.16, slap:.16, porcelain:.47, drop:.14, splash:.52, wing:.37, cricket:.69, warble:.255,
  jade:.57, soil:.187, stitch:.31, chime:1.57, ember:.71, qin:1.27, broken:.276,
  drum:.409, dizi:.519, grace:.207,
  room:3.46, garden:3.62, shore:4.17, snow:4.238, rain:4.26,
};
type Sound = keyof typeof lengths;
type Air = 'room' | 'garden' | 'shore' | 'snow' | 'rain';
type Cue = {at:number; sound:Sound; pan:number; level:number; pitch:number};
type Clock = {phase:{current:number}; playing:boolean; rate:number};

function atmosphere(plan:Performance):Air {
  if (plan.scene.id.endsWith('045.delivery') || plan.scene.id.endsWith('045.revisit') || plan.id.endsWith('030.revisit/rain')) return 'rain';
  if (plan.set === 'snow' || plan.set === 'boat' || plan.set==='shore') return 'snow';
  if (plan.set === 'roses') return 'garden';
  if (['stream','bridge','crossing','pavilion','peach'].includes(plan.set)) return 'shore';
  if (['gate','wall','bamboo','rockery','lunargate','moss'].includes(plan.set)) return 'garden';
  return 'room';
}

// Keep authored stamps and hoofbeats separate. Never move a tap away from
// its contact to make room for another actor: let the louder tap through.
function walkingSounds(plan:Performance,authored:Cue[]){
  const duration=plan.beat.durationMs/1000;
  if(!(duration>0)||!Number.isFinite(duration)||plan.scene.id.endsWith('.047.revisit'))return [];
  const candidates:Cue[]=[];
  const sound=plan.set==='snow'?'crunch':'step';
  const stamps=authored.filter(c=>c.sound==='step'||c.sound==='crunch');
  for(const [rank,actor] of plan.visible.entries()){
    const steps=footfalls(plan,actor.id);
    const add=(at:number,x:number,level:number,pitch:number)=>{
      if(stamps.some(c=>Math.abs(c.at-at)*duration<.16))return;
      candidates.push({at,sound,pan:x*(plan.second?-.41:.41),level:level/(1+.28*rank),pitch});
    };
    if(steps){
      let last=-Infinity,shift:typeof steps[number]|undefined;
      for(const step of steps){
        if(step.pivot){
          if(step.distance>(shift?.distance??.069))shift=step;
          continue;
        }
        if(step.distance<.034||(step.at-last)*duration<.203)continue;
        const weight=Math.min(1,step.distance/.47);
        const proximity=Math.min(1.07,Math.max(.77,.966+(plan.second?-.08:.08)*step.z));
        add(step.at,step.x,(.044+.073*weight)*proximity*(1-.047*step.side),
          1.041-.059*weight+.027*step.side+.011*(rank%3));
        last=step.at;
      }
      // A planted turn can need several heel adjustments in the pose.
      // Only the largest weight transfer makes a soft sound.
      if(shift&&actorMark(plan,actor,shift.at).stride>.1)add(shift.at,shift.x,.031,1.079);
      continue;
    }
    // A saved or independently staged walk has no shoe track. Use a
    // quiet guide from actual translation. Never build a rig for audio.
    const n=Math.min(96,Math.max(1,Math.round(duration/.412)));
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,m=actorMark(plan,actor,t);
      if(m.stride<=.32)continue;
      const prev=actorMark(plan,actor,i/n),travel=Math.hypot(m.x-prev.x,m.z-prev.z);
      if(travel>.012&&travel<.72)add(t,m.x,.085*Math.min(1,m.stride),.976+.046*(i%2));
    }
  }
  const audible:Cue[]=[];
  for(const cue of candidates.sort((a,b)=>a.at-b.at)){
    const last=audible.at(-1);
    if(last&&(cue.at-last.at)*duration<.165){
      if(cue.level>last.level)audible[audible.length-1]=cue;
    }else audible.push(cue);
  }
  return audible;
}

// The quiet gesture cue predates the shoe track. Keep its original
// eligibility tied to the arm animation, even if the shoes now shuffle.
function quietGesture(plan:Performance){
  const {visible,beat}=plan;
  if(!visible.some(a=>a.cue==='gesture'||a.cue==='turn'))return false;
  const armBeat=Math.PI*1000/(8.15*beat.durationMs);
  for(let i=0;i<256&&(i+.5)*armBeat<.98;i++){
    if(visible.some(a=>actorMark(plan,a,(i+.5)*armBeat).stride>.32))return false;
  }
  return true;
}

/** Contacts are fractions of the same shot used by the rig, not wall-clock delays. */
export function stageCues(plan:Performance):Cue[] {
  const {beat, scene, visible} = plan;
  const cues:Cue[] = [];
  const add = (at:number, sound:Sound, pan:number, level:number, pitch=1) =>
    cues.push({at,sound,pan:Math.min(.88,Math.max(-.88,pan)),level,pitch});
  const shot = scene.id + '/' + beat.id;
  const room = atmosphere(plan);
  if(shot==='thread.027.burial/carry')add(.154,'silk',-.27,.114,.88);
  if(shot==='thread.027.burial/stop')add(.221,'wing',.52,.078,.84);
  if(shot==='thread.028.hillside/fall'){
    add(.34,'silk',-.27,.194,.714);add(.492,'soil',-.186,.143,.761);
    add(.632,'soil',.097,.188,.925);add(.681,'silk',.161,.103,.849);
  }
  if(scene.id==='thread.074.witness'){
    if(beat.id==='cup')add(.267,'porcelain',-.39,.066,.876);
    if(beat.id==='box'){add(.158,'wood',-.071,.122,.722);add(.336,'hinge',.022,.079,1.127);}
    if(beat.id==='shoes')add(.209,'silk',.298,.129,.973);
    if(beat.id==='ask-1'||beat.id==='promise-saw-2')add(.712,'silk',-.113,.132,.793);
  }
  if(plan.siteRecord&&plan.siteRecord!=='filed'){
    add(.573,'page',.236,.101,1.044);add(.81,'wood',.112,.071,1.14);add(.856,'page',.078,.089,.879);
  }
  if(shot==='thread.077.visit/pour'){
    for(const at of [.239,.267,.318,.405,.514,.593,.624,.701,.751]){
      add(at,'drop',.17-.17*at,.055+.019*at,.778+.366*at);
    }
    add(.953,'porcelain',.351,.084,.721);
  }
  if(shot==='thread.077.visit/sip'){
    add(.455,'silk',-.06,.106,.824);add(.969,'porcelain',-.248,.071,.916);
  }
  if(shot==='thread.078.spring/say-1'){
    add(.081,'knock',.024,.181,1.048);add(.144,'hinge',-.114,.115,.925);
    add(.291,'hinge',.254,.09,1.2);add(.63,'warble',-.52,.051);
  }
  if(shot==='original80.018.guide/lead')add(.344,'silk',-.263,.139);
  if(shot==='original80.075.round/sprig'){
    // Behind the screen, the pulse quickens as the stem changes hands.
    for(const [i,at]of [.197,.288,.379,.437,.491,.563,.618,.736,.828,.914].entries())
      add(at,'drum',.418,.167+(i%3===0?.073:0),.98+.046*Math.cos(i*2));
    add(.521,'silk',-.249,.137);
  }
  if(shot==='original80.076.flute/listen'||shot==='original80.076.flute/tears'){
    // Two original pentatonic phrases. The lower reply dwells on the
    // same opening interval before descending to the tonic. Values
    // are seconds, frequency in hertz, and an optional short articulation.
    const reprise=beat.id==='tears';
    const air=reprise?[
      [.419,587],[1.719,659],[2.889,587,1],[3.451,494],[5.073,440],[6.884,392],
    ]:[
      [.331,784],[1.301,880,1],[1.607,988,1],[1.909,1175],[2.582,988],
      [3.37,784,1],[3.78,880],[4.916,659,1],[5.347,784],[6.389,659,1],[6.904,587],
    ];
    for(const [i,[sec,hz,short]]of air.entries()){
      const fade=reprise&&i>=4?.78:1;
      add(sec*1000/beat.durationMs,short?'grace':'dizi',-.64,fade*(short?.081:.108),hz/1568);
    }
  }
  if(shot==='original80.076.flute/slower')add(.682,'porcelain',.16,.124,.92);
  if(shot==='garden.morning/listen'){
    add(birdNotes[0],'warble',.59,.085);
    add(birdNotes[1],'warble',.086,.093,1.192);
    add(.26,'silk',.04,.079);
  }
  if(shot==='original80.006.revisit/moment'){
    add(.41,'chime',.52,.208,.78);add(.58,'chime',.52,.159,.78);
  }
  if(shot==='original80.014.revisit/moment'){
    add(.124,'page',-.467,.16);add(.697,'page',.23,.293,1.457);add(.759,'wood',.064,.096,1.438);
  }
  if(shot==='original80.034.railing/moment')add(.082,'silk',-.381,.162,1.051);
  if(shot==='original80.039.harvest/moment'){
    for(const at of [.017,.042,.071,.108])add(at,'drop',-.2+at*4,.16-at*.43,1.05+at*4);
  }
  if(shot==='original80.053.revisit/moment'){
    add(.208,'porcelain',-.226,.132,.936);add(.461,'silk',.26,.154);add(.74,'silk',-.17,.134,.825);
  }
  if(shot==='original80.058.revisit/moment')add(.076,'ember',-.385,.129,.983);
  if(shot==='original80.060.revisit/moment'){
    add(.447,'page',-.21,.186,1.511);add(.54,'drop',.096,.141,.727);add(.745,'page',.254,.112);
  }
  if(shot==='original80.065.ceremony/moment'){
    add(.209,'wood',.51,.174,.713);add(.593,'silk',0,.239);
  }
  if(shot==='original80.067.questioning/moment'){
    add(.43,'silk',.46,.229);add(.493,'soil',.519,.178,.746);
  }
  if(shot==='original80.074.confirmation/moment')add(.668,'silk',.143,.187);
  if(shot==='cheng120.081.revisit/moment')add(splashAt,'splash',-.3,.487,.81);
  if(shot==='cheng120.081.revisit/catch'){
    add(.168,'drop',-.134,.143);add(.516,'splash',-.153,.284,1.553);
    add(landsAt,'drop',.36,.14,.88);add(.782,'drop',.361,.119,.913);
  }
  if(shot==='cheng120.089.revisit/moment'||shot==='cheng120.090.revisit/moment')add(.224,'silk',-.354,.231);
  if(shot==='cheng120.101.revisit/moment')add(.391,'silk',.12,.236,.83);
  if(shot==='cheng120.111.revisit/moment'){
    for(const at of ringHits)add(at,'knock',.092,.254,1.17);
    add(.646,'hinge',.223,.183,.791);
  }
  if(shot==='cheng120.118.revisit/moment'){
    add(.133,'page',.457,.143);add(.327,'wood',-.12,.107);add(.603,'page',.511,.205,.772);
  }
  if(shot==='original80.026.closed-door/if-unbolt'){
    add(.151,'wood',.094,.185);add(.369,'wood',-.241,.137,.651);
    add(.518,'hinge',-.317,.132,.937);add(.613,'hinge',.347,.094,.826);
  }
  if(shot==='original80.027.butterflies/if-peek'){
    add(.319,'wood',.161,.121,1.154);add(.375,'hinge',.123,.097,1.382);
  }
  if(shot==='original80.027.butterflies/if-back')add(.558,'wood',-.24,.145,1.273);
  if(shot==='cheng120.113.entrust/bracelet'){
    add(.228,'silk',-.33,.216);add(.56,'coin',-.04,.082,1.167);
  }
  if(shot==='cheng120.092.school-leave/word')add(.026,'step',.68,.253);

  if(shot.endsWith('050.brazier/moment'))for(const at of strikes)add(at,'porcelain',.18,.193,.623);
  if(shot.endsWith('049.revisit/moment')){
    add(.213,'jade',.3,.153,1.418);
    for(const at of [.256,.429,.61,.761])add(at,'ember',-.075,.117,1.2);
  }
  if(shot.endsWith('087.revisit/moment')){
    // An original plucked motif played beyond the wall. Stop before the
    // break, with no visual identification of the player.
    for (const [at,pitch] of [[.026,1.12],[.097,1.331],[.173,1.493],[.257,1.12],[.32,1],[.397,1.411],[.458,1.669]]){
      add(at,'qin',-.37,at<.39?.208:.237,pitch);
    }
    add(.573,'broken',-.37,.305);
  }
  if(shot.endsWith('009.revisit/moment')){
    add(.277,'porcelain',-.052,.39,1.94);
    add(.388,'drop',.293,.152,.834);
    add(.649,'wood',-.371,.185);
  }
  if(shot.endsWith('025.lamp/moment'))add(.384,'wood',.13,.269,1.867);
  if(shot.endsWith('035.revisit/moment')){
    add(.379,'porcelain',-.191,.275,1.437);
    add(.438,'splash',-.17,.213,1.53);
  }
  if(shot.endsWith('074.pouch/moment')){
    add(.255,'silk',-.27,.21);add(.413,'step',.139,.187,1.71);
  }
  if (shot.endsWith('036.revisit/release')) {
    add(.269,'wood',-.186,.177,1.58);
    add(.429,'wing',.068,.31,1.33);
    add(.519,'wing',.483,.264,1.24);
    add(.773,'wood',-.218,.21,.92);
    add(.859,'wood',-.13,.28,1.41);
  }
  if (shot.includes('047.revisit/')) {
    // One beat per diagonal hoof pair on the 2.92 metre stride.
    for(let i=-7;i<=7;i++){
      const at=.55+(i*.5-.026)*2.92*.03;
      add(at,'wood',-i*.143,.173*(1-.106*Math.abs(i)),i%2?.668:.763);
      add(at+.013,'step',-i*.143,.142*(1-.111*Math.abs(i)),1.52);
    }
  }
  if (shot.endsWith('003.first-meeting/throw-jade')) {
    // A single hard contact and a much smaller settling tap, no shattering.
    add(.214,'silk',-.27,.13,1.1);
    const {land}=jadeAt(plan,0);
    const pan=jadeAt(plan,land).point[0]*.51;
    add(land,'jade',pan,.4);
    add(.621,'wood',pan,.088,1.48);
  }
  if (shot.endsWith('030.revisit/trace')) {
    // The pin makes eighteen strokes in the earth, never a brush on paper.
    for (let i=0;i<roseCount;i++) add(.125+i*.765/roseCount,'soil',roseCut(i,0)[0]*.77,
      .11+.023*((i*3)%4),.8+((i*7)%9)*.063);
  }
  if (shot.endsWith('030.revisit/rain')) {
    add(.14,'drop',-.62,.081,1.79);
    add(.192,'drop',.47,.085,1.39);
    add(.254,'drop',-.16,.065,1.68);
  }
  if (shot.endsWith('070.revisit/moment')) add(.56,'snip',-.217,.32);
  if (shot.endsWith('052.revisit/inspect')) add(.25,'silk',-.07,.115,.81);
  if (shot.endsWith('052.revisit/thread')) add(.489,'silk',.21,.13,1.27);
  if (shot.endsWith('052.revisit/stitch')) {
    add(.069,'wood',.04,.062,1.55);
    for(let i=0;i<7;i++) add(.12+i*.696/7,'stitch',.09-.049*(i%2),.13-.008*i,.96+.07*(i%3));
  }
  if (shot.endsWith('052.revisit/finish')) {
    // A striking clock offstage. Keep its pitch and direction constant.
    for(const at of [.11,.30,.49,.68]) add(at,'chime',-.51,.17);
    add(.814,'brush',.12,.058,1.23);
  }
  if(shot==='original80.078.requiem/hang'){
    add(.113,'silk',-.09,.131,.836);add(.469,'silk',-.24,.118,.977);add(.728,'wood',-.23,.063,1.63);
  }
  if(shot==='original80.078.revisit/libation'){
    add(.212,'silk',.18,.073,.911);
    for(const at of [.236,.317,.385])add(at,'ember',.392,.089,.957+.174*Math.cos(at*58));
    add(.52,'porcelain',.194,.044,1.091);
    add(.557,'splash',.222,.064,1.42);
    add(.857,'porcelain',.183,.069,.844);
  }
  if(shot==='original80.078.revisit/moment'){
    add(.642,'step',-.671,.11,1.146);add(.834,'step',-.542,.114,.97);
  }
  if(shot==='original80.006.into-town/dust'){
    add(.314,'silk',-.18,.141,1.411);add(.45,'silk',-.17,.117,1.438);
  }
  if(shot==='original80.066.revisit/dream'){
    for(const [at,pitch] of [[.09,1.25],[.132,.923],[.206,1.123],[.708,.984],[.846,1.289]]){
      add(at,'jade',-.34-at*.29,at>.6?.066:.152,pitch);
    }
  }
  if(shot==='original80.066.revisit/salute')add(.198,'silk',-.092,.081,.89);
  if(shot.endsWith('023.moving-in/agree'))add(.248,'clap',-.22,.181,1.04);
  if(shot.endsWith('039.revisit/moment'))add(.214,'clap',.25,.214,.94);
  if(shot.endsWith('039.revisit/coins')){
    for(const at of [.355,.367,.468,.612,.626])add(at,'coin',.13,.071,1+.097*Math.sin(at*52));
  }
  if (shot.endsWith('097.revisit/old-cloth')){
    add(.035,'hinge',.32,.051,1.42);
    add(.126,'wood',.32,.072,1.11);
    add(.203,'silk',.39,.073,1.22);
    add(.41,'silk',.19,.11,.9);
    add(.758,'silk',-.04,.092,1.11);
  }
  if (shot.endsWith('097.revisit/burn-cloth') || shot.endsWith('097.revisit/burn-pages')) {
    const paper=beat.id==='burn-pages';
    add(.489,paper?'page':'silk',.08,.14,paper?1.1:.82);
    for(const [at,level,pitch] of [[.56,.17,1],[.622,.138,1.24],[.709,.097,.88],[.824,.066,1.17]])
      add(at,'ember',.14,level*(paper?1:.69),pitch*(paper?1:.87));
  }
  if (shot.endsWith('097.revisit/remains')) {
    add(.055,'ember',.14,.093,.91);
    add(.164,'ember',.14,.063,1.21);
    if (visible.some(a=>a.id==='xueyan')) {
      add(.244,'wood',.41,.162,.76);
      add(.331,'page',.19,.126,1.4);
      add(.574,'page',.11,.09,1.15);
      add(.812,'step',.22,.179,1.1);
      add(.916,'step',.20,.143,.92);
    }
  }
  if (shot.endsWith('120.revisit/bows') && visible.some(a=>a.id==='baoyu')) {
    // Only the cloak moves with each bow. The visitor is barefoot.
    for(let i=0;i<4;i++) add(.08+.798*(i+.5)/4,'silk',.27,.17-i*.014,.65+.034*(i%2));
  }
  if (shot.endsWith('026.closed-door/call-1')) {
    // Peaks of the arm's positive half-waves in ArticulatedActor.
    for (const i of [0,1,2]) add(.267+(.5+2*i)/13.2,'knock',.08,[.52,.43,.35][i],1+.026*i);
  }
  if (shot.endsWith('027.farewell/part')) {
    add(.77,'hinge',.11,.12,.82); add(.975,'wood',.02,.28,.72);
  }
  if(shot==='original80.027.butterflies/chase'){
    // The two fans of air peak just before the butterfly slips the rim.
    add(.288,'wing',-.264,.144,1.43);
    add(.648,'wing',.153,.121,1.58);
    add(.681,'silk',.20,.089,1.18);
  }
  if(shot==='original80.040.visit-bamboo/slip'){
    add(.153,'step',-.2,.158,.9);
    add(.299,'soil',-.096,.236,1.235);
    add(.356,'silk',.086,.269,1.32);
    add(.402,'step',.14,.254,.627);
    add(.411,'soil',.24,.193,.766);
    add(.638,'silk',.126,.162,.62);
  }
  if (shot.endsWith('027.butterflies/open')) {
    add(.28,'wood',-.12,.16,1.46); add(.35,'hinge',-.12,.15,1.24); add(.869,'wood',-.06,.15,1.22);
  }
  if (shot.endsWith('026.handkerchief/moment')) add(.49,'silk',.04,.12);
  if (shot.endsWith('031.revisit/tear') || shot.endsWith('031.revisit/another')) {
    const another = beat.id === 'another';
    add(another ? .52 : .34,'tear',.29,.33,another ? .84 : 1);
    add(another ? .69 : .51,'tear',.32,.22,1.36);
  }
  if (shot.endsWith('029.revisit/cut')) {
    add(.42,'snip',-.07,.22); add(.57,'snip',.04,.19,1.15);
  }
  if (shot.endsWith('040.granny-banquet/egg')) {
    add(.19,'porcelain',.08,.14);
    add(.512,'wood',.12,.09,1.8);
    add(.751,'drop',.22,.36); add(.899,'drop',.24,.13,1.14);
  }
  if (shot.endsWith('074.search-chest/open')) {
    add(.30,'wood',.07,.23); add(.34,'hinge',.08,.16,.72); add(.84,'wood',.05,.21,.85);
  }
  if (shot.endsWith('074.search-chest/empty')) {
    add(.215,'wood',-.09,.31,.69); add(.34,'silk',-.18,.19,.75);
    for (const i of [0,1,2]) add(clothLanding(i),'silk',[-.31,.34,.14][i],.24-.035*i,1+i*.12);
    add(.94,'wood',.08,.24,.74);
  }
  if (shot.endsWith('074.tanchun-protest/protest')) add(.66,'slap',0,.22);
  if (shot.endsWith('076.moon-poem/water')) add(.64,'splash',-.48,.36);
  if (shot.endsWith('076.moon-poem/verse')) add(.787,'clap',.33,.168,1.06);
  if (shot.endsWith('076.moon-poem/crane')) {
    for (let i=0; i<5; i++) add((Math.PI*.5+2*Math.PI*i)/33,'wing',-.65+.31*i,.17-.023*i,.89+i*.04);
  }
  if (room !== 'room' && plan.night && room !== 'snow' && room !== 'rain') {
    add(.103,'cricket',-.71,.035); add(.716,'cricket',.66,.024,.914);
  }

  const book = visible.find(a=>a.cue==='read' || (a.id==='zijuan' && beat.id==='teach') ||
    (a.id==='xiangling' && beat.id==='return'));
  if (book) add(.38,'page',actorMark(plan,book,.38).x*.44,.17);
  if (plan.id===poemShot) {
    for(const i of [0,2,4,6,7,10,13])add(silkCharacters[i].down,'brush',.09,.075,.89+(i%3)*.12);
  }else if (plan.set!=='roses' && visible.some(a=>a.cue==='write')) {
    for (const i of [0,1,2,4,6,8,9]) add((i+.22)/11,'brush',.09,.075,.89+(i%3)*.12);
  }
  const silk=!cues.length&&quietGesture(plan);
  for(const cue of walkingSounds(plan,cues))add(cue.at,cue.sound,cue.pan,cue.level,cue.pitch);
  if(silk)add(.38,'silk',.06,.08);
  return cues.sort((a,b)=>a.at-b.at);
}

/** Seeded, band-limited noise and damped resonances. No speech or audio files. */
export function stageSample(sound:Sound):Float32Array<ArrayBuffer> {
  const length = Math.round(lengths[sound]*sampleRate);
  const out = new Float32Array(length);
  const tau = 2*Math.PI;
  let seed=0x5a433;
  let slow=0, low=0, mid=0, bright=0, phase=0, peak=0;
  for(let i=0;i<length;i++) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const white = seed/2147483648-1;
    slow+=.021*(white-slow); low+=.094*(white-low);
    mid+=.31*(white-mid); bright+=.74*(white-bright);
    const soft=low-slow, body=mid-low, crisp=bright-mid;
    const t=i/sampleRate, u=i/(length-1);
    const ring=(hz:number,decay:number)=>Math.sin(tau*hz*t)*Math.exp(-decay*t);
    const swell=Math.sin(Math.PI*u);
    let v=0;
    switch(sound) {
      case 'knock':
      case 'wood': {
        const f=sound==='knock'?178:302;
        v=ring(f,21)+.63*ring(f*1.839,32)+.39*ring(f*3.06,45)+.18*ring(f*4.7,50)
          +1.48*(body+crisp)*Math.exp(-t*86)+.13*ring(f*.54,14);
        break;
      }
      case 'hinge':
        phase+=tau*(254+71*u+10*Math.sin(42*t)+6*body)/sampleRate;
        v=swell*(.35+.65*Math.abs(Math.sin(21*t)))*(.27*Math.sin(phase)+.09*Math.sin(3.04*phase)+soft+.27*crisp);
        break;
      case 'step':
      case 'crunch': {
        const contact=Math.exp(-Math.abs(t-.064)*44);
        v=.6*ring(119,32)+.5*ring(201,44)+2*soft*Math.exp(-t*20)+contact*(body+soft);
        if(sound==='crunch') v+=1.8*crisp*swell*(.5+.43*Math.sin(101*t));
        break;
      }
      case 'page':
        v=(soft+.35*body+.28*crisp)*swell*(.31+.69*Math.abs(Math.sin(9*u)))
          +1.12*body*Math.exp(-Math.abs(u-.84)*31);
        break;
      case 'tear':
        // Short, irregular fibre breaks over a lower, sustained paper rasp.
        v=(body+crisp)*swell*(.42+Math.pow(Math.abs(Math.sin(202*t+3*Math.sin(38*t))),6))
          +.41*soft*swell;
        break;
      case 'silk': v=(soft+.59*body+.20*crisp)*swell*swell; break;
      case 'wing': v=(2*soft+body)*swell*swell*(1-u); break;
      case 'brush': v=(body+.74*crisp)*swell*(.68+.29*Math.sin(t*104)); break;
      case 'snip': v=(crisp+.45*body)*Math.exp(-Math.abs(t-.019)*66)+.19*ring(1843,62);break;
      case 'clap': {
        const echo=Math.abs(t-.031);
        v=(body+1.36*crisp+.9*soft)*(Math.exp(-t*56)+.31*Math.exp(-echo*71))+.18*ring(874,57);
        break;
      }
      case 'coin': v=.34*ring(1391,24)+.56*ring(2579,22)+.15*ring(4607,17)+crisp*Math.exp(-127*t);break;
      case 'slap': v=(soft+body+crisp)*Math.exp(-t*35)+.17*ring(458,59);break;
      case 'porcelain': v=.62*ring(1264,13)+.37*ring(2242,16)+.19*ring(3717,33)+body*Math.exp(-94*t);break;
      case 'jade':
        v=.68*ring(488,34)+.42*ring(1539,14)+.32*ring(2807,22)+.19*ring(4148,37)
          +(soft+body+.7*crisp)*Math.exp(-t*91);
        break;
      case 'soil':
        v=(soft+body+.34*crisp)*swell*(.48+.52*Math.abs(Math.sin(67*t+1.1*Math.sin(104*t))))
          +.8*(low+body)*Math.exp(-t*65)+Math.max(0,white-.98)*14*swell;
        break;
      case 'stitch':
        v=(.38*body+.23*crisp+.61*soft)*swell*(1-u)+.23*ring(1170,103)
          +(.41*body+.27*crisp)*Math.exp(-Math.abs(t-.214)*49);
        break;
      case 'qin': {
        const swell=1+.008*Math.sin(26*t)*Math.max(0,1-Math.exp(-7*t));
        const string=.51*ring(148*swell,3.1)+.43*ring(296.6*swell,4.77)+.165*ring(446.7,6.47)
          +.094*ring(598,7.5)+.092*ring(900,9.13);
        v=string+(.332*body+.161*crisp)*Math.exp(-t*74);
        break;
      }
      case 'broken':
        v=(.72*crisp+.74*body)*Math.exp(-t*49)+.475*Math.sin(tau*(881*t-2115*t*t))*Math.exp(-t*26)
          +.43*ring(262,28)+.16*ring(1421,23);
        break;
      case 'chime':
        v=.57*ring(629,3.62)+.31*ring(632,4.3)+.33*ring(1489,5.93)+.18*ring(2614,9.87)
          +.09*ring(4073,17)+(.46*body+.38*crisp)*Math.exp(-t*65);
        break;
      case 'ember': {
        // A short hiss with scattered paper crackles. No sustained flame loop.
        const flicker=.48+.39*Math.sin(32*t+1.8*Math.sin(13*t));
        v=(.81*soft+.35*body+.22*crisp)*flicker*(1-u)
          +(.58*body+crisp)*Math.exp(-t*48)+Math.max(0,white-.996)*173*(1-u);
        break;
      }
      case 'drop': v=.41*ring(330,56)+.33*ring(615,79)+(body+soft)*Math.exp(-t*27);break;
      case 'splash':
        phase+=tau*(533+4100*(t%.071))/sampleRate;
        v=(mid+.47*crisp)*Math.exp(-t*6)+.18*Math.sin(phase)*Math.pow(Math.sin(t*Math.PI/.071),4)*Math.exp(-t*8);
        break;
      case 'drum':
        phase+=tau*(106+33*Math.exp(-28*t))/sampleRate;
        v=.81*Math.sin(phase)*Math.exp(-10*t)+.39*ring(179,17)+.26*ring(271,25)+.23*ring(386,32)
          +.26*(body+.615*crisp)*Math.exp(-94*t)+.16*ring(724,54);
        break;
      case 'dizi':
      case 'grace': {
        // A compact high-pitched sample, transposed down at playback.
        // A breath attack, slight pitch scoop, membrane and a slower
        // vibrato in the tail are synthesised together, not fetched.
        const long=sound==='dizi';
        const wind=Math.sin(43*u+.074*Math.sin(8*u))*u;
        const bend=.996+.006*Math.sin(3.92*u)+(long?.006*wind:0)-.033*Math.exp(-39*u);
        phase+=tau*1568*(bend+.0013*body)/sampleRate;
        const edge=Math.min(1,u/(long?.086:.154),(1-u)/(long?.24:.297));
        const breath=.171*(body+soft)+.598*crisp*Math.exp(-27*u);
        const jet=Math.sin(phase)+.226*Math.sin(2*phase+.29)+.123*Math.sin(3*phase-.064)
          +.074*Math.sin(4*phase+.08)+.057*Math.sin(5.021*phase+.161);
        v=Math.sin(edge*Math.PI*.5)*(.95-.139*u+.083*wind)*(jet+breath);
        break;
      }
      case 'warble': {
        phase+=tau*(1540+735*Math.sin(4*u)+37*Math.sin(123*t))/sampleRate;
        v=(Math.sin(phase)+.122*Math.sin(phase*2)+.07*body)*swell*swell;
        break;
      }
      case 'cricket': {
        const pulse=Math.max(0,Math.sin(t*57));
        v=Math.sin(tau*3370*t+.81*Math.sin(74*t))*pulse*pulse*swell;
        break;
      }
      case 'room': v=(soft+.10*body)*(.83+.16*Math.sin(4*t));break;
      case 'garden': v=(slow+.39*soft+.13*body)*(.66+.24*Math.sin(4*t)+.1*Math.sin(8*t));break;
      case 'shore':
        v=soft*(.75+.23*Math.sin(3.5*t))+body*(.18+.12*Math.sin(4.4*t))+
          .21*crisp*Math.pow(.5+.5*Math.sin(t*7+Math.sin(t*5)),4);
        break;
      case 'rain': v=.65*soft+.44*body+.39*crisp+Math.max(0,white-.994)*61;break;
      case 'snow': v=(slow+.51*soft+.084*body)*(.51+.32*Math.sin(t*1.88)+.14*Math.sin(t*4.42));break;
    }
    const ramp=lengths[sound]>3?.08:.0014;
    v*=Math.min(1,t/ramp,(length-i-1)/(sampleRate*ramp));
    peak=Math.max(peak,Math.abs(v));
    out[i]=v;
  }
  for(let i=0;i<length;i++) out[i]/=Math.max(.001,peak);
  return out;
}

/** One optional audio context per open reader. Only the current shot owns
 * sources. Nothing is scheduled in advance, even when a beat lasts minutes. */
export class StageMixer {
  private readonly bank = new Map<Sound,AudioBuffer>();
  private stopShot?:()=>void;
  constructor(private readonly context:AudioContext) {}

  private sample(sound:Sound) {
    const cached=this.bank.get(sound);
    if(cached) return cached;
    const pcm=stageSample(sound);
    const buffer=this.context.createBuffer(1,pcm.length,sampleRate);
    buffer.copyToChannel(pcm,0);
    this.bank.set(sound,buffer);
    return buffer;
  }

  follow(plan:Performance, clock:Clock, still=false) {
    this.stopShot?.();
    const ctx=this.context;
    const tracks = new Set<AudioBufferSourceNode>();
    const air = atmosphere(plan);
    const airStart = plan.id.endsWith('030.revisit/rain') ? .13 : 0;
    // The audio hook can mount before the actor layout effects. Resolve
    // once on the first advancing frame, after the renderer has its route.
    let cues:Cue[]|undefined = still ? [] : undefined;
    const duration = plan.beat.durationMs;
    let frame = 0;
    let previous = clock.phase.current;
    let active = true;

    const play = (sound:Sound, level:number, pan:number, pitch:number, loop=false) => {
      const source=ctx.createBufferSource();
      source.buffer=this.sample(sound);
      source.loop=loop;
      source.playbackRate.value=pitch;
      const volume=ctx.createGain();
      const panner=ctx.createStereoPanner?.();
      source.connect(volume);
      if(panner) {
        panner.pan.value=pan;
        volume.connect(panner);
        panner.connect(ctx.destination);
      } else volume.connect(ctx.destination);
      if(loop) {
        volume.gain.setValueAtTime(0,ctx.currentTime);
        volume.gain.linearRampToValueAtTime(level,ctx.currentTime+.19);
      } else volume.gain.value=level;
      source.onended=()=>{
        tracks.delete(source);
        source.disconnect();
        volume.disconnect();
        panner?.disconnect();
      };
      tracks.add(source);
      source.start(0,loop?(previous*duration/1000)%source.buffer.duration:0);
      return volume.gain;
    };

    const silence=()=>{
      cancelAnimationFrame(frame);
      for(const source of tracks) {
        source.disconnect();
        source.stop();
      }
      tracks.clear();
    };
    const sync=()=>{
      silence();
      previous=clock.phase.current;
      if(!active || !clock.playing || document.hidden || ctx.state!=='running' || previous>=1) return;
      const beginAir=()=>play(air,air==='room'?.024:.063,0,1,true);
      let gain=previous>=airStart ? beginAir() : null;
      let fading=false;
      const tick=()=>{
        if(!active || !clock.playing || document.hidden || ctx.state!=='running') {silence();return}
        const now=clock.phase.current;
        const advance=(now-previous)*duration;
        // A normal frame is capped at 100ms in useTimeline. Repositioning
        // starts from the new phase, never flushing a backlog of missed cues.
        if(now>=1) {silence();return}
        if(advance<0 || advance>101*clock.rate) {sync();return}
        if(advance>0) {
          if(!gain && now>=airStart) gain=beginAir();
          cues??=stageCues(plan);
          for(const cue of cues) {
            if(previous<cue.at && cue.at<=now) play(cue.sound,cue.level,cue.pan,cue.pitch);
          }
          previous=now;
          const left=(1-now)*duration/clock.rate;
          if(gain && !fading && left<=420) {
            gain.cancelScheduledValues(ctx.currentTime);
            gain.setTargetAtTime(0,ctx.currentTime,Math.max(.012,left/4200));
            fading=true;
          }
        }
        frame=requestAnimationFrame(tick);
      };
      frame=requestAnimationFrame(tick);
    };
    const stop=()=>{
      if(!active)return;
      active=false;
      document.removeEventListener('visibilitychange',sync);
      ctx.removeEventListener('statechange',sync);
      silence();
      if(this.stopShot===stop)this.stopShot=undefined;
    };
    this.stopShot=stop;
    document.addEventListener('visibilitychange',sync);
    ctx.addEventListener('statechange',sync);
    sync();
    return stop;
  }
  dispose() {
    this.stopShot?.();
    this.bank.clear();
    if(this.context.state!=='closed') void this.context.close().catch(()=>{});
  }
}

export type StageSound = {
  enabled:boolean;
  supported:boolean;
  toggle:()=>void;
  mixer:StageMixer|null;
};

/** Call toggle directly from the button. Neither mount nor autoplay can unlock audio. */
export function useStageSound():StageSound {
  const live=useRef<StageMixer|null>(null);
  const [mixer,setMixer]=useState<StageMixer|null>(null);
  const Audio = typeof window==='undefined' ? undefined :
    window.AudioContext ?? (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  const toggle=useCallback(()=>{
    if(live.current) {
      live.current.dispose();
      live.current=null;
      setMixer(null);
      return;
    }
    if(!Audio)return;
    try {
      const ctx=new Audio({latencyHint:'interactive'});
      const session=new StageMixer(ctx);
      live.current=session;
      const opening=ctx.resume();
      setMixer(session);
      void opening.catch(()=>{
        if(live.current!==session)return;
        session.dispose();
        live.current=null;
        setMixer(null);
      });
    } catch {
      live.current?.dispose();
      live.current=null;
      setMixer(null);
    }
  },[Audio]);
  useLayoutEffect(()=>()=>{
    live.current?.dispose();
    live.current=null;
  },[]);
  return {enabled:!!mixer,supported:!!Audio,toggle,mixer};
}

export function useStageAudio(sound:StageSound, plan:Performance|null, clock:Clock, still=false) {
  const {mixer}=sound;
  const {phase,playing,rate}=clock;
  useLayoutEffect(()=>{
    if(mixer && plan && playing) return mixer.follow(plan,{phase,playing,rate},still);
  },[mixer,plan,phase,playing,rate,still]);
}
