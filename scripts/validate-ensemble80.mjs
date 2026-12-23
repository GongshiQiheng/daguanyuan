import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';

const file = path => new URL('../'+path,import.meta.url);
const canon = name => JSON.parse(readFileSync(file('data/canon/'+name+'.json'),'utf8'));
const sha = value => createHash('sha256').update(value).digest('hex');
const padded = chapter => String(chapter).padStart(3,'0');
const check = (ok,reason) => { if (!ok) throw Error('ensemble80: '+reason); };

// Membership is a review decision. Do not infer eligibility from a character's
// model, a place name, a later edition, or the presence of a scene reference.
const groups = {
  contextual:['tanchun','xiren','pinger','zijuan','yuanyang','jiamu','jiazheng','wangfuren','sheyue','xueyan','xichun','xueyima'],
  restricted:['liwan','baoqin','xiangyun','xiangling'],
  indirect:['yuanchun'],
  departed:['yingchun','siqi'],
  deceased:['qingwen'],
};
const keys = Object.keys(groups);
const membership = new Map(keys.flatMap(key=>groups[key].map(id=>[id,key])));
// Digest of the schema-ordered, compact JSON after editorial review. Recheck
// the witnesses and restrictions before changing this value. --write cannot
// approve a different but still verbatim span or a rewritten knowledge claim.
const reviewed = '2f2cd200097c93ec803199be752890b7d8bf123b10d58f6a469c3c451bb760aa';
const chapter = z.number().int().min(1).max(80);
const number = z.number().int().nonnegative();
const name = z.string().regex(/^[\p{Script=Han}]{2,8}$/u);
const prose = z.string().min(2).max(110).regex(/^[\p{Script=Han}0-9。，、“”《》]+$/u);
const byGroup = schema => z.strictObject(Object.fromEntries(keys.map(key=>[key,schema])));
const link = z.strictObject({
  sceneId:z.string().regex(/^original80\.\d{3}\.[a-z][a-z0-9-]*$/),
  personInScene:z.enum(['participant','mentioned','unlisted']),
});
const evidence = z.strictObject({
  chapter, paragraphId:z.string().regex(/^collated-\d{3}-p\d{4}$/),
  start:number, end:number, quote:z.string().min(2).max(40),
  context:prose, sceneRefs:z.array(link),
});
const person = z.strictObject({
  id:z.string().regex(/^[a-z]+$/), name, aliases:z.array(name),
  addressAt80:name.optional(), eligibility:z.enum(keys),
  autoAppear:z.literal(false), currentLocation:z.null(),
  role:prose, recent:prose, witnessed:prose, entryCondition:prose, limits:prose,
  evidence:z.array(evidence).min(1),
});
const catalogue = z.strictObject({
  version:z.literal(1), sourceEdition:z.literal('wikisource-collated'),
  reviewStatus:z.literal('source_checked'), editionId:z.literal('original80'), throughChapter:z.literal(80),
  asOf:prose, scope:prose, rules:z.array(z.string().min(1).max(120)).length(5),
  eligibility:byGroup(prose),
  source:z.strictObject({
    corpus:z.literal('data/canon/corpus/manifest.json'), repertory:z.literal('data/canon/repertory.json'),
    chapters:z.array(z.strictObject({
      chapter, path:z.string().regex(/^chapters\/\d{3}\.txt$/), sha256:z.string().regex(/^[a-f0-9]{64}$/),
    })).min(1).max(80),
  }),
  stats:z.strictObject({
    people:number, eligibility:byGroup(number), quotes:number,
    paragraphs:number, chapters:number, scenesSharingParagraphs:number,
  }),
  people:z.array(person).length(membership.size),
});

function sourceIndex(data,corpus) {
  const index = new Map();
  for (const {chapter,path,sha256} of data.source.chapters) {
    const c = corpus.chapters[chapter-1];
    check(c?.chapter===chapter && !index.has(chapter),'missing or duplicate source chapter '+chapter);
    check(path==='chapters/'+padded(chapter)+'.txt' && path===c.path,'source path '+chapter);
    const text = [c.title,...c.paragraphs.map(p=>p.text)].join('\n\n')+'\n';
    check(c.sha256===sha256 && sha(text)===sha256 &&
      sha(readFileSync(file('data/canon/corpus/'+path)))===sha256,'source hash '+chapter);
    index.set(chapter,c);
  }
  return index;
}

