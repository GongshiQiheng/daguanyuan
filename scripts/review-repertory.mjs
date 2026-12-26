import {threadInputs,validateGardenThread} from './validate-garden-thread.mjs';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {runnerImport} from 'vite';
import {validateMorning,validateRepertory} from './validate-repertory.mjs';
import {validateRepertoryMotifs} from './validate-repertory-motifs.mjs';
import {validateVariations} from './validate-repertory-variations.mjs';

// An anchor requires a visible action. The fairy has her own dream role.
// Offstage speech or the apparition of a dead relative cannot stand for a living role.
const anchors = [
  ['baoyu', '037.poetry-club', 'first-drafts', 11, '在案前写白海棠诗'],
  ['daiyu', '034.revisit', 'inscribe', 9, '晴雯走后才掌灯题帕'],
  ['baochai', '027.butterflies', 'chase', 4, '持扇追蝶到滴翠亭'],
  ['wangxifeng', '040.granny-banquet', 'plan', 6, '与鸳鸯商议席上取笑'],
  ['qingwen', '074.search-chest', 'empty', 7, '自行倒空箱子'],
  ['xiren', '037.haitang-gifts', 'moment', 25, '在宝玉离屋后酬谢送花人'],
  ['zijuan', '040.visit-bamboo', 'books', 4, '入潇湘馆时掀帘'],
  ['xiangling', '048.learn-poetry', 'return', 10, '读过王维后说起旧日炊烟'],
  ['tanchun', '074.tanchun-protest', 'wait', 9, '开门等候搜检'],
  ['xiangyun', '076.moon-poem', 'crane', 49, '以鹤影续句'],
  ['xiaohong', '027.butterflies', 'believe', 7, '担心谈话被黛玉听去'],
  ['zhuier', '027.butterflies', 'open', 6, '与小红推窗'],
  ['jiamu', '040.visit-bamboo', 'name', 4, '向刘姥姥指明房间主人'],
  ['wangfuren', '018.revisit', 'moment', 15, '在贾母正室与元春相见'],
  ['liulaolao', '040.granny-banquet', 'pause', 7, '起身说笑，众人先是一怔'],
  ['yuanyang', '040.granny-banquet', 'whisper', 6, '私下嘱咐刘姥姥'],
  ['liwan', '037.poetry-club', 'judge', 24, '评白海棠诗'],
  ['yingchun', '037.poetry-club', 'rhyme', 10, '让小丫头抽取韵牌'],
  ['xichun', '037.poetry-club', 'roles', 10, '分工时负责监场'],
  ['miaoyu', '076.tea', 'write', 54, '在栊翠庵续诗'],
  ['pinger', '044.revisit', 'moment', 9, '查看宝玉递来的妆粉'],
  ['jiazheng', '017.naming-path', 'moment', 4, '回头让宝玉题额'],
  ['wangshanbaojia', '074.tanchun-protest', 'protest', 9, '在探春处越众取笑'],
  ['xueyima', '040.window-gauze', 'gauze', 5, '请贾母讲解窗纱'],
  ['yuanchun', '018.revisit', 'moment', 15, '出园后搀贾母与王夫人'],
  ['qiaojie', '092.revisit', 'moment', 2, '向叔叔报读过的书，使用幼童造型'],
  ['qinkeqing', '005.rest', 'moment', 6, '宁府赏梅时向贾母请缨安置宝玉'],
  ['jialian', '065.ceremony', 'moment', 1, '五更时乘小轿来，与尤二姐拜天地'],
  ['jiahuan', '060.revisit', 'moment', 6, '伸手接芳官包的粉'],
  ['zhaoyiniang', '055.allowance', 'moment', 8, '为赏银与女儿争执'],
  ['jiayun', '026.handkerchief', 'moment', 9, '取出自己的手帕交给坠儿'],
  ['jiazhen', '053.revisit', 'moment', 17, '祭祖时献爵'],
  ['youshi', '068.revisit', 'moment', 11, '在宁府上房迎出'],
  ['xuepan', '004.relatives', 'moment', 17, '跟随母亲和妹妹投亲'],
  ['baoqin', '050.snow-hill', 'moment', 114, '披裘立在雪坡，梅瓶由丫鬟抱着'],
  ['siqi', '071.revisit', 'moment', 12, '在角门内向鸳鸯求情'],
  ['zhouruijia', '007.revisit', 'moment', 14, '在宝玉房里送花，答黛玉关于次序的问话'],
  ['daishu', '074.tanchun-protest', 'defend', 9, '抄检时在探春身边，平儿等人帮忙收拾'],
  ['cuilv', '076.tea', 'find', 54, '与紫鹃等进栊翠庵寻人'],
  ['sheyue', '031.revisit', 'another', 6, '笑劝宝玉和晴雯，手里的扇子却被取去'],
  ['jiahui', '031.revisit', 'gather', 6, '拾去破扇'],
  ['mingyan', '084.revisit', 'moment', 5, '以焙茗之名取回窗课递给宝玉'],
  ['zhenshiyin', '001.midautumn', 'gift', 27, '吩咐小童封五十两银子和两套冬衣'],
  ['jiayucun', '002.revisit', 'moment', 11, '进村肆，认出旧识冷子兴'],
  ['lengzixing', '002.revisit', 'moment', 11, '起身迎接贾雨村'],
  ['lingguan', '036.revisit', 'rise', 10, '起身询问贾蔷带来的东西'],
  ['jiaqiang', '036.revisit', 'rise', 10, '提雀笼来给龄官解闷'],
  ['liuxianglian', '066.promise-question', 'ask', 7, '向宝玉打听贾琏娶二房的事'],
  ['youerjie', '065.revisit', 'moment', 7, '与三姐听兴儿说探春的绰号'],
  ['yousanjie', '065.revisit', 'moment', 7, '与二姐追问玫瑰花的含义'],
  ['jiashe', '107.revisit', 'moment', 4, '听贾母分派行路与家用银两'],
  ['lishier', '099.trust', 'moment', 5, '在任所回贾政的话'],
  ['hupo', '040.visit-bamboo', 'slip', 4, '拉住刘姥姥，提醒她小心苔滑'],
  ['qinzhong', '007.school', 'moment', 20, '在宁府与宝玉商议同读义学'],
  ['menzi', '004.lost-name', 'moment', 10, '在退堂后的密谈中说起英莲'],
  ['yinger', '008.revisit', 'moment', 6, '点出金锁与佩玉铭文可相对'],
  ['zhangyoushi', '010.revisit', 'moment', 10, '先诊秦氏右腕，再换左腕'],
  ['jiarong', '010.revisit', 'moment', 10, '请先生坐下，想先叙病情'],
  ['jiarui', '011.revisit', 'moment', 13, '从假山石后迎出，向凤姐请安'],
  ['shuirong', '015.revisit', 'moment', 3, '从腕上卸下念珠赠给宝玉'],
  ['yuchuan', '035.revisit', 'moment', 11, '端着汤听人说话，宝玉伸手碰翻碗'],
  ['nier', '024.revisit', 'moment', 11, '借银给贾芸，不要文契'],
  ['xueyan', '070.revisit', 'moment', 28, '手中的小银剪由紫鹃接去剪断风筝线'],
  ['jinchuan', '007.forgotten', 'confirm', 8, '门外晒太阳，答周瑞家的问话'],
  ['qiguan', '028.exchange', 'pendant', 30, '向宝玉说明琪官是自己的小名'],
  ['liuwuer', '109.revisit', 'moment', 7, '不接宝玉的绵袄，转回铺边披自己的长袄'],
  ['jialan', '009.revisit', 'moment', 7, '按住同桌贾菌要掷回去的砚'],
  ['jiajun', '009.revisit', 'moment', 7, '桌上溅了墨水，抓起砚砖要还手'],
  ['jinrong', '009.quarrel', 'moment', 6, '挣脱茗烟，正要找宝玉与秦钟'],
  ['xiagui', '080.rename', 'moment', 1, '提出把香字换成秋字'],
  ['jinghuan', '005.song', 'moment', 56, '在太虚幻境命小丫鬟取原稿给宝玉'],
  ['huoqi', '001.revisit', 'moment', 27, '受命带英莲去看灯，灯市失散另由字幕交代'],
  ['baner', '006.into-town', 'moment', 8, '清早听姥姥嘱咐进城的事'],
  ['caiming', '014.revisit', 'moment', 9, '奉命念过领牌的帖子'],
  ['xiashouzhong', '016.revisit', 'moment', 3, '传旨召贾政入朝'],
  ['wenguan', '027.visitors', 'moment', 7, '与司棋等人登亭，打断小红与坠儿的私话'],
  ['changshi', '033.summons', 'moment', 3, '以红汗巾追问宝玉'],
  ['chunxian', '034.railing', 'moment', 8, '在栏边晾帕，向晴雯摆手'],
  ['jiajing', '053.revisit', 'moment', 17, '在宗祠主祭'],
  ['jiacong', '053.revisit', 'moment', 17, '与贾琏同献帛'],
  ['wuxindengjia', '055.revisit', 'moment', 7, '依探春的吩咐取来旧账'],
  ['ouguan', '058.revisit', 'moment', 9, '清明蹲在山石后守纸灰'],
  ['fangguan', '060.revisit', 'moment', 6, '另包茉莉粉，纸包落在炕上'],
  ['youlaoniang', '064.offer', 'moment', 30, '转与二姐商量婚事'],
  ['xinger', '065.revisit', 'moment', 7, '说起探春的绰号'],
  ['wangr', '067.questioning', 'moment', 16, '被凤姐唤进来问话'],
  ['xiuju', '073.revisit', 'moment', 6, '追问金凤的下落'],
  ['ruhua', '074.search-ruhua', 'moment', 10, '分说箱中东西是替兄长收着的'],
  ['liwen', '081.revisit', 'float', 4, '在水栏边等鱼浮上来'],
  ['liqi', '081.revisit', 'float', 4, '与邢岫烟一同看鱼'],
  ['xingxiuyan', '081.revisit', 'moment', 4, '听见砖头落水声受惊'],
  ['jiadairu', '089.revisit', 'moment', 3, '见宝玉不穿雀金裘，以为他爱惜衣裳'],
  ['fenger', '090.revisit', 'moment', 8, '头一回送衣未成，回转再与平儿同来'],
  ['shadajie', '096.revisit', 'moment', 7, '说起挨打缘故，无意间泄露婚讯'],
  ['xiping', '105.revisit', 'moment', 1, '吩咐亲友离开，留下本宅的人'],
  ['qiuwen', '108.revisit', 'moment', 8, '带人寻到潇湘馆外，埋怨袭人'],
  ['baoyong', '111.revisit', 'moment', 7, '拦在腰门，不肯放行'],
  ['daopo', '111.revisit', 'moment', 7, '与包勇争执后叩门'],
  ['zhenbaoyu', '115.revisit', 'moment', 7, '面对贾宝玉，谈起显亲扬名之志'],
  ['nuni', '112.revisit', 'moment', 13, '天明起身，发现妙玉不在静室'],
];

