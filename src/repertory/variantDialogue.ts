import type {Performance} from './director';

export type View='two'|'across'|'push'|'lower'|'gate'|'reverse'|'pull'|'high';
export type Business='bow'|'listen'|'lintel'|'shy'|'trace'|'lower'|'turn'|'start'|'lean'|'nod'|'lead'|'join'|'appeal'|'hesitate'|'cover'|'ask'|'deny'|'self'|'settle'|'shield'|'one'|'count'|'return'|'halt'|'weigh'|'span'|'laugh'|'decline'|'host'|'offer'|'erase'|'raise'|'order'|'moon'|'withdraw';
export type Feeling='unsure'|'warm'|'smile'|'shy'|'hope'|'fade'|'shock'|'relief'|'tease'|'ache'|'joy'|'serious'|'firm';
export type Exchange=readonly [speaker:string,listener:string,view:View,
  action:Business,answer:Business,mood:Feeling,reaction:Feeling];

// Cast order follows each line of dialogue, never the screen-left seat.
// Pair each gesture with a delayed, silent reply. A score cannot apply to
// a source beat, a saved episode or another scene with a similar title.
const dialogue:Record<string,Record<string,Exchange>>={
  'original80.018.guide':{
    'if-old-lesson':['baoyu','yuanchun','two','bow','listen','unsure','warm'],
    'if-old-quiz':['yuanchun','baoyu','across','lintel','shy','smile','shy'],
    'if-old-return':['baoyu','yuanchun','push','trace','lower','hope','fade'],
    'if-lamplight':['baoyu','yuanchun','lower','turn','start','shy','shock'],
    'if-lamp-sister':['yuanchun','baoyu','across','lean','nod','relief','hope'],
    'if-lamp-side':['yuanchun','baoyu','gate','lead','join','warm','smile'],
  },
  'original80.034.revisit':{
    'if-message-ask':['qingwen','daiyu','two','appeal','lower','tease','shy'],
    'if-message-care':['daiyu','qingwen','across','hesitate','listen','ache','warm'],
    'if-message-last':['qingwen','daiyu','reverse','cover','shy','tease','smile'],
    'if-linen-correct':['qingwen','daiyu','lower','ask','lower','unsure','ache'],
    'if-linen-pick':['daiyu','qingwen','across','deny','start','hope','unsure'],
    'if-linen-new':['qingwen','daiyu','pull','self','settle','unsure','relief'],
  },
  'original80.037.poetry-club':{
    'if-rhyme-loan':['baoyu','baochai','lower','lean','shield','hope','smile'],
    'if-rhyme-end':['baochai','baoyu','across','one','start','tease','shock'],
    'if-rhyme-find':['baoyu','baochai','push','count','nod','joy','warm'],
    'if-quatrain':['baoyu','daiyu','two','appeal','return','hope','tease'],
    'if-quatrain-law':['daiyu','baoyu','across','halt','lower','tease','fade'],
    'if-quatrain-pay':['baoyu','daiyu','pull','bow','nod','relief','smile'],
  },
  'original80.040.granny-banquet':{
    'if-hire-help':['liulaolao','yuanyang','two','weigh','listen','tease','unsure'],
    'if-hire-who':['yuanyang','liulaolao','across','lean','nod','unsure','smile'],
    'if-hire-pair':['liulaolao','yuanyang','pull','span','laugh','joy','joy'],
    'if-feast-light':['liulaolao','yuanyang','lower','decline','listen','warm','unsure'],
    'if-feast-promise':['yuanyang','liulaolao','reverse','one','settle','tease','smile'],
    'if-feast-host':['liulaolao','yuanyang','push','host','laugh','joy','joy'],
  },
  'original80.050.snow-poem':{
    'if-wind-home':['wangxifeng','liwan','two','halt','start','tease','smile'],
    'if-wind-open':['liwan','wangxifeng','across','offer','nod','tease','unsure'],
    'if-wind-stay':['wangxifeng','liwan','pull','turn','laugh','joy','smile'],
    'if-wind-erase':['wangxifeng','liwan','across','erase','listen','shy','unsure'],
    'if-wind-credit':['liwan','wangxifeng','reverse','appeal','return','serious','tease'],
    'if-wind-large':['wangxifeng','liwan','push','span','laugh','joy','joy'],
  },
  'original80.063.flower-lots':{
    'if-lot-person':['baochai','baoyu','lower','one','raise','tease','unsure'],
    'if-lot-puzzle':['baoyu','baochai','across','hesitate','listen','shy','smile'],
    'if-lot-beholder':['baochai','baoyu','pull','offer','shy','tease','shy'],
    'if-lot-omit':['baochai','baoyu','two','deny','lower','serious','unsure'],
    'if-lot-blurt':['baoyu','baochai','reverse','halt','start','hope','shock'],
    'if-lot-hush':['baochai','baoyu','push','cover','lower','smile','shy'],
  },
  'original80.074.search-bamboo':{
    'if-search-noise':['daiyu','wangxifeng','two','turn','lower','ache','serious'],
    'if-search-answer':['wangxifeng','daiyu','across','lean','start','serious','shock'],
    'if-search-witness':['daiyu','wangxifeng','reverse','halt','settle','firm','serious'],
    'if-search-count':['daiyu','wangxifeng','push','count','listen','firm','unsure'],
    'if-search-surety':['wangxifeng','daiyu','across','self','settle','tease','serious'],
    'if-search-order':['wangxifeng','daiyu','pull','order','lower','firm','relief'],
  },
  'original80.076.tea':{
    'if-moon-ink':['miaoyu','daiyu','lower','shield','lower','tease','warm'],
    'if-moon-round':['daiyu','miaoyu','across','moon','listen','fade','serious'],
    'if-moon-blank':['miaoyu','daiyu','high','withdraw','lower','warm','relief'],
    'if-tea-ask':['miaoyu','xiangyun','two','offer','listen','smile','unsure'],
    'if-tea-hear':['xiangyun','miaoyu','across','listen','return','joy','relief'],
    'if-tea-host':['miaoyu','xiangyun','pull','offer','nod','smile','joy'],
  },
};

export function variantLine(sceneId:string,beatId:string){
  if(beatId.startsWith('if-'))return dialogue[sceneId]?.[beatId];
}
export function variantDialogue(p:Performance,id?:string){
  if(p.side)return;
  const beat=variantLine(p.scene.id,p.beat.id);
  if(!beat||p.visible.length!==2||p.visible[0].id!==beat[0]||p.visible[1].id!==beat[1])return;
  if(id!==undefined&&id!==beat[0]&&id!==beat[1])return;
  return beat;
}