function sceneIndex(data,repertory,chapters) {
  const index = new Map(), ids = new Set();
  for (const scene of repertory.scenes) {
    if (scene.chapter>80 && scene.editionId!==data.editionId) continue;
    const n = padded(scene.chapter);
    check(chapter.safeParse(scene.chapter).success && scene.editionId===data.editionId &&
      scene.id.startsWith('original80.'+n+'.') && !ids.has(scene.id),'invalid scene '+scene.id);
    ids.add(scene.id);
    const c = chapters.get(scene.chapter);
    if (!c) continue;
    check(scene.chapterSha256===c.sha256,'scene source revision '+scene.id);
    const cast = [...scene.characterIds,...scene.mentionedIds];
    check(new Set(cast).size===cast.length,'ambiguous cast '+scene.id);
    for (const id of scene.paragraphIds) {
      check(id.startsWith('collated-'+n+'-p') &&
        c.paragraphs[Number(id.slice(-4))-1]?.id===id,'wrong scene paragraph '+scene.id);
      if (!index.has(id)) index.set(id,[]);
      index.get(id).push(scene);
    }
  }
  return index;
}

/** Read-only. The returned summary contains no corpus excerpts or location data. */
export function validateEnsemble80(input=canon('ensemble80'),repertory=canon('repertory'),corpus=canon('corpus/manifest')) {
  const data = catalogue.parse(input);
  for (const source of [repertory,corpus]) {
    check(source.version===data.version && source.reviewStatus===data.reviewStatus &&
      source.sourceEdition===data.sourceEdition,'unreviewed source or edition');
  }
  const chapters = sourceIndex(data,corpus);
  const scenes = sceneIndex(data,repertory,chapters);
  const actors = repertory.characters.filter(c=>c.chapter>=1 && c.chapter<=80);
  const people = new Set(), usedChapters = new Set(), paragraphs = new Set(), linked = new Set();
  const eligibility = Object.fromEntries(keys.map(key=>[key,0]));
  let quotes = 0;
  for (const p of data.people) {
    const {id} = p;
    check(!people.has(id) && membership.get(id)===p.eligibility,'duplicate or misclassified person '+id);
    people.add(id);
    eligibility[p.eligibility]++;
    const matches = actors.filter(c=>c.id===id), c = matches[0];
    check(matches.length===1 && c.name===p.name && c.modelId===id,'character identity '+id);
    const aliases = c.aliases.filter(alias=>(c.aliasFrom?.[alias]??c.chapter)<=80);
    check(isDeepStrictEqual(p.aliases,aliases) && p.addressAt80===(id==='xiangling'?'秋菱':undefined),
      'name or alias at chapter 80 '+id);
    check(p.evidence.some(e=>e.chapter>=70),'no recent evidence '+id);
    const ranges = new Set();
    for (const {chapter,paragraphId,start,end,quote,sceneRefs} of p.evidence) {
      const label = id+' '+paragraphId;
      const para = chapters.get(chapter)?.paragraphs[Number(paragraphId.slice(-4))-1];
      check(para?.id===paragraphId && paragraphId.startsWith('collated-'+padded(chapter)+'-p'),
        'missing or mismatched paragraph '+label);
      const range = paragraphId+'/'+start+'-'+end;
      check(!ranges.has(range) && end<=para.text.length && start<end && para.text.slice(start,end)===quote &&
        para.text.indexOf(quote)===start && para.text.lastIndexOf(quote)===start,'invalid source range '+label);
      ranges.add(range);
      const expected = (scenes.get(paragraphId)??[]).map(scene=>({
        sceneId:scene.id,
        personInScene:scene.characterIds.includes(id)?'participant':scene.mentionedIds.includes(id)?'mentioned':'unlisted',
      }));
      check(isDeepStrictEqual(sceneRefs,expected),'scene or cast mismatch '+label);
      for (const ref of sceneRefs) linked.add(ref.sceneId);
      usedChapters.add(chapter);
      paragraphs.add(paragraphId);
      quotes++;
    }
  }
  const stats = {people:people.size,eligibility,quotes,paragraphs:paragraphs.size,
    chapters:usedChapters.size,scenesSharingParagraphs:linked.size};
  check(usedChapters.size===chapters.size && isDeepStrictEqual(data.stats,stats),'coverage mismatch');
  check(sha(JSON.stringify(data))===reviewed,'selection or editorial notes changed since review');
  return stats;
}