// Search terms use simplified spellings. Match the actual collated glyphs
// independently, including two editorial combinations of surname + given name.
const names = new Map([
  ['宝二爷', [19, 5, '寶二爺']],
  ['怡红公子', [37, 24, '怡紅公子']],
  ['颦颦', [3, 22, '顰顰']],
  ['潇湘妃子', [37, 8, '瀟湘妃子']],
  ['蘅芜君', [37, 8, '蘅蕪君']],
  ['凤姐', [3, 18, '鳳姐姐', '据凤姐姐略写']],
  ['凤辣子', [3, 9, '鳳辣子']],
  ['珍珠', [3, 25, '珍珠', '袭人原名，后文贾母身边另有同名丫鬟']],
  ['紫娟', [48, 9, '紫娟', '同一职掌的异写']],
  ['甄英莲', [1, 12, ['甄士隱', '英蓮'], '据父姓和乳名合写']],
  ['英莲', [1, 12, '英蓮', '乳名']],
  ['秋菱', [80, 3, '秋菱', '当回第 1 段已经改名']],
  ['蕉下客', [37, 8, '蕉下客']],
  ['枕霞旧友', [38, 18, '枕霞舊友']],
  ['林红玉', [24, 24, ['本姓林', '小名紅玉'], '据姓氏和小名合写']],
  ['红玉', [24, 24, '紅玉']],
  ['红儿', [27, 6, '紅兒']],
  ['史太君', [40, 0, '史太君']],
  ['稻香老农', [37, 8, '稻香老農']],
  ['菱洲', [37, 8, '菱洲', '在诗社中用作别号']],
  ['藕榭', [37, 8, '藕榭', '在诗社中用作别号']],
  ['元妃', [18, 15, '元妃']],
  ['巧哥儿', [42, 3, '巧哥兒']],
  ['蓉大奶奶', [7, 8, '蓉大奶奶']],
  ['琏二爷', [16, 6, '璉二爺']],
  ['芸二爷', [26, 5, '芸二爺']],
  ['薛大爷', [10, 2, '薛大爺']],
  ['侍书', [29, 4, '侍書', '同一职掌的异写，待书在本剧目于第 37 回登场']],
  ['焙茗', [24, 15, '焙茗', '同一职掌的异名，合并属编辑判断']],
  ['蒋玉菡', [28, 30, ['蔣玉菡', '琪官', '就是我的小名兒'], '同一人，琪官是小名']],
  ['花下女孩', [30, 12, ['女孩子蹲在花下', '簪子'], '据动作暂称，宝玉到第 36 回才认出']],
  ['北静王', [15, 1, '北靜王水溶']],
  ['玉钏儿', [35, 9, '玉釧兒']],
  ['傻大姐儿', [96, 7, '傻大姐兒']],
  ['五儿', [109, 4, '五兒']],
  ['金钏儿', [7, 3, '金釧兒']],
  ['尤老', [65, 1, '尤老和三姐', '独立使用的简称']],
]);

const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const dir = 'reports/acceptance/repertory';
const source = 'data/canon/repertory.json';
const motifSource = 'data/canon/repertory-motifs.json';
const fictionSource = 'data/canon/repertory-variations.json';
const manifest = 'data/canon/corpus/manifest.json';
const sets = 'config/playhouses.json';
const director = 'src/repertory/director.ts';
const planning = 'src/repertory/stagePlan.ts';
const staging = 'src/repertory/staging.ts';
const data = read(source);
const corpus = read(manifest);
const motifs = read(motifSource);
const fiction = read(fictionSource);
const garden = validateMorning();
const counts = validateRepertory(data);
const motifCounts = validateRepertoryMotifs(motifs, data);
const trialCounts = validateVariations(fiction, data);
const people = new Map(data.characters.map(c => [c.id,c]));
const sourceParagraphs = new Map();
for (const {chapter,paragraphs} of corpus.chapters) {
  paragraphs.forEach(({id,text},index) => {
    const key='collated-'+String(chapter).padStart(3,'0')+'-p'+String(index+1).padStart(4,'0');
    if (id !== key || !text.trim()) throw Error('Unexpected collated paragraph ' + id);
    sourceParagraphs.set(id,text);
  });
}
const thread=validateGardenThread(data);
const sourceHashes = paths => [
  '| 文件 | SHA-256 |',
  '|---|---|',
  ...paths.map(path => '| ' + path + ' | ' + hash(path) + ' |'),
];
const models = new Map(data.characters.filter(c => c.modelId).map(c => [c.id, c]));
const available = new Set(models.keys());
if (anchors.length !== available.size || new Set(anchors.map(row => row[0])).size !== available.size) {
  throw Error('Please review the changed model roster');
}
const {module: {stagePlan}} = await runnerImport('./' + director, {configFile: false});
const {module: {costume}} = await runnerImport('./' + staging, {configFile: false});
const variants = read('config/character-extras.json').periodVariants;
const schedule = data.scenes.flatMap(scene => scene.beats.map(beat => ({
  scene, beat,
  wide: stagePlan(scene, beat, available, false),
  compact: stagePlan(scene, beat, available, true),
})));
const marked = schedule.filter(row => row.beat.highlight);
const sizes = marked.map(({beat: {highlight: h}}) => h.end - h.start);
const highlightedParagraphs = new Set(marked.map(row => row.beat.highlight.paragraphId));
const multi = marked.filter(row => row.scene.beats.length > 1);
const door = marked.filter(row => row.scene.id === 'original80.026.closed-door');
const visible = (plan, id) => !!plan?.visible.some(actor => actor.id === id);
const shown = schedule.filter(row => row.wide?.visible.length);
const stageCount = new Set(shown.map(row => row.scene.id)).size;
const stageSets = new Set(shown.map(row => row.wide.set));
const renderedModels = new Set(shown.flatMap(row => row.wide.visible.map(actor => actor.id)));
const compactModels = new Set(schedule.flatMap(row => row.compact?.visible.map(actor => actor.id) ?? []));
const compactShown = schedule.filter(row => row.compact?.visible.length);
const compactChapters = new Set(compactShown.map(row => row.scene.chapter));
const wideChapters = new Set(shown.map(row => row.scene.chapter));
const compactMax = Math.max(...compactShown.map(row => row.compact.visible.length));
if (wideChapters.size !== 120 || compactChapters.size !== 120 || compactMax > 3) throw Error('Incomplete chapter or compact plan');
const unstaged = data.scenes.filter(scene => !shown.some(row => row.scene === scene));
const readingOnly = unstaged.length
  ? '整幕保留读本的有 ' + unstaged.length + ' 幕，包括' + unstaged.map(s => '《' + s.title + '》').join('、') + '。'
  : '每幕都安排了至少一拍具名人物的三维演出。';
