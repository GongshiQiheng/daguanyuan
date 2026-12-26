import {creekMark,creekFrame} from './creekArrival';
import {studyMark,studyFrame} from './studyVisitsActions';
import {festivalFrame,festivalMark} from './festival';
import {towerMark,towerFrame} from './towerActions';
import {pictureMark,pictureFrame} from './pictureActions';
import {morning,morningPlan,morningMark,morningFrame} from './morning';
import {mossMark,mossShot} from './mossSlip';
import {bambooFrame,bambooMark} from './visitBambooMoves';
import {moonMark,moonPoem} from './craneFlight';
import {chestStep} from './indoorPose';
import {answerAngle,answerMark,doorPosition} from './alternateDoor';
import {departureFrame,departureMark} from './departures';
import {altFan,altFrame,altMark,altWindow} from './alternateMoves';
import type {RepertoryActor, RepertoryBeat, Onlooker} from './data';
import {isSaved,placeForBeat,type StageScene} from './sceneSource';
import playhouses from '../../config/playhouses.json';

import {mix,ease,between,forward,sceneCode,type XYZ,type Lens,type Frame,type PoseMark} from './staging';
import {trackedPortrait,tracksPortrait,type PortraitAnchor} from './portraitFraming';
import {viewpointMark,viewpointFrame} from './viewpoint';
import {blocking,angleFor} from './blocking';
export {between,clamp,ease,mix,sceneCode, type XYZ,type Lens,type Frame} from './staging';
export type SetId = keyof typeof playhouses.sets;
export type Performance = {
  scene: StageScene | typeof morning; detail?:boolean; beat: RepertoryBeat; set: SetId; night: boolean; id: string;
  visible: RepertoryActor[]; away: string[]; second: boolean; side?:Onlooker;
  demoLine?:string;
  demoVoice?:string|null;
  demoBlocking?:(actor:RepertoryActor,t:number)=>PoseMark|undefined;
  demoProps?:(t:number)=>{gate?:number;window?:number;fan?:boolean};
};
const byPlace: Partial<Record<string, SetId>> = {
  xiaoxiangguan: 'study', yihongyuan: 'chamber', hengwuyuan: 'plain', qiushuangzhai: 'hall',
  dicuiting: 'pavilion', aojingxiguan: 'stream', longcuian: 'temple', ouxiangxie: 'bridge',
  nuanxiangwu: 'chamber', qujingtongyou: 'rockery', daoxiangcun: 'snow', luxuean: 'snow',
};
const special: Record<string, SetId> = {
  '018.guide':'threshold','040.tower':'threshold','048.picture':'plain','050.urge':'plain',
  '075.round':'bridge','076.flute':'bridge',
  '001.midautumn':'scholar','002.revisit':'tavern','004.lost-name':'scholar','007.school':'estate','007.revisit':'court',
  '013.advice':'estate','013.tally':'court','025.revisit':'plain','036.revisit':'plain',
  '039.harvest':'court','043.revisit':'well','062.skirt':'trellis',
  '065.revisit':'plain','066.swords':'plain','066.promise-question':'rockery',
  '083.revisit':'threshold','095.revisit':'estate','096.revisit':'peach',
  '099.revisit':'threshold','099.trust':'scholar','100.revisit':'chamber',
  '102.departure':'threshold','102.revisit':'rockery','114.revisit':'plain',
  '004.relatives':'estate', '005.rest':'court', '006.revisit':'estate', '008.revisit':'plain',
  '011.revisit':'rockery','014.revisit':'court','016.revisit':'estate','017.revisit':'bridge','018.revisit':'estate',
  '020.revisit':'chamber','021.revisit':'estate','022.revisit':'estate',
  '026.closed-door': 'gate', '027.farewell': 'gate', '027.butterflies': 'pavilion',
  '028.revisit': 'peach','023.read-west': 'peach', '023.opera': 'wall', '027.burial': 'peach',
  '048.rhyme': 'bamboo', '057.revisit': 'peach', '078.revisit': 'stream', '079.revisit': 'stream',
  '032.revisit':'rockery','034.railing':'bamboo', '037.revisit':'hall','042.revisit':'estate',
  '054.revisit': 'estate', '046.revisit': 'estate', '033.revisit': 'estate', '055.revisit': 'court',
  '056.revisit': 'court', '068.revisit': 'court', '053.revisit': 'court', '075.revisit': 'court',
  '027.messenger': 'plain', '070.peach-club': 'plain', '087.revisit':'bamboo', '108.revisit':'bamboo',
  '055.allowance':'court','050.snow-hill':'snow','024.companion':'wall','026.handkerchief':'rockery',
  '072.revisit':'estate','073.revisit':'plain','074.search-siqi':'chamber','080.revisit':'plain',
  '081.revisit':'bridge','084.revisit':'court','085.revisit':'estate','088.revisit':'estate','089.revisit':'court',
  '090.revisit':'plain','092.revisit':'estate','093.revisit':'wall','101.revisit':'rockery','105.revisit':'estate',
  '106.revisit':'wall','107.revisit':'estate','111.revisit':'gate','115.revisit':'court','115.reflection':'chamber',
  '117.revisit':'wall','118.revisit':'chamber','119.revisit':'wall',
  '071.revisit': 'wall', '058.revisit': 'rockery', '062.revisit': 'peonies', '070.revisit': 'peach',
  '001.dream-jade':'vision','003.arrival':'sedan','003.revisit':'estate','003.first-meeting':'estate',
  '003.quarters':'screenroom','004.revisit':'court','004.verdict':'scholar','005.revisit':'hall',
  '005.leaves':'hall','005.song':'vision','006.gift':'estate','007.forgotten':'plain',
  '009.quarrel':'school','009.revisit':'school','010.revisit':'rest','012.revisit':'rest',
  '013.revisit':'rest','015.revisit':'sedan','019.revisit':'green','024.revisit':'threshold','025.lamp':'plain',
  '028.exchange':'bridge','028.missing-pendant':'chamber','030.revisit':'roses','032.confidant':'rockery',
  '033.summons':'court','034.entrusted':'rest','035.revisit':'rest','037.invitations':'bridge',
  '030.dismissal':'plain','032.well-news':'rockery','032.consolation':'plain',
  '033.distracted':'court','033.accusation':'threshold','033.second-gate':'threshold',
  '080.shelter':'plain','103.companion':'plain','110.mourning':'plain','111.loss':'estate',
  '040.painting':'bridge','041.granny-sleep':'rest','045.swallows':'study','045.delivery':'study',
  '047.revisit':'crossing','049.invitation':'bridge','051.revisit':'rest','052.revisit':'rest',
  '057.explanation':'rest','064.offer':'plain','065.ceremony':'sedan','066.return-gift':'plain',
  '067.questioning':'chamber','069.revisit':'green','074.pouch':'estate','075.rice':'estate',
  '077.goodbye':'plain','077.revisit':'cottage','079.hometown':'plain','080.rename':'plain',
  '080.grievance':'estate','082.revisit':'green','096.switch':'estate','097.revisit':'green',
  '097.veil':'wedding','098.revisit':'green','098.last-words':'study','103.revisit':'moss',
  '069.grief':'plain','103.soup':'green','117.take-jade':'chamber','120.snowfield':'shore',
  '104.revisit':'sedan','109.revisit':'rest','110.revisit':'rest','112.revisit':'cell',
  '113.entrust':'rest','113.revisit':'rest','116.revisit':'vision','119.news':'estate','120.revisit':'boat',
};
export function setFor(scene: StageScene, beat?:RepertoryBeat) {
  if(isSaved(scene)) {
    // This is a stage adaptation, not a new location in the story.
    if (!scene.placeId) return null;
    const set = byPlace[scene.placeId] ?? ({daguanyuan_gate:'wall',daguanlou:'estate',tubishanzhuang:'bridge'} as Partial<Record<string,SetId>>)[scene.placeId];
    if(!set) return null;
    const choice = set==='snow'?'plain':set==='pavilion'?'bridge':set;
    return Object.hasOwn(playhouses.sets, choice)?choice:null;
  }
  const code = sceneCode(scene);
  // Stage the identified witnesses. The missing child, reported shrine,
  // unknown speaker and images from the poem are never cast as actors.
  if(code==='001.revisit')return 'threshold';
  if(code==='006.into-town')return beat?.id==='moment'?'cottage':'threshold';
  if(code==='023.moving-in')return 'estate';
  if(code==='039.revisit')return beat?.id==='coins'||beat?.id==='moment'?'court':'estate';
  if(code==='066.revisit')return beat?.id==='dream'?'plain':'temple';
  if(code==='078.flower-spirit'||code==='078.requiem')return 'stream';
  if(code==='079.match')return beat?.id==='moment'?'estate':'bridge';
  if(code==='003.arrival'&&beat?.id==='porters')return 'threshold';
  if(code==='007.forgotten'&&beat?.id!=='box')return 'threshold';
  if(code==='032.confidant')return beat?.id==='advice'?'chamber':beat?.id==='overhear'?'wall':'rockery';
  if(code==='033.intercede')return beat?.id==='rebuke'?'court':'scholar';
  if (code==='040.visit-bamboo'&&beat?.id==='slip')return 'moss';
  const key = special[code] ?? (scene.placeId && scene.certainty !== 'display_only' && byPlace[scene.placeId]);
  return key && Object.hasOwn(playhouses.sets, key) ? key : null;
}
export function canPerform(scene:StageScene, available: Set<string>) {
  return scene.beats.some(beat=>!!stagePlan(scene,beat,available,true));
}