function report(data,stats) {
  const members = key => data.people.filter(p=>p.eligibility===key);
  const displayName = p => p.name+(p.addressAt80?'（'+p.addressAt80+'）':'');
  const rows = keys.flatMap(key=>members(key).map(p=>{
    const refs = new Set(p.evidence.filter(e=>e.chapter>=70)
      .map(e=>e.chapter+'回'+Number(e.paragraphId.slice(-4))+'段'));
    return '| '+displayName(p)+' | '+p.recent+' | '+p.limits+' | '+[...refs].join('、')+' |';
  }));
  return [
    '# 第八十回末的人物与续演边界','',
    data.asOf+'以下 '+stats.people+' 人均不预设当前位置，也不自动加入新场景。即使人物可以出场，仍须由审稿人核对该段的在场依据。','',
    '| 可用范围 | 人数 | 人物 |','| --- | ---: | --- |',
    ...keys.map(key=>'| '+data.eligibility[key]+' | '+stats.eligibility[key]+' | '+members(key).map(displayName).join('、')+' |'),'',
    '## 重点辨析','',
    '- 第80回第8段跨越多日。王夫人听迎春诉苦，又嘱宝玉保密。迎春在园中住了三日，向贾母、王夫人拜辞，薛姨妈等劝慰。她又在邢夫人处住了两日，才被孙家的人接走。不能让所有人同时听完诉苦，也不能给“众姊妹”逐一点名。',
    '- 第80回第1、3、5段中的香菱和秋菱是同一人。改名之后，叙述仍用香菱。她跟随宝钗后病重，未见死讯。第78回第6段已交代宝钗搬离，不能按蘅芜苑定位。',
    '- 第77回第3、4段写司棋被带走。第78回第6段写晴雯咽气入殓。第79回第1段花影里走出的是黛玉。不能将离场等同身故，也不能把祭文当作死者现身。',
    '- 第74回第9段写探春命人开箱，凤姐随即叫人关上。第77回第9段仅写官媒前来说亲。两处都须区分提出的事与已经办成的事。',
    '- 第76回第54、57段写紫鹃等到庵寻人、湘云借宿潇湘馆。不据此认定紫鹃听见此前的联句，或湘云后来一直住在潇湘馆。','',
    '## 逐人核对','',
    '下表列第70至80回的段号。早期身份、别名和职责另见[审定资料](../../../data/canon/ensemble80.json)。其中同时保留原文短引、说话人或上下文、人物所知及续演条件。','',
    '| 人物 | 原著近况 | 不可推定 | 近期依据 |','| --- | --- | --- | --- |',...rows,'',
    '## 证据与复核方法','',
    '依据[公开汇校本](../../../data/canon/corpus/manifest.json)前八十回，核对 '+stats.chapters+' 回、'+stats.paragraphs+' 个不同段落中的 '+stats.quotes+' 处逐人短引。同一句用于多人时按人分别计数。这里只核选段，不代表通读或覆盖全部人物。','',
    '[重游档案](../../../data/canon/repertory.json)中有 '+stats.scenesSharingParagraphs+' 场与所选段落共用段号。资料分别标注该场参与者、仅被提及者和未列入名单者。同段引用不能证明某句已经上演，也不能证明人物知道整段内容。','',
    '每个引用章都核对公开章文件、清单重组文本和 SHA-256。短引保留底本字形及标点，按段内 UTF-16 码元从零计数，包含起点，不含终点。另核对人物档案、出场限制及同段场次。','',
    '运行 `node scripts/validate-ensemble80.mjs` 只读校验，另加 `--write` 仅在校验通过后更新本报告。变更选段或判断须重新复核，生成报告不会自动批准改动。','',
    '审定资料的 SHA-256（按校验结构序列化，省略缩进）为 `'+reviewed+'`。',''
  ].join('\n');
}

if (import.meta.main) {
  const data = canon('ensemble80');
  const stats = validateEnsemble80(data);
  if (process.argv.includes('--write')) {
    writeFileSync(file('reports/acceptance/repertory/ENSEMBLE80.md'),report(data,stats));
  }
  console.log(stats);
}