const partial = schedule.filter(row => !row.wide && !unstaged.includes(row.scene));
const partialNote = partial.length
  ? '另有 ' + partial.length + ' 拍转入读本，包括' + partial.map(({scene, beat}) => '《' + scene.title + '》' + beat.id).join('、') + '。'
  : '';
const original = data.scenes.filter(s => s.chapter <= 80);
const aliases = data.characters.filter(c => c.aliasFrom);
const allEvidence = new Set(data.scenes.flatMap(s => s.paragraphIds));
const linkedRelations = data.relations.filter(r => data.scenes.some(s =>
  s.chapter === r.chapter && (!r.sceneId || s.id === r.sceneId)
  && s.paragraphIds.some(id => r.paragraphIds.includes(id))
  && [r.fromId, r.toId].every(id => s.characterIds.includes(id) || s.mentionedIds.includes(id))));
const aliasRows = data.characters.flatMap(c => c.aliases.map(name => {
  if (!names.has(name)) throw Error('Missing alias review for ' + name);
  const [chapter, number, expected, note = ''] = names.get(name);
  const record = corpus.chapters[chapter - 1];
  const text = number ? record.paragraphs[number - 1].text : record.title;
  const unlock = c.aliasFrom?.[name] ?? c.chapter;
  if (chapter > unlock || ![expected].flat().every(part => text.includes(part))) {
    throw Error('Check alias reference for ' + name);
  }
  const reference = number ? chapter + ' 回 ' + number + ' 段' : '第 ' + chapter + ' 回标题';
  return '| ' + [c.name, name, unlock + ' 回', reference, note].join(' | ') + ' |';
}));
if (aliasRows.length !== names.size) throw Error('Review the changed alias list');
const rows = [];
const lines = ['角色ID\t角色\t场次ID\t场名\t拍次\t依据段落ID\t布景\t常规模式\t紧凑模式\t动作\t造型ID\t焦点段落ID\t起点（含）\t终点（不含）'];
const variantUse = new Map();
for (const [id, code, beatId, number, note] of anchors) {
  const c = models.get(id);
  const entry = schedule.find(row => row.scene.id.endsWith('.' + code) && row.beat.id === beatId);
  const ref = corpus.chapters[entry.scene.chapter - 1].paragraphs[number - 1];
  if (!entry.beat.paragraphIds.includes(ref.id) || !entry.beat.actors.some(a => a.id === id)) {
    throw Error('Invalid source anchor for ' + id);
  }
  if (!visible(entry.wide,id) || !visible(entry.compact,id)) throw Error('Unstaged anchor for ' + id);
  const appearances = schedule.filter(row => row.beat.actors.some(a => a.id === id));
  const wide = appearances.filter(row => visible(row.wide, id));
  const compact = appearances.filter(row => visible(row.compact, id));
  const status = '两种模式';
  rows.push('| ' + [c.name, entry.scene.title + ' · ' + beatId, entry.scene.chapter + ' 回 ' + number + ' 段',
    note, status, wide.length + ' / ' + compact.length].join(' | ') + ' |');
  for (const row of wide) {
    const {scene, beat} = row;
    const actor = beat.actors.find(a => a.id === id);
    const key = costume(scene, beat.id, id);
    if (key !== id) {
      const variant = variants[key];
      if (variant?.agent !== id || !variant.chapters.includes(scene.chapter)) throw Error('Costume mismatch ' + key);
      const uses = variantUse.get(key) ?? [];
      uses.push(row);
      variantUse.set(key, uses);
    }
    lines.push([id, c.name, scene.id, scene.title, beat.id, beat.paragraphIds.join(' '), row.wide.set,
      '出镜', visible(row.compact, id) ? '出镜' : '转述', actor.cue, key,beat.highlight?.paragraphId,
      beat.highlight?.start,beat.highlight?.end].join('\t'));
  }
}
const variantRows = Object.entries(variants).map(([key, variant]) => {
  const uses = variantUse.get(key) ?? [];
  const compact = uses.filter(row => visible(row.compact, variant.agent));
  if (!compact.length) throw Error('Missing compact appearance for ' + key);
  const scenes = [...new Set(uses.map(({scene}) => scene.chapter + ' 回' + scene.title))];
  return '| ' + [variant.name, key, scenes.join('、'), uses.length + ' / ' + compact.length].join(' | ') + ' |';
});