// The same chapter can span a whole day or several days. Only the search
// itself in 74 is after supper. The pouch and next day's inquiry stay lit.
const nightScenes = new Set([
  '018.guide','075.round','076.flute',
  '001.midautumn','003.quarters','007.school','013.revisit','018.revisit','022.revisit',
  '025.lamp','026.closed-door','027.farewell','028.missing-pendant','031.revisit',
  '034.entrusted','034.railing','034.revisit','037.plan-chrysanthemum','045.revisit','045.delivery',
  '051.revisit','052.revisit','054.revisit','063.flower-lots','065.ceremony','069.revisit','071.revisit',
  '074.search-chest','074.search-bamboo','074.tanchun-protest','074.search-ruhua','074.search-siqi',
  '075.revisit','076.moon-poem','076.miaoyu-arrives','076.tea','078.requiem','078.revisit','079.revisit',
  '080.grievance','082.revisit','087.revisit','092.school-leave','097.veil','098.revisit',
  '101.revisit','108.revisit','109.revisit','111.loss','119.news',
]);
const nightMoments = new Set(['001.revisit','006.into-town','039.revisit']);

// In the reviewed score the first three roles also carry the compact cut.
export function stagePlan(scene: Performance['scene'], beat: RepertoryBeat, available: Set<string>, compact: boolean): Performance | null {
  if('origin' in scene&&scene.origin==='garden'){
    return morning.beats.includes(beat)&&available.has(morning.characterIds[0])?morningPlan(beat,false):null;
  }
  scene=placeForBeat(scene,beat);
  const set = setFor(scene,beat);
  if (!set) return null;
  const cast = beat.actors.filter(a => available.has(a.id));
  const gathering=scene.id==='original80.037.poetry-club'&&beat.id==='gather';
  const visible = cast.slice(0, compact ? 3 : gathering ? 7 : 5);
  if (!visible.length) return null;
  const code = sceneCode(scene);
  const night = !isSaved(scene) && (nightScenes.has(code) ||
    (nightMoments.has(code) && beat.id==='moment') ||
    (code==='048.learn-poetry' && (beat.id==='ask'||beat.id==='teach')));
  return {set, scene, beat, visible, night, id: scene.id + '/' + beat.id,
    away: beat.actors.filter(a => !visible.includes(a)).map(a => a.id),
    second: beat.id.startsWith('if-')?visible[0].slot==='inner':set === 'gate' && beat.id === 'call-2' || set === 'pavilion' && ['open','believe'].includes(beat.id)};
}

