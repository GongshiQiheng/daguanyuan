import type {RepertoryActor, RepertoryBeat, Onlooker} from './data';
import {isSaved,placeForBeat,type StageScene} from './sceneSource';
import {morning,morningPlan} from './morning';
import {sceneCode,type PoseMark} from './staging';
import playhouses from '../../config/playhouses.json';

// Catalogues, cast lists and the stage must make the same choices. This
// layer contains no actor movement, 3D renderer or audio dependencies.
export type SetId = keyof typeof playhouses.sets;
export type Performance = {
  scene: StageScene | typeof morning; detail?:boolean; beat: RepertoryBeat; set: SetId; night: boolean; id: string;
  visible: RepertoryActor[]; away: string[]; second: boolean; side?:Onlooker;
  siteMark?:(actor:RepertoryActor,t:number)=>PoseMark|undefined;
  siteInscription?:string;
  siteRecord?:'wangxifeng'|'xiaohong'|'filed';
  siteGate?:(t:number)=>number;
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