// A paragraph can support multiple shots or merely give context. Count its
// public source id once per scope. Only a visible shot with a focus qualifies.
function coverage(chapters) {
  const numbers = new Set(chapters.map(c => c.chapter));
  const scenes = data.scenes.filter(s => numbers.has(s.chapter));
  const entries = schedule.filter(s => numbers.has(s.scene.chapter));
  const referenced = new Set(scenes.flatMap(s => s.paragraphIds));
  const focused = (mode, several=false) => entries.filter(e => e[mode]?.visible.length &&
    e.beat.highlight && (!several || e.scene.beats.length > 1)).map(e => e.beat.highlight.paragraphId);
  const wide = new Set(), repeated = new Set();
  for (const paragraph of focused('wide')) {
    if (wide.has(paragraph)) repeated.add(paragraph);
    wide.add(paragraph);
  }
  const visibleIds = new Set(entries.flatMap(e => e.wide?.visible.map(a => a.id) ?? []));
  const actors = new Set(entries.flatMap(e => e.beat.actors.map(a => a.id)));
  const voices = new Set(entries.flatMap(e => e.beat.voices));
  const participants = new Set([...actors, ...voices]);
  const mentioned = new Set(scenes.flatMap(s => s.mentionedIds));
  const total = chapters.reduce((n,c) => n + c.paragraphs.length,0);
  return {
    total, referenced, wide, repeated, compact: new Set(focused('compact')), multi: new Set(focused('wide',true)),
    scenes, beats:entries.length, visibleIds, participants,
    offscreen:[...actors].filter(id => !visibleIds.has(id)),
    voiceOnly:[...voices].filter(id => !actors.has(id)),
    mentionOnly:[...mentioned].filter(id => !participants.has(id)),
  };
}
const full = coverage(corpus.chapters);
const fraction = (n,total) => (100*n/total).toFixed(1) + '%';
const numbers = ids => [...ids].map(id => Number(id.slice(-4))).sort((a,b) => a-b).join('、') || '—';
const namesIn = (ids,chapter) => [...ids].map(id => {
  const c = people.get(id);
  return c.earlyName && chapter < c.earlyName.before ? c.earlyName.name : c.name;
}).join('、') || '—';
const section = (label,chapters) => ({label,stats:coverage(chapters)});
const sections = [section('前八十回',corpus.chapters.slice(0,80)),section('程高续回',corpus.chapters.slice(80)),{label:'合计',stats:full}];
function countsRow(label,stats) {
  return '| ' + [label,stats.total,stats.referenced.size,stats.wide.size,stats.compact.size,stats.multi.size,
    stats.repeated.size,fraction(stats.wide.size,stats.total),stats.scenes.length,stats.beats].join(' | ') + ' |';
}
const scopeHead = [
  '| 范围 | 全文段数 | 选段数 | 常规镜头段 | 紧凑镜头段 | 多拍场次焦点段 | 同段多拍 | 常规镜头段占全文 | 场次 | 拍数 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
];
const scopeTable = [...scopeHead,...sections.map(({label,stats}) => countsRow(label,stats))];
const definitions = [
  '- 全文段数按汇校本的正文分段计算，不计回目。选段数统计本回各场引用过的不同段落，包括人物、地点和前因后果的依据。',
  '- 镜头段须同时有原文焦点和计划入画的角色，按常规、紧凑两种模式分别统计。段内仅一句被标记，也只记该段一次。',
  '- 多拍场次焦点段指至少有一拍属于多拍场次的段落。同段多拍指同一段被至少两拍选中，允许来自不同场次。两列均按常规模式统计，不能相加。',
  '- 分母为全文段数。段落长短不一，比例不能解释为已演出的字数或情节比例。按回有演出，也不表示已逐段改编或逐句通读。虚构试演、存档回放和用户推演均不参与统计。',
];
const chapterStats = corpus.chapters.map(c => ({chapter:c.chapter,stats:coverage([c])}));
const chapterDocument = [
  '# 原著逐回选段与分镜',
  '',
  '[回到剧目复核](SOURCE_REVIEW.md) · [逐拍出场表](MODEL_APPEARANCES.tsv) · [物件与意象](MOTIFS.md)',
  '',
  '下表含全书情节。来源为本地[数字汇校本](../../../' + manifest + ')与[已审剧目](../../../' + source + ')。以下是程序对已编排内容的统计，未对未入选的段落作文学判读。',
  '',
  ...definitions,
  '',
  ...scopeTable,
  '',
  '逐回列出镜头焦点段号及仅作依据的段号。段号从 1 起算，常规模式同段的多拍合并统计。演员按本回各场去重，列名沿用当回称谓。',
  '',
  '- 入画按常规排演计划。动作未入画表示剧本写有动作，但这个人物没有进入本回的常规镜头。仅闻声指没有安排动作、只在画外说话或发声的人。',
  '- 仅提及指剧目在本回列为谈及、追忆或传闻对象，且没有任何动作或发声安排的人。四栏互不重复。只统计剧目登记的文学身份，不能用来推断书中全体在场者或生死。',
];
for (let start=0;start<chapterStats.length;start+=10) {
  const group = chapterStats.slice(start,start+10);
  chapterDocument.push('','## ' + (start < 80 ? '前八十回' : '程高续回') + ' · 第 ' + (start+1) + ' 至 ' + group.at(-1).chapter + ' 回','',
    ...scopeHead,...group.map(({chapter,stats}) => countsRow('第 ' + chapter + ' 回',stats)),
    '','| 回次 | 场名 | 常规镜头段号 | 仅作依据的段号 |','|---|---|---|---|',
    ...group.map(({chapter,stats:s}) => '| ' + [chapter,s.scenes.map(x=>x.title).join('、'),
      numbers(s.wide),numbers([...s.referenced].filter(id => !s.wide.has(id)))].join(' | ') + ' |'),
    '','| 回次 | 入画 | 动作未入画 | 仅闻声 | 仅提及 |','|---|---|---|---|---|',
    ...group.map(({chapter,stats:s}) => '| ' + [chapter,...[s.visibleIds,s.offscreen,s.voiceOnly,s.mentionOnly]
      .map(ids => namesIn(ids,chapter))].join(' | ') + ' |'));
}
chapterDocument.push('','## 数据校验','','执行 `npm run data:review-repertory` 重新统计。原文、导演排演和模型清单的完整文件散列见[剧目复核](SOURCE_REVIEW.md#复算)。','',
  ...sourceHashes([manifest,source,director,planning,sets]));

// Verify distinctive words inside the marked passage and its continuation.
// These tests guard the manually reviewed cuts; they cannot infer a plot.
function witness(scene,beat,phrase) {
  const h=scene.beats.find(b=>b.id===beat)?.highlight;
  if (!h || !sourceParagraphs.get(h.paragraphId)?.slice(h.start,h.end).includes(phrase)) {
    throw Error('Recheck source focus ' + scene.id + '/' + beat);
  }
  return h;
}
const formatAnchor = h => '第 ' + Number(h.paragraphId.slice(-4)) + ' 段 `[' + h.start + ', ' + h.end + ')`';
const byId = new Map(data.scenes.map(s => [s.id,s]));
const cuts = {
  'original80.026.closed-door': ['又高聲說道','晴雯偏生還沒聽出來','晴雯仍未认出黛玉。她搬出宝玉的吩咐，不能据此认定宝玉授意拒客。'],
  'original80.027.butterflies': ['你瞧瞧這手帕子','不如把這隔子都推開了','亭里两人商量推窗。第 6 段宝钗故意叫颦儿，黛玉没有在亭边露面。'],
  'original80.048.rhyme': ['菱姑娘，你閒閒罷','十五刪的，你錯了韻了','香菱误把劝歇当作论韵。第 11 段黛玉定十四寒，试演另拟的新句不在原诗中。'],
  'original80.018.guide': ['命寶玉導引','早見燈光火樹','元春命宝玉导引。下镜接园门前的灯光。书中第 11 段提及元春教幼弟读书，试演中的问字与答话为另拟。'],
  'original80.034.revisit': ['抽身回去','令掌燈','高亮止于晴雯回去，下一拍黛玉掌灯题帕。第 7 段记宝玉自己拿帕，书中未写晴雯折返。'],
  'original80.037.poetry-club': ['我才有了四句','也走在案前寫了','宝玉赶到案前动笔。邀人借字、商议先领罚都是题外设想。'],
  'original80.040.granny-banquet': ['悄悄的囑咐了劉姥姥','劉姥姥便站起身來','书中不逐字写席前耳语，接着写刘姥姥起身逗笑。两种私下商量的办法均为另拟。'],
  'original80.050.snow-poem': ['昨夜聽見了一夜的北風','又吃了兩杯酒，自去了','凤姐起句之后离席，写下并续上起句的是李纨。另拟的留客与抹名均在起句之后。'],
  'original80.063.flower-lots': ['芳官唱一支我們聽罷','湘雲忙一手奪了','宝钗请芳官唱曲。书中下一拍写宝玉反复念签诗，湘云夺签掷还。宝钗追问的两种口吻为另拟。'],
  'original80.074.search-bamboo': ['睡罷，我們就走','因從紫鵑房中抄出','书中凤姐与黛玉说话，王善保家的带人去查丫鬟房。第 8 段写紫鹃与黛玉的物件分不清，两条回应从这一层设想。'],
  'original80.076.tea': ['遂從頭寫出來','妙玉遂提筆一揮而就','原文由妙玉提笔续诗。停在鹤影花魂或请茶声收尾，均为另拟。'],
};
const trials = [
  '## 虚构试演',
  '',
  '界面标记为“如果 · 虚构试演”，[独立试演数据](../../../' + fictionSource + ')标注为 `fiction`、`staging_checked`。' + trialCounts.forks +
    ' 处分岔点，各有两种另拟回应，共 ' + trialCounts.alternatives + ' 种、' + trialCounts.beats + ' 拍。只有分岔前的原著片段和返回原著的位置可以核对校本。',
  '',
  '试演的对白、动作和结局均属虚构，没有校本段号，不计入上面的原著场次、镜头、人物和段落覆盖，也不计入主线或 IF 推演，不写入人物记忆。返回原著时从分岔后的下一拍继续。',
  '',
  '| 位置 | 原著分岔拍及焦点 | 返回拍及焦点 | 原著接下来发生的事 |',
  '|---|---|---|---|',
];
const takes = [];
const chapterHashes = [];
for(const fork of fiction.variations) {
  const scene=byId.get(fork.sceneId);
  const [before,after,note]=cuts[fork.sceneId];
  const next=scene.beats[scene.beats.findIndex(b=>b.id===fork.after)+1];
  const start=witness(scene,fork.after,before);
  const resume=witness(scene,next.id,after);
  trials.push('| '+[scene.chapter+' 回《'+scene.title+'》','`'+fork.sceneId+'/'+fork.after+'` '+formatAnchor(start),
    '`'+next.id+'` '+formatAnchor(resume),note].join(' | ')+' |');
  chapterHashes.push('| '+scene.chapter+' | '+fork.chapterSha256+' |');
  for(const option of fork.options) {
    takes.push('| '+['虚构 · '+scene.chapter+' 回',fork.question,option.title+' `'+option.id+'`',option.result,
      option.beats.map(b=>'`'+b.id+'`').join('、')].join(' | ')+' |');
  }
}
trials.push('','| 类别 | 分岔问题 | 另拟回应 | 试演结果 | 试演拍次 |','|---|---|---|---|---|',...takes,'',
  '分岔点绑定的章散列如下。按校本回目、各段原字以双换行连接并在末尾补一个换行，再对 UTF-8 文本计算 SHA-256。试演数据文件的独立散列见文末。','',
  '| 回次 | 校本全回 SHA-256 |','|---|---|',...chapterHashes);