export function propState(p: Performance, t: number) {
  const name = p.beat.id;
  return {
    gate: p.id==='cheng120.111.revisit/moment'?ease(t,.644,.797):doorPosition(p,t)??(p.set === 'gate' && name === 'part' ? 1-ease(t, .75, 1) : 0),
    window: altWindow(p,t)??(name === 'open' && p.set === 'pavilion' ? ease(t, .28, .88) :
      p.id==='original80.027.visitors/moment'||p.set === 'bamboo' || name === 'pretend' || name === 'believe' ? 1 : 0),
    chest: name === 'open' && p.scene.id.endsWith('search-chest') ? ease(t, .3, .85) : name === 'empty' ? 1 : 0,
    crane: p.set === 'stream' && name === 'crane' ? ease(t, .06, .98) : 0,
    knock: p.set === 'gate' && name === 'call-1' ? between(t, .16, .739) : 0,
    fan: p.set==='pavilion'&&(altFan(p,t)!==undefined||['chase','hear','pretend'].includes(name)||p.side==='outer'&&name==='open'),
    blossoms: p.set === 'peach' || p.set === 'gate',
    snow: p.set === 'snow'||p.set==='boat'||p.set==='shore',
    ...p.demoProps?.(t),
  };
}

function ordinaryPosition(p: Performance, a: RepertoryActor): [number, number] {
  const count = p.visible.length;
  if (count === 1) return [0, 0];
  const gap = count > 2 ? 1.03 : .64;
  switch (a.slot) {
    case 'left': return [-gap, count === 2 ? .08 : .12];
    case 'right': return [gap, count === 2 ? -.02 : .03];
    case 'behind': return [-.56, -.82];
    case 'seat': return [.61, -.78];
    default: return [0, count > 2 ? -.16 : 0];
  }
}
/** Pure blocking: reconstruct any frame without reversing a world command. */
export function actorMark(p: Performance, a: RepertoryActor, t: number): PoseMark {
  const mark=p.demoBlocking?.(a,t);
  if(mark)return mark;
  const b = p.beat.id;
  if(p.scene.id===morning.id)return morningMark(b,t);
  const specialMark=creekMark(p,a,t)??studyMark(p,a,t)??festivalMark(p,a,t)??towerMark(p,a,t)??pictureMark(p,a,t)??bambooMark(p.id,a.id)??answerMark(p,a,t)??altMark(p,a,t)??(p.side?viewpointMark(p,a,t):undefined)??departureMark(p,a,t)??blocking(p,a,t);
  if(specialMark)return specialMark;
  if (p.scene.id.endsWith('poetry-club')&&b==='gather'){
    // A fan of three in front, four at the back. Baoyu enters from the
    // left before Li Wan arrives at the right of the table.
    const large=p.visible.length>3;
    const person=large?1.32:1.01;
    const turns=ease(t,.65,.81);
    switch(a.id){
      case 'baoyu': return forward(-person-1.39*(1-ease(t,0,.29)),.114+.36*(1-ease(t,0,.29)),
        1.55-.58*ease(t,.16,.31),between(t,0,.31),.113*turns);
      case 'liwan': return forward(person+2.13*(1-ease(t,.65,.99)),.103+.47*(1-ease(t,.67,.98)),
        -1.84+.79*ease(t,.82,1),between(t,.65,1),.119);
      case 'tanchun': return forward(.022,-.045,-.33+.72*turns,0,-.26+.54*turns,-.067*between(t,.28,.59));
      case 'baochai': return forward(-.67,-.948,.51,0,.19+.24*turns);
      case 'daiyu': return forward(.693,-.931,-.55+.42*turns,0,-.093+.52*turns);
      case 'xichun': return forward(-1.984,-.89,.91,0,.18);
      case 'yingchun': return forward(1.973,-.84,-1.04,0,.33*turns);
    }
  }
  if(p.scene.id.endsWith('031.revisit')){
    if(b==='gather'){
      if(a.id==='jiahui')return forward(-.167,.085,.73,0,0,.36);
      return a.id==='qingwen'?forward(.84,-.12,-1.14):forward(-.78,-.679,1.106);
    }
    if(a.id==='sheyue')return forward(-.16,-.921+.413*ease(t,0,.32),.42,between(t,0,.31));
    return a.id==='qingwen'?forward(.502,.106,-.614,0,.125,.321):forward(-.446,.101,.852,0,.19,.114);
  }
  if(p.scene.id.endsWith('029.revisit')){
    if(b==='cut'){
      if(a.id==='daiyu')return forward(.063,-.78+.856*ease(t,0,.21),-.19,between(t,.01,.213),-.12,.234);
      if(a.id==='xiren')return forward(-.713,.119,1.29,0,-.19,.12);
      if(a.id==='zijuan')return forward(.813,.091,-1.28,0,.17,.21);
      return forward(-.543,-.776,.69);
    }
    return a.id==='xiren'?forward(-.621,0,.72):a.id==='baoyu'?forward(.498,.046,-1.30):forward(.072,-.777,.089);
  }
  if(p.scene.id.endsWith('062.skirt')){
    if(a.id==='baoyu')return forward(.08,-.944,2.13*ease(t,.56,.91));
    return a.id==='xiren'?forward(-.554,.098,.76,0,.09,.18):forward(.555,.092,-.784,0,.067,.29);
  }
  if(p.scene.id.endsWith('flower-lots')){
    if(b==='draw'&&a.id==='baochai'){
      const turn=ease(t,.291,.589);
      return forward(-.521,.113,.043+.677*turn,0,.16-.34*turn,.318-.128*turn);
    }
    if(b==='return'&&a.id==='xiangyun')return forward(.01,-.052,-.25,0,0,.206);
    const side=a.id==='baochai'?-1:1;
    return forward(side*(b==='return'?.709:.521),.024,-side*.72,0,.18*side,.19);
  }
  if(b==='pass'&&p.scene.id.endsWith('076.tea')){
    if(a.id==='miaoyu')return forward(.073,.048,-.626);
    return a.id==='daiyu'?forward(-.943,.083,.807,0,.07,.22):forward(.931,.061,-1.21,0,-.07,.175);
  }
  if(b==='deliver')return a.id==='qingwen'?forward(-.55,.071,1.03):forward(.56,.073,-.711,0,0,.112);
  if(b==='protest'){
    if(a.id==='wangshanbaojia')return forward(1.82-1.27*ease(t,0,.505)+.242*ease(t,.66,.91),.072,-1.76+.52*ease(t,.66,.82),between(t,0,.53),.17);
    if(a.id==='tanchun')return forward(-.101,.034,.863,0,.183);
    return forward(-1.167,-.086,1.02);
  }
  if(p.id===mossShot)return mossMark(a.id,t);
  if(b==='teach'){
    if(a.id==='zijuan')return forward(-.01,-1.163+1.168*ease(t,0,.24),.41+.38*ease(t,.119,.257),between(t,0,.24),.11,.204);
    return a.id==='daiyu'?forward(-.94,.03,.867):forward(.953,.047,-.83,0,.04,.23);
  }
  if(b==='review'&&p.scene.id.endsWith('learn-poetry')){
    if(a.id==='xiangling')return forward(-.826,.116,1.07,0,.052,.216-.137*ease(t,.55,.83));
    if(a.id==='daiyu')return forward(.054,.076,-.38,0,-.08);
    if(a.id==='baoyu')return forward(.978,-.05,-.907,0,-.08,.11);
    return forward(.537,-.951,-.31,0,0,.12);
  }
  if (p.scene.id.endsWith('026.handkerchief')) {
    const first=a.id==='jiayun';
    return forward((first?-1:1)*((first?.435:.463)+.39*(first?1-ease(t,0,.29):ease(t,.75,.98))),0,
      (first?1:-1)*1.31,first?between(t,0,.27):between(t,.79,1),0,.21*between(t,.21,.77));
  }
  if (p.set === 'gate') {
    if (b === 'part') {
      if (a.id === 'daiyu') return forward(1.70, 1.32, -1.85, 0, -.24);
      if (a.id === 'baoyu') return forward(-.44, -.27, .36);
      if (a.id === 'xiren') return forward(.61, -.43, -.48);
      return forward(-1.96*ease(t,.42,.94), -.08+1.91*ease(t,.02,.78), -.51, between(t,0,.94));
    }
    if (b === 'call-2') return forward(-.39, -.78, .90, 0, .21-.35*ease(t), .04);
    if (b === 'call-1') {
      const k = ease(t, 0, .25);
      return forward(mix(-.43, 0, k), mix(1.21, .51, k), 2.65-.15*ease(t,.66,.95), 1-k, -.19*ease(t,.56,.94));
    }
    if (b === 'reply-2') return forward(.02, .51+.27*ease(t,.2,.84), 2.51-.64*ease(t,.3,.99), 0, -.21*ease(t), .25*ease(t,.39,.91));
    const walk = ease(t,.37,.9);
    return forward(.04+1.63*walk, .71+.794*walk, 2.31-1.894*ease(t,.165,.893), between(t,.335,.898), -.274+.16*walk,.053+.326*walk);
  }
  if (p.set === 'pavilion' || p.set === 'bamboo' && p.beat.actors.some(a=>a.slot.startsWith('window.'))) {
    if (a.slot === 'window.outer') {
      if (b === 'chase'){
        const stop=ease(t,.733,.96);
        return forward(-1.96+1.63*ease(t,.04,.94)-.02*stop,
          1.63-.99*ease(t,.02,.92)+.118*stop,2.02+.02*stop,between(t,0,.97),.21*Math.sin(7*t)*(1-stop));
      }
      if (b === 'pretend') return forward(-.32+2.27*ease(t,.19,.93), .846+.11*Math.sin(t*6), 1.91, between(t,.2,.91), .49);
      return forward(p.set === 'bamboo' ? .79 : -.35, p.set === 'bamboo' ? 1.08 : .758, 2.04, 0, .31*ease(t), .05);
    }
    if (a.slot === 'window.inner') return forward(-.46, -.78, .93);
    if (a.slot === 'center') return forward(.82,-1.27,-1.05);
    if(b==='open'){
      if(a.id==='xiaohong')return forward(.436,-.744+.437*between(t,.059,.811,.165),-.572,between(t,.047,.247,.096),-.231,-.118*ease(t,.311,.847));
      return forward(-.412,-.74+.393*between(t,.05,.95,.192),.302,between(t,0,.242),.104,-.119*ease(t,.24,.74));
    }
    if (a.slot === 'left') return forward(.58, -.73, b === 'believe' ? -1.78 : -1.12, 0, -.28);
    return forward(-.53, -.74, b === 'believe' ? 1.68 : .95, 0, .23);
  }
  // Leave the rear of the trunk clear of the folded skirt in both sets.
  if(p.id==='original80.074.search-bamboo/spare'&&a.id==='daiyu')return forward(-.64,-.03,1.03);
  if (p.scene.id.endsWith('search-chest') && b==='empty' && a.id==='qingwen')
    return forward(0,chestStep(t),.05,0,.54*ease(t,.65,.96),-.49+.86*ease(t,.31,.537)-.37*ease(t,.678,.826));
  if(p.scene.id.endsWith('search-chest')&&b==='open'){
    if(a.id==='xiren')return forward(-.007-1.112*ease(t,.31,.683),.128,-.064,between(t,.287,.72,.121),.14,.218);
    if(a.id==='wangxifeng')return forward(-1.76,-.299,.79);
    return forward(.812,.089,-.91);
  }
  if (a.cue === 'write') return forward(-.047,p.set==='snow'?.419:.304,-.09,0,-.024,.342);
  if (p.visible.some(v=>v.cue==='write')) {
    const n=p.visible.filter(v=>v.cue!=='write').indexOf(a);
    const side=n%2?1:-1;
    return forward(side*(.935+(n>1?.48:0)),n>1?-.86:-.163,-side*.79,0,-side*.09,.171);
  }
  let [x, z] = ordinaryPosition(p, a);
  if(p.scene.id===moonPoem)return moonMark(b,a.id,t);
  if(p.id==='original80.040.granny-banquet/plan'&&a.id==='liwan')return forward(0,-.56,0);
  if(b==='laugh'&&a.id==='baoyu'){
    return forward(-.06-.22*ease(t,.21,.82),-.04,-.55,-.03,-.28,.28*ease(t,.1,.67));
  }
  if(b==='laugh'&&a.id==='jiamu')return forward(-.563,-.777,.547,0,.104,.169);
  if(b==='laugh'&&a.id==='daiyu')return forward(.904,-.293,-.347,0,-.136,.246);
  if(b==='laugh'&&a.id==='xiangyun')return forward(-1.201,.043,.713,0,.097,.071);
  if(b==='egg'&&a.id==='liulaolao')return forward(0,.212,.16,0,.07,.23+.23*ease(t,.51,.9));
  if(p.set==='peach'&&b==='read')return forward(-1.574,-.265,.63,0,-.06,.06);
  if(p.scene.id.endsWith('057.revisit')){
    if(a.id==='baoyu')return forward(-1.572,-.249,.874,0,.13,.143*ease(t,.55,.89));
    if(a.id==='zijuan')return forward(-.32+.855*(b==='fetch'?ease(t,.15,.97):0),.124,b==='fetch'?1.27:-1.18,b==='fetch'?between(t,.14,.96):0);
    return forward(-.85,-.883+.729*ease(t,.02,.66),-.93,between(t,0,.66));
  }
  if(p.scene.id.endsWith('opera'))return forward(.153,-.203,
    b==='tap'?.89-1.99*ease(t,.24,.63):.82,0,-.33,b==='sit'?.214:-.085);
  if (p.set==='bamboo') z+=1.03;
  if (p.set==='wall') z+=.43;
  if (p.scene.id.endsWith('learn-poetry') && a.slot === 'behind') {x=-.32;z=-.98;}
  if (p.scene.id.endsWith('learn-poetry') && a.id === 'xiangling') x = p.visible.length>2?-1.1:-.67;
  if (p.scene.id.endsWith('learn-poetry') && a.id === 'daiyu') x = p.visible.length>2?1.06:.67;
  if (p.scene.id.endsWith('read-west') && ['share','tease'].includes(b)){
    if(a.id==='daiyu')return forward(.557,.041,b==='share'?-.56:-1.19+1.94*ease(t,.187,.53)-1.2*ease(t,.61,.94),0,.14,b==='share'?.22:.096);
    return forward(-.556,.021,b==='share'?.85:1.147,0,.04,.316*between(t,.34,.8));
  }
  const entering = a.cue === 'walk', leaving = a.cue === 'leave';
  const walk = entering ? 1-ease(t,.03,.72) : leaving ? ease(t,.15,.97) : 0;
  const side = x > 0 ? 1 : -1;
  const face = x === 0 ? .2 : -side * (p.visible.length === 2 ? 1.03 : .82);
  x += side*walk*(Math.abs(x) > .01 ? 1.01 : .47);
  z += walk*(p.visible.length > 1 && a.slot === 'center' ? -1.1 : .52);
  const yaw = mix(face, leaving ? side*.97 : -side*1.52, ease(walk,0,.64));
  const look = a.cue === 'turn' ? -.61*ease(t,.2,.66) : a.cue === 'observe' ? .24*Math.sin(5*t) : a.cue === 'listen' ? -.04 : 0;
  return forward(x, z, yaw, entering ? between(t,0,.74) : leaving ? between(t,.13,.99) : 0, look);
}