const checkedShots = [
  ['cheng120.092.school-leave','ask','明兒可是去不去呢','宝玉已告假，又担心父亲责备。'],
  ['cheng120.092.school-leave','study','倒不如明兒早起去罷','袭人转述太太夸贾兰，劝宝玉上学。'],
  ['cheng120.092.school-leave','rest','依我說落得歇一天','麝月劝歇，直到她开口才入画。'],
  ['cheng120.092.school-leave','tease','巴不得二爺早一刻兒回來','麝月取笑袭人盼宝玉早归。'],
  ['cheng120.092.school-leave','word','老太太那里打發人來','传话的丫头未署名，不指认为秋纹。贾母没来。'],
  ['cheng120.092.school-leave','joy','襲人也便不言語了','宝玉听到准假便高兴，袭人收声。'],
  ['cheng120.092.revisit','moment','《列女傳》','下一日才转贾母房中，报书目的是巧姐。'],
  ['cheng120.113.entrust','bedside','叫劉姥姥坐在頭邊','王夫人先走了，凤姐支开丰儿等，请刘姥姥坐近。'],
  ['cheng120.113.entrust','bracelet','褪下一支金鐲子','凤姐求代祷，从腕上褪镯递出。'],
  ['cheng120.113.entrust','decline','姑奶奶，不用那個','刘姥姥肯代祷，谢绝了金镯。'],
  ['cheng120.113.entrust','trust','我的巧姐兒也是千災百病的，也交給你了','镯子留下。凤姐托付女儿，巧姐没有在这场私谈中入画。'],
  ['cheng120.113.entrust','answer','還赶得出城去','姥姥应下，还说要趁天早出城。并未当场带走巧姐。'],
];
const closeRead = [
  '## 两段对话的原文位置','',
  '第 92 回第 1 段明确写回到怡红院。夜色由第 2 段催睡与一夜无话推定。第 113 回第 7 段的地点是凤姐炕前，借用病榻布景，未在园图标作实址。以下为人工核对的情节大意，程序另检查焦点内的关键用字。',
  '',
  '| 场次与拍次 | 焦点 | 人物与动作 |','|---|---|---|',
  ...checkedShots.map(([id,beat,phrase,note]) => '| `'+id+'/'+beat+'` | '+formatAnchor(witness(byId.get(id),beat,phrase))+' | '+note+' |'),
];

// Retain the editorial decisions independently of generated node counts.
const motifNotes = {
  'jade':'甄士隐在梦中借玉。贾母审视后来送到的玉时还在存疑，不能凭这处外观相近就认定失玉已归。',
  'book':'宝玉带来的书经黛玉读过，仍由宝玉带走。墙外听曲时黛玉想起方才所读，书没有再次出现。',
  'petals':'最初是桃花，后来宝玉收起的是凤仙、石榴等花。湘云枕着的又是芍药花瓣。',
  'kerchief':'贾芸取出的是自己的帕子。晴雯另送两方家常旧帕，春纤栏上的帕子不混入。续回说一块题诗的旧帕，未逐块交代两方旧帕的下落。',
  'fan':'宝钗扑蝶、宝玉赠扇坠、晴雯撕扇、袭人送扇和湘云醉卧分别来看。晴雯先后撕了两把，第二把是麝月的。',
  'sash':'只追踪琪官送出的大红汗巾。宝玉交给他的松花色汗巾原属袭人。长史官问的是红汗巾如何到了宝玉腰间，不据此认定那时还系在他身上。',
  'begonias':'贾芸送花帖在第 37 回第 5 段。第 6 段交代送花的去处，第 10 段李纨见花后提议出题，第 25 段回叙袭人收花，按原文切换视角。',
  'poems':'社中交卷、香菱改稿、题名和庵中续诗涉及多份稿件。第 97 回没有列出投入火中的篇名。',
  'gauze':'贾母说明银红软烟罗的别名，后来黛玉借窗纱颜色改祭文。两处名称相同，不能据此确认是同一匹。',
  'cloak':'第 89 回明记是晴雯补过的那件。代儒以为宝玉爱惜衣服，原段末尾写焙茗再劝后宝玉才穿上。',
  'lot':'只看宝钗抽出的牡丹签。席间先举杯听曲，后写宝玉持签，湘云夺过掷还。没有补写宝钗如何把签递给宝玉。',
  'swords':'定礼为两剑合体。三姐收下，柳湘莲提起悔意，三姐提出退还。询问时只在谈话中提到剑。',
  'qiao-name':'第 42 回取名，第 113 回重提名字、托付女儿，第 119 回平儿称姥姥为干妈，后将巧姐扮作青儿。名字与托付前后呼应，金镯留在凤姐处。',
};
const links = motifs.motifs.flatMap(m=>m.nodes.map(node=>({
  motif:m, node, scene:byId.get(node.sceneId), key:node.sceneId+'/'+node.beatId,
})));
const uniqueLinks = key => new Set(links.map(key)).size;
const motifReport = [
  '# 循物追看原文复核',
  '',
  '## 范围',
  '',
  '依据本地[维基文库数字汇校本](../../../'+manifest+')（'+corpus.license+'）和[已审剧目](../../../'+source+')编排[物件与意象索引](../../../'+motifSource+')。前八十回与程高续回分组沿用场次编号。说明均为意译。[回到剧目复核](SOURCE_REVIEW.md)。',
  '',
  motifCounts.motifs+' 条线共 '+motifCounts.nodes+' 个节点，涉及 '+uniqueLinks(x=>x.scene.chapter)+' 回、'+uniqueLinks(x=>x.scene.id)+' 场、'+uniqueLinks(x=>x.key)+' 拍、'+uniqueLinks(x=>x.node.paragraphId)+' 个段落。'+motifCounts.objects+' 条追踪同一实物或同一组实物，'+motifCounts.echoes+' 条比较物象或叙事呼应。同一镜头允许出现在多条线中。虚构试演和推演不计入。',
  '',
  '每个节点均指向该拍焦点所在段落。短焦点方便找位置，说明有时还用到同段前后的叙述。例如第 28 回第 31 段先写扇坠，再写汗巾，原文焦点只覆盖其中一部分。',
  '',
  '公开标题不预告结局。节点说明只讲当回可知之事。阅读进度受限时，界面须先按可读场次筛选节点，再计算数量和前后跳转。此报告列出全书依据，包含后文情节。',
  '',
  '## 物件与判断依据',
  '',
  '| 物件或意象 | 性质 | 节点 | 人工复核结论 |',
  '|---|---|---|---|',
  ...motifs.motifs.map(m=>{
    if (!Object.hasOwn(motifNotes,m.id)) throw Error('Unreviewed object trail '+m.id);
    return '| '+[m.title,m.kind==='object'?'同物去向':'意象呼应',m.nodes.length,motifNotes[m.id]].join(' | ')+' |';
  }),
  '',
  '## 逐镜定位',
  '',
  '段号从 1 开始。场次和拍次用斜线分开。同段多拍按镜头先后保留。',
  '',
  '| 物件或意象 | 回次 | 段号 | 场名 | 场次与拍次 |',
  '|---|---|---|---|---|',
  ...links.map(({motif,scene,node,key}) => '| '+[motif.title,scene.chapter,Number(node.paragraphId.slice(-4)),scene.title,key].join(' | ')+' |'),
  '',
  '## 复核方法',
  '',
  '运行 `npm run data:review-repertory` 同步更新报告。单独执行 `node scripts/validate-repertory-motifs.mjs` 可检查来源版本、规范编号、镜头顺序、原文焦点和段落，并按标题及全回各段重算 SHA-256，与校本及每一场的散列对照。',
  '',
  '运行 `npm test -- tests/repertory-motifs.test.ts`，逐节点核对校本用字，检查同段不同拍、错回错镜、重复节点、阅读进度边界和来源修订反例。物件身份和叙述视角另按原文上下文逐项核对。',
  '',
  ...sourceHashes([motifSource,source,manifest]),
];

// Site staging borrows existing public beats. Do not inflate the coverage
// count or infer the coordinates of a room from its literary place name.
const siteSource='data/canon/garden-shots.json';
const site=read(siteSource);
const {module:{placementFor}}=await runnerImport('./src/scene/sitePlacements.ts',{configFile:false});
const siteRows=site.shots.map(shot=>{
  const key=shot.sceneId+'/'+shot.beatId;
  const source=shown.find(r=>r.wide.id===key);
  const placement=placementFor(shot);
  if(!placement||source?.scene.certainty!=='explicit'||source.scene.placeId!==shot.placeId||
     source.scene.chapter!==shot.chapter||!source.beat.highlight||source.wide.away.length||
     placement.night!==source.wide.night)throw Error('Check garden mapping for '+key);
  const {scene,beat,wide}=source;
  const {paragraphId,start,end}=beat.highlight;
  const cast=wide.visible.map(a=>people.get(a.id).name).join('、');
  return '| '+[scene.chapter,scene.location,shot.label,cast,beat.durationMs/1000,
    Number(paragraphId.slice(-4))+' 段 `['+start+', '+end+')`','`'+key+'`'].join(' | ')+' |';
});
const siteScenes=new Set(site.shots.map(s=>s.sceneId)).size;
const sitePlaces=new Set(site.shots.map(s=>s.placeId)).size;
const summary = [
  '# 剧目来源与出场复核',
  '',
  '[逐回选段与分镜](CHAPTER_COVERAGE.md) · [逐拍出场表](MODEL_APPEARANCES.tsv) · [物件与意象](MOTIFS.md) · [虚构试演](#虚构试演)',
  '',
  '本报告核对剧目选段、原文位置和排演计划，含全书后续情节。校验程序重算全回散列，不能代替逐句通读或实机观演。',
  '',
  '## 范围',
  '',
  '- 依据本地维基文库数字汇校本（' + corpus.license + '）。章节、修订号、来源链接与散列见 [校本清单](../../../' + manifest + ')。段号从 1 开始。',
  '- 共 ' + data.characters.length + ' 个文学角色，其中 ' + models.size + ' 个已指定独立模型。记录 ' + counts.relations + ' 条有回次的关系与往来，编排 ' + data.trails.length + ' 条逐幕故事线。',
  '- ' + linkedRelations.length + ' 条关系可从人物谱直达相关场次，其中 ' + linkedRelations.filter(r => r.sceneId).length + ' 条逐项指定了同段中的具体一幕。另有 ' + (counts.relations - linkedRelations.length) + ' 条仅显示说明和回目，所引段落虽已收录，相应选段未涉及双方。',
  '- 前八十回 ' + original.length + ' 幕，程高续回 ' + (counts.scenes - original.length) + ' 幕，合计 ' + counts.scenes + ' 幕、' + counts.beats + ' 拍。其中 ' + data.scenes.filter(s => s.beats.length > 1).length + ' 幕分拍演绎，其余为单拍选段。共索引 ' + allEvidence.size + ' 个原文段落，每幕有本回段号和章节散列。所有人物小传与关系引用的段落均可从剧目打开。',
  '- 所选场次中，' + full.participants.size + ' 人参与动作或发声，其中常规模式下有 ' + full.visibleIds.size + ' 人入画、' + full.offscreen.length + ' 人有动作但未入画、' + full.voiceOnly.length + ' 人仅在画外发声。另有 ' + full.mentionOnly.length + ' 人仅被提及。文学身份按所选片段统计，原书其他段落可能另有出场。',
  '- 情节和人物小传均为意译。镜头、站位、动作时长及借景为演出设计，不能用作园图的考证或人物已经知情的证据。',
  '',
  '## 逐回覆盖',
  '',
  ...scopeTable,
  '',
  ...definitions,
  '',
  '例如第 26 回第 21 段里的四拍只算一个镜头段。各回的场名、段号及出场、未入画、只发声和仅提及的人物见[逐回明细](CHAPTER_COVERAGE.md)。',
  '',
  '## 原文定位',
  '',
  '程序核验 ' + marked.length + ' 处原文焦点的段号和边界，分布在 ' + highlightedParagraphs.size + ' 个段落。多拍场次占 ' + multi.length + ' 处。各处选取至多三句或原段末尾的诗行。第 18 回园门两镜在同一句的逗号处衔接，段内所有镜头的原文区间互不重叠。每处长度为 ' + Math.min(...sizes) + ' 至 ' + Math.max(...sizes) + ' 个 UTF-16 码元。',
  '',
  '原文焦点只存段落编号和段内偏移。按校本原字和原标点计算，从零开始，含起点、不含终点。原文须沿用同一校本，转成简体、改标点或去空格都可能使定位失准。',
  '',
  '第 26 回第 21 段依次标出叫门、提高声音、晴雯再次拒绝和院内笑语。四拍的区间依次为 ' + door.map(({beat: {highlight: h}}) => '`[' + h.start + ', ' + h.end + ')`').join('、') + '。各拍的表演视点和相应原文在场人物仍须分开判断。',
  '',
  ...closeRead,
  '',
  ...trials,
  '',
  '## 模型出场清单',
  '',
  '按当前 ' + Object.keys(read(sets).sets).length + ' 套已登记布景和导演代码，假定所有角色模型可用，常规模式可调度 ' + renderedModels.size + ' 人，紧凑模式可调度 ' + compactModels.size + ' 人。常规模式覆盖 ' + stageCount + ' 幕、' + shown.length + ' 拍，使用 ' + stageSets.size + ' 套布景。每幕至少一拍有可见角色才计入。仅闻其声、只被提及或缺模型转述的角色均不计入出镜。',
  '',
  '常规模式覆盖 ' + wideChapters.size + ' 回，紧凑模式覆盖 ' + compactChapters.size + ' 回、' + compactShown.length + ' 拍，单拍最多 ' + compactMax + ' 人。' + readingOnly + partialNote,
  '',
  '表中每人选一处亲自参与动作的原文依据。警幻仙姑只按幻境中的角色计，其他人物不以亡者显影代替生前出场。末列统计此人全部可出镜拍次，依次为常规与紧凑模式。单拍多人各记一次。[逐拍出场表](MODEL_APPEARANCES.tsv) 可按角色、场次或造型筛选。统计检验了排演计划，不代表已在设备上逐帧验收。',
  '',
  '| 角色 | 选取的场次与拍次 | 依据 | 在场动作 | 该拍计划 | 总拍次 |',
  '|---|---|---|---|---|---|',
  ...rows,
  '',
  '### 分场造型',
  '',
  '共 ' + variantRows.length + ' 种分场造型，按相应角色计数。造型只用于选定镜头。年龄、身量和纹样均有舞台解释。',
  '',
  '| 造型 | 资源 ID | 使用场次 | 常规与紧凑拍次 |',
  '|---|---|---|---|',
  ...variantRows,
  '',
  '第 7 回第 14 段解九连环，第 15 段换衣赴宁府，第 18 段秦钟眼见宝玉金冠绣服，第 20 段相约上学。室内与赴宴借用第三回两套款式。第 103 回第 12、13 段道士身份由贾雨村试问。第 120 回第 3 段写光头、赤脚和大红斗篷。',
  '',
  '## 易混情节',
  '',
  '| 回次与段落 | 复核结论 |',
  '|---|---|',
  '| 1 回 25、27 段，2 回 11–12 段，4 回 6–7、10–12 段 | 甄士隐中秋资助贾雨村早于元宵失女。村肆重逢时在座的是冷子兴。门子已蓄发，当堂使眼色，退堂后才细说英莲身世。 |',
  '| 1 回 27 段，6 回 5、7–8 段 | 甄士隐托付霍启、刘姥姥嘱咐板儿都只记其事，口型按叙述改编。霍启在受托时出镜，板儿跟随姥姥，幼年的英莲留在叙述中。士隐没有亲见灯市失女，另派人寻女无果。刘姥姥到荣府门前先掸衣裳，再去角门问路。 |',
  '| 3 回 5–7、9 段 | 黛玉看过宁府才到荣府，从西角门进。轿夫在转弯前换成小厮，到垂花门才下轿。凤姐的笑声先从后院传来，黛玉当时还不认识她。 |',
  '| 3 回 19、22–25 段 | 宝玉初入戴紫金冠，回来已换了家常衣裳。黛玉只在心里觉得眼熟，宝玉随后说出面善。探春问颦颦的出处。摔玉后贾母从丫鬟手中接回玉，亲自给宝玉戴上。她说黛玉原也有玉是当场哄劝。王嬷嬷、鹦哥陪黛玉在橱内，李嬷嬷、袭人陪宝玉在外。 |',
  '| 7 回 7–8、14 段 | 香菱应薛姨妈之命捧来花匣，周瑞家的携匣出门，才向金钏问起官司。香菱在金钏回答后才走来，不能据此认定她知情。秦可卿只是被比作相貌相近。到宝玉房里送花的是周瑞家的。 |',
  '| 1 回 12、27 段，4 回 10–15 段，7 回 7–8 段，79 回 6 段，80 回 1、3 段 | 英莲、香菱、秋菱共用 xiangling。灯市失散时是幼童，不能调用进园学诗时的模型。限读第 1 至 6 回时显示甄英莲并隐藏肖像，第 7 回开放香菱，第 80 回开放秋菱。 |',
  '| 23 回 9–10 段 | 在贾母处先谈潇湘馆和怡红院，贾政遣人来报搬进园子的日子。另五处居所只随叙述交代，园门是导览入口。 |',
  '| 24 回 24 段，27 回 12 段 | 小红本姓林，原名红玉，亦称红儿。第 26 回 9 段贾芸交给坠儿的是自己的手帕。 |',
  '| 26 回 21 段，27 回 1 段 | 晴雯两次均未听出黛玉。宝玉、宝钗此时只有笑声，不安排宝玉下令。开门送客属下一回。 |',
  '| 27 回 4–7、17–19 段，28 回 1–2 段 | 滴翠亭外是宝钗，亭内是小红与坠儿。黛玉、贾芸只被谈及。山坡处宝玉起初不知吟诗人是谁。 |',
  '| 28 回 30–31 段，33 回 3 段 | 宝玉解下玉玦扇坠赠蒋玉菡。琪官给宝玉大红汗巾，宝玉给琪官松花色汗巾。回园后经袭人提醒，宝玉才想起后者原是袭人的。长史官追问的是红汗巾。 |',
  '| 29 回 17–19 段，31 回 6 段 | 袭人夺玉、黛玉剪穗依次发生。晴雯先撕一把扇子，后撕麝月的扇子，佳蕙最后才收走破扇。 |',
  '| 30 回 12–13 段，36 回 9–10 段 | 宝玉隔篱只认出字。到梨香院才认出写字的女孩，见她和贾蔷相处后才明白字的深意。限读第 30 至 35 回显示花下女孩，隐藏肖像。龄官起身问鸟笼，冷笑后重新躺下。第二拍只演贾蔷先放雀再拆笼，龄官在画外发问。 |',
  '| 32 回 2–4 段 | 黛玉听见宝玉在湘云和袭人面前说起自己，后来才在路上听他说放心。黛玉走后，袭人赶来送扇。 |',
  '| 34 回 7–14 段，64 回 6–17 段 | 晴雯送旧帕后离开，黛玉独自题诗。《五美吟》五首出自黛玉，宝玉只添题名。 |',
  '| 37 回 6–24、29–33 段，38 回 44 段 | 宝玉进斋时钗、黛、迎、惜已在。探春谈发帖，黛玉推辞，迎春笑答，宝钗说人未齐时李纨进门。首拍常规模式七人，紧凑模式取探春、宝玉和李纨。李纨掌坛，迎春限韵，惜春监场。探春先交卷，宝钗誊清后宝玉才落笔，黛玉最后交稿。待书备纸笔，湘云次日补和。白海棠诗推宝钗在先，菊诗推黛玉在先。 |',
  '| 39 回 7、9–10 段 | 刘姥姥榻前讲雪地女孩，散后又向宝玉编出小祠堂。次晨宝玉给钱，日落茗烟回报所见。雪地与神像都在口述中，宝玉不曾随行。 |',
  '| 40 回 4、6–8 段 | 琥珀在潇湘馆竹径上提醒刘姥姥。刘姥姥滑倒后自行爬起，紫鹃打帘后才入室见书架。宝玉当时在船上，到晓翠堂早饭才拍他笑得滚进贾母怀里。鸳鸯事先嘱咐刘姥姥，饭后又来赔礼。 |',
  '| 45 回 8–9、10–15 段 | 宝钗先探病，宝玉后来冒雨探望。宝玉离开后蘅芜苑的婆子送来燕窝和糖。宝钗没有亲自上门送物。 |',
  '| 48 回 9–11、18、20 段，49 回 1–3 段 | 香菱先求教，另日带书来谈诗，宝玉和探春后到。梦中得诗与递交第三稿分在两回。 |',
  '| 50 回 1–4、67–74、104 段 | 宝钗写联句次序，凤姐说出北风起句，李纨记下再接写。湘云、黛玉、宝琴争着接句。到红梅诗时，宝玉念，黛玉代笔。 |',
  '| 52 回 18 段 | 宝玉移灯，晴雯看料，叫麝月拈线。分经纬、织补和最后剔绒的是晴雯。四下自鸣钟写在补完处。 |',
  '| 57 回 4–6、14 段，63 回 4、6、8 段 | 紫鹃说黛玉将回苏州，晴雯后到。紫鹃日后才向宝玉说出原委。夜宴宝钗先抽花签，芳官唱罢，湘云才从宝玉手中夺签。 |',
  '| 65 回 1 段 | 五更时先是素轿来接二姐，贾琏穿素服坐小轿来拜天地。二姐的装束焕然一新。绯色、花簪、衣纹和束发样式均属美术选择。 |',
  '| 65 回 7 段，66 回 2、4–5、7–8 段，69 回 11 段 | 尤氏姊妹在外宅听兴儿说探春绰号。柳湘莲交出定礼后才向宝玉问底细。两人会面处未具名，山石布景为借景。三姐退剑拍到交还定礼为止。恍惚再见时只拍柳湘莲，三姐的哭诉为画外字幕。醒后问的是破庙中未署名的道士。梨香院只演贾琏悲恸和贾蓉相劝。 |',
  '| 74 回 4 段 | 平儿带人退出，门掩上后王夫人才向凤姐掷出香袋。 |',
  '| 74 回 7–11 段 | 夜查怡红院、潇湘馆，再到探春处。凤姐明说不查宝钗住处。入画寄物与司棋箱中的信分开，尤氏翌日才证实赏赐。 |',
  '| 76 回 48–55 段 | 湘云用鹤影，黛玉对花魂。妙玉从山石后现身，入庵后先记录两人原句再续写。 |',
  '| 5 回 5–6 段，13 回 2–6 段，101 回 2 段 | 秦可卿在宁府赏梅宴上真实在场。凤姐梦中受托与夜路上疑见旧人均不作为在世证据。 |',
  '| 77 回 4、6 段，78 回 5、24–28 段，79 回 1 段 | 晴雯被逐后，宝玉到她亲戚家探病。花神说法出自第二个小丫头，芙蓉是她见景现编的答复。问话、听答、指花只拍宝玉。悼念时不让晴雯现身，下一回才揭晓花影中走来的是黛玉。 |',
  '| 78 回 24–28 段，79 回 1 段 | 宝玉行礼，挂诔于芙蓉枝，念及花蕊、冰鲛縠、沁芳之泉、枫露之茗。读毕焚帛奠茗，未明说所焚即所挂。诔中作“公子情深”，下一回黛玉议改时说“公子多情”。 |',
  '| 79 回 2–3 段 | 贾母听说迎春定亲，只应三个字。贾赦作主和贾政两次劝阻由字幕交代。紫菱洲另拍宝玉徘徊，燕泥与棋盘是诗中意象。 |',
  '| 92 回 5 段，95 回 8 段，98 回 8–9 段 | 司棋之死由来人转述。元春去世后只可追忆。黛玉临终时，宝玉、宝钗在远处成婚，听不到潇湘馆哭声。 |',
  '| 96 回 6 段，97 回 13–14、19–20 段 | 凤姐先向王夫人再向贾母耳语。黛玉先烧旧帕再烧诗稿，雪雁取桌归来才见纸入火。婚礼中雪雁在下首扶新人，揭盖头后雪雁退下，莺儿上前。 |',
  '| 109 回 13 段，110 回 1 段，111 回 3–5 段，116 回 2–6 段 | 迎春、贾母、鸳鸯先后离世。宝玉在幻境再见鸳鸯，不能据此让她回府当差。 |',
  '| 112 回 13 段，113 回 1 段，114 回 3 段 | 女尼清晨发现妙玉失踪，不能据此定其生死。赵姨娘病亡、凤姐停床以后，均不再安排现实出镜。 |',
  '| 81 回 4 段 | 宝玉隔山听见说笑，李绮与邢岫烟各自的那句话未指名。先见落水，后见宝玉，探春讨鱼。约定占运气后探春挑起鱼来，待书从地上捧起，养在坛中的下文未演。蓼溆水栏借水榭布景，未定位到园图。 |',
  '| 98 回 13–14 段，103 回 7、10 段 | 宝玉在潇湘馆听紫鹃、探春转述，黛玉已经离世。问汤时宝钗询问香菱，宝蟾画外接话，夏金桂已经身亡。 |',
  '| 117 回 2 段，119 回 14 段 | 袭人、紫鹃先合力拦住宝玉。随后宝钗取玉，袭人才松手。报喜声传来时王夫人误以为找到了宝玉。 |',
  '| 120 回 3、5 段 | 贾政先停笔，看见雪中来人四拜，迎面才认出宝玉。宝玉未及回话，不能替他补出对白。追到岸上转过小坡，三人已经消失。 |',
  '',
  '## 姓名与解释边界',
  '',
  '- 本表循汇校本用字，显示名作简体规范化。紫鹃与紫娟、待书与侍书分别按同一职掌的异写处理。雪雁和紫鹃、贾宝玉和甄宝玉各保留独立身份。',
  '- 第 9 回 5–6 段称茗烟，第 24 回 15 段、第 84 回 5 段称焙茗，两种写法后来交替。按宝玉书童的职掌合并为 mingyan 属编辑判断，未见明确改名时间。检索称呼的开放回次不等于人物在书中正式改名。',
  '- 人物卡会随可读回次限制称谓，另设开放回次的角色共 ' + aliases.length + ' 人。第 37 回 8、24 段的诗社别号不会提前出现在第 36 回人物卡。',
  '- 巧姐第 42 回 3 段由刘姥姥取名，此时只被谈及。第 92 回 2 段是她亲自说出读过哪些书，使用项目内独立的幼童造型。不同年龄阶段的完整换装尚不在此表验证范围内。',
  '',
  '### 称谓依据',
  '',
  '列出全部 ' + names.size + ' 个检索称谓。开放回次以剧目当前限读规则为准。依据栏举一处可核对的校本文字，未主张是原书最早用例。第 29 回 4 段另有贾母身边的珍珠，按职掌与袭人原名区别。',
  '',
  '| 人物 | 称谓 | 开放 | 依据 | 说明 |',
  '|---|---|---|---|---|',
  ...aliasRows,
  '',
  '## 园中看戏与原文对照',
  '',
  '在 '+sitePlaces+' 处园景重排 '+siteScenes+' 场、'+siteRows.length+' 镜，其中 '+Object.keys(site.programs).length+' 场可连续观看。以下都是上表已有的演出，不另计文学覆盖。原文可查地点，院落形制、站位、机位、添置的道具和灯光属于演绎。第 81 回起列入程高续回。',
  '',
  '段号按回内第一段起算。区间沿用剧目索引的起点和开尾端点。演员栏列园中实际可见人物，画外人物另见剧目出场表。',
  '',
  '| 回 | 地点 | 镜头 | 出场 | 秒 | 原文位置 | 场次与镜头编号 |',
  '|---:|---|---|---|---:|---|---|',
  ...siteRows,
  '',
  '## 复算',
  '',
  '运行 `npm run data:review-repertory` 重建本报告、逐回明细、逐拍出场表和物件复核。运行 `npm test -- tests/repertory-report.test.ts tests/repertory-data.test.ts tests/repertory-motifs.test.ts tests/repertory-variations.test.ts` 检查统计、角色、段号、物件、试演边界和反例。',
  '',
  ...sourceHashes([manifest,source,motifSource,fictionSource,director,planning,staging,sets,'config/simulation.characters.json','config/character-extras.json',
    siteSource,'data/canon/garden-volumes.json','data/canon/garden-sights.json','data/canon/garden-replies.json',
    'src/scene/sightTargets.ts','src/scene/sightWildlifeModel.ts','src/repertory/replies.ts','src/repertory/oldKerchiefs.ts',
    'src/scene/sitePlacements.ts','src/scene/bambooCourtShots.ts','src/scene/pavilionShots.ts',
    'src/scene/towerShots.ts','src/scene/pictureShots.ts','src/scene/festivalShots.ts','src/repertory/festival.ts',
    'src/repertory/pictureCamera.ts','src/repertory/studyVisitsCamera.ts','src/repertory/studyVisitsActions.ts','src/repertory/studyVisitsPen.ts',
    'src/repertory/creekArrival.ts','src/repertory/manuscript.ts',
    'src/scene/CourtCast.tsx','src/scene/courtAssets.ts','src/scene/interiorSets.ts','src/scene/studyScale.ts','src/scene/studyObjects.ts',
    'src/repertory/courtProgram.ts']),
  '',
  '## 网站亲历与另演',
  '',
  '《一声叩门》《留一扇门》、回园复访与《散社以后》共核对 '+thread.anchors+' 个剧情取材位置，连同第五十一回袭人衣色的参照共涉及 '+thread.chapters+' 回正文。复演、借景、玩家分支与后果不另计入原著场次、镜数和园中镜数。原文偏移、章节摘要值与暂借舞台的地点性质由 `npm run verify` 逐项核验。',
  '',
  ...sourceHashes([...threadInputs,'scripts/validate-garden-thread.mjs',
    'src/fate/program.ts','src/fate/burial.ts','src/fate/slope.ts','src/fate/laterProgram.ts','src/fate/witnessProgram.ts',
    'src/repertory/actorMaidSilk.ts','src/fate/sequel.ts','src/fate/echoWorld.ts','src/simulation/threadEncore.ts','src/journey/life/encounters.ts']),
  '',
  '## 原创小景的独立记录',
  '',
  '《'+garden.title+'》由本项目为'+garden.location+'设计。'+garden.notice+'三镜不计入回目、出场表、段数或虚构试演。竹叶、绣眼、画册与光影由本地代码绘制，没有新增外部图像或声音样本。',
  '',
  '| 镜头 | 时长（秒） | 调度 |',
  '|---|---:|---|',
  ...garden.shots.map(s=>'| '+s.name+' | '+s.durationMs/1000+' | '+s.direction+' |'),
  '',
  ...sourceHashes(['data/canon/morning.json',...['morning.ts','morningLight.ts','BranchBird.tsx','bambooFolio.ts',
    'pageTurn.ts','stageGaze.ts','sound.ts'].map(file=>'src/repertory/'+file)]),
];
mkdirSync(dir, {recursive: true});
writeFileSync(dir + '/MODEL_APPEARANCES.tsv', lines.join('\n') + '\n');
writeFileSync(dir + '/CHAPTER_COVERAGE.md', chapterDocument.join('\n') + '\n');
writeFileSync(dir + '/MOTIFS.md', motifReport.join('\n') + '\n');
writeFileSync(dir + '/SOURCE_REVIEW.md', summary.join('\n') + '\n');
console.log({...counts,sitePlaces,siteScenes,siteShots:siteRows.length, highlights: marked.length, stageCount, stagedBeats: shown.length,
  wide: renderedModels.size, compact: compactModels.size, paragraphs: full.total, selected: full.referenced.size,
  stagedParagraphs: full.wide.size, multiBeatSceneParagraphs:full.multi.size,
  multipleShotsOnParagraph: full.repeated.size, motifs:motifCounts, fiction:trialCounts});