export function viewAt(p: Performance, t: number, aspect: number, lens: Lens, head?:PortraitAnchor): Frame {
  const b = p.beat.id;
  if(p.scene.id===morning.id)return morningFrame(b,t,aspect,lens);
  const frame = (eye: XYZ, aim: XYZ, fov = 34) => ({eye, aim, fov});
  const wide = lens === 'wide';
  let view: Frame;
  if (p.set === 'gate') {
    switch (b) {
      case 'part': {
        // Let the departing guest go out of frame. Stay outside with Daiyu
        // as the door closes, including on a narrow three-person stage.
        const outside=p.visible.some(a=>a.id==='daiyu');
        const turn=outside&&!wide?ease(t,.52,.961):0;
        // The lane ends at z=5.18. Pulling back through its plaster
        // wall used to hide the whole farewell in the opening seconds.
        const narrow=(1-ease(aspect,.56,1.19))*(1-turn);
        const offset=outside?.641*narrow:0;
        view=frame([.621+1.1*narrow+1.839*turn,1.57,(wide?4.91:4.77)-.57*turn],
          [offset+1.52*turn,1+.215*turn,.36+.86*turn],wide?44:41-11*turn);
        break;
      }
      case 'call-2': view = frame([1.76,1.48,-1.31],[-.26,1.28,-.62],29); break;
      case 'reply-2': view = frame([1.50,1.51,1.01],[0,1.32,.62],30); break;
      case 'laughter': {
        const trail=ease(t,.368,.9);
        view=frame([2.358-.171*trail,1.434,3.25-.334*trail],[.024+1.64*trail,1.232+.076*trail,.883+.65*trail],35-5*trail);break;
      }
      default: view = frame([2.26-.32*t,1.42,2.45-.61*t],[.04,1.15,.50],32);
    }
    if (wide&&b!=='part') view = frame([1.30,1.63,p.second ? -4.75 : 4.75],[0,1.18,p.second ? -.4 : .4],37);
  } else if (p.set === 'pavilion' || p.set === 'bamboo') {
    view = p.second ? frame([-.09,1.51,-3.30],[0,1.22,-.69],31)
      : b === 'chase' ? frame([1.63,1.30,4.36],[-.94+.58*ease(t)+.562*ease(t,.499,.95),1.19+.132*ease(t,.664,1),.92],36)
      : b === 'hear' ? frame([1.13,1.48,1.48],[-.34,1.37,.56],28)
      : b === 'window' ? frame([-1.03,1.58,-2.82],[.03,1.28,.21],34)
      : frame([-.48,1.49,3.86],[.36,1.28,.6],34);
    if(wide){
      // The outer bamboo grove starts before the back of the lane.
      // Widen the lens without pulling it through a stem.
      view=p.set==='bamboo'&&!p.second
        ? frame([-.171,1.586,4.173],[.14,1.107,.52],42)
        : frame([.56,1.7,p.second?-5.1:5.1],[0,1.02,0],39);
    }
  } else {
    const single = p.visible.length === 1, group = p.visible.length > 2;
    const dist = wide ? 5.20 : single ? 2.74 : group ? 4.24 : 3.26;
    const side = (p.scene.chapter+p.scene.beats.indexOf(p.beat)) % 2 === 0 ? 1 : -1;
    view = frame([side*(.78-.24*t),1.51,dist-.22*t],[0,wide ? .9 : group ? 1.04 : 1.19,.02],wide ? 39 : 33);
    if (!wide) {
      if (p.id===mossShot){
        const fall=between(t,.245,.865,.18);
        view=frame([.77-.15*t,1.48+.17*fall,4.34],[.073,.902-.242*fall,.076],35+1.5*fall);
      }
      if (b === 'crane') view = frame([-1.29,1.79,5.22],[.12,1.17+.29*ease(t,.18,.9),-1.12],38);
      if (b === 'water') view = frame([1.004,2.56,3.47],[0,.89,-.94],37);
      if (b === 'verse') view = frame([-.28,1.51,3.45],[.09,1.18,.02],31);
      if (b === 'empty') {
        const tip=ease(t,.245,.647);
        view=frame([1.769-.452*tip,2.34+.129*tip,3.223+.22*tip],[0,.702-.473*tip,.404+.911*tip],39.6+3.2*tip);
      }
      if (b==='open'&&p.scene.id.endsWith('search-chest'))view=frame([.712,2.367,3.359],[-.221-.28*ease(t,.26,.718),.754,.477],36);

      if (b === 'egg') {
        const fall=ease(t,.482,.8);
        view=frame([.624,1.39-.924*fall,2.706],[.14+.199*fall,1.138-.929*fall,.467+.641*fall],32.5);
      }
      if (b === 'laugh') view = frame([-.511,1.66,4.08],[-.021,1.111,0],31.5);
      if (b==='gather'&&p.scene.id.endsWith('poetry-club')){
        const wideCast=p.visible.length>3;
        const span=wideCast?4.97:3.83;
        view=frame([.24-.51*t,1.79,span],[-.26+.58*ease(t,.47,.91),1.041,-.34],34);
      }
      if (b==='ask'||b==='return')view=frame([b==='return'?-.61:.47,1.422,2.73],[0,1.256,.064],31.2);
      if (p.visible.some(v=>v.cue==='write')) view=frame([.92,1.694,2.84],[.05,1.112,.35],34);
      // Capture the attendant standing beyond Baoyu’s shoulder. The
      // compact shot can come closer to the writing hand and incense.
      if(p.id==='original80.037.poetry-club/timer'&&p.visible.length===4)
        view=frame([-.739+.163*t,1.804,3.71],[-.212,1.171,.038],34);
      if(p.set==='peach'&&b==='read')view=frame([.044-.312*t,1.165,2.517],[-1.503,.873,-.198],32);
      if(p.scene.id.endsWith('057.revisit'))view=frame([-.621,1.341,3.357],[-.893,1.023,-.061],34);
      if(p.scene.id.endsWith('opera')&&b==='sit')view=frame([1.346,1.143,2.073],[.124,.989,-.139],27);
      if(p.scene.id.endsWith('031.revisit')&&b!=='gather'){
        const detail=between(t,b==='tear'?.118:.24,.794,.172);
        view=frame([.47,1.354,3.053-.974*detail],[.043+.237*detail,1.185-.119*detail,.08],32-4*detail);
      }
      if(p.scene.id.endsWith('029.revisit')&&b==='cut'){
        const detail=between(t,.184,.843,.157);
        view=frame([.331,1.421,3.228-1.369*detail],[0,1.18-.204*detail,.169],31.3-5.12*detail);
      }
      if(p.scene.id.endsWith('flower-lots'))view=frame([.042,1.36,2.687],[0,1.18,.111],31);
      if(b==='teach')view=frame([.43,1.497,3.473],[.046+.102*t,1.121,.08],33);
      if(b==='review')view=frame([-.113,1.58,3.674],[0,1.186,.02],32);
      if(b==='share'||b==='deliver')view=frame([.12,1.434,2.78],[.044,1.13,.181],32);
      if (p.scene.id.endsWith('handkerchief'))view=frame([.18,1.41,2.62],[0,1.124,.119],33);
    }
  }
  if(wide&&p.id===mossShot)view=frame([.63,1.55,5.12],[.04,.718,.133],38);
  if(wide&&p.set==='peach'&&(b==='read'||p.scene.id.endsWith('057.revisit')))view=frame([.21,1.692,4.62],[-1.096,.831,-.17],36);
  const override=creekFrame(p,t,lens,aspect)??studyFrame(p,t,lens,aspect)??festivalFrame(p,t,lens,aspect)??towerFrame(p,t,lens,aspect)??pictureFrame(p,t,lens,aspect)??bambooFrame(p.id,t,lens,aspect)??answerAngle(p,t,lens)??altFrame(p,t,lens,aspect)??(p.side?viewpointFrame(p,t):undefined)??departureFrame(p,t,lens,aspect)??angleFor(p,t,lens,aspect);
  if(lens==='portrait'&&p.visible.length&&!p.side&&p.set!=='gate'&&p.set!=='pavilion'&&p.set!=='bamboo'
    &&tracksPortrait(p,override))view=trackedPortrait(p,t,actorMark(p,p.visible[0],t),head);
  else if(override)view=override;
  const span = lens === 'portrait' || p.visible.length === 1 ? .95 : p.visible.length === 2 ? 1.34 : 1.57;
  if (aspect < span) view.fov = Math.min(p.set==='gate'&&b==='part'?77:59, 2*Math.atan(Math.tan(view.fov*Math.PI/360)*span/aspect)*180/Math.PI);
  return view;
}
