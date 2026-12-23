import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { z } from 'zod';

const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const canon = name => read('data/canon/' + name + '.json');
const id = z.string().regex(/^[a-z][a-z0-9-]*$/);
const prose = z.string().trim().min(1);
const source = {
  chapter: z.int().min(1).max(120),
  paragraphIds: z.array(z.string().regex(/^collated-\d{3}-p\d{4}$/)).min(1),
};
const clubSlots = ['back.left', 'back.right', 'wing.left', 'wing.right'];
const actor = z.strictObject({
  id, targetId: id.optional(),
  cue: z.enum(['stand', 'walk', 'observe', 'listen', 'talk', 'turn', 'read', 'write', 'sit', 'leave', 'wait', 'gesture']),
  slot: z.enum(['left', 'center', 'right', 'seat', 'behind', 'window.inner', 'window.outer', 'door.inner', 'door.outer', ...clubSlots]),
});
const side = z.strictObject({
  text:prose.max(100),knowledge:prose.max(106),actors:z.array(actor).max(3),
});
// Empty sides are intentional holds on the bolt, water or paper window.
// Casting a name mentioned in the conversation changes what the viewer knows.
const sideCasting = {
  'original80.026.closed-door':{
    'call-1':['daiyu','qingwen'],'call-2':['daiyu','qingwen'],'reply-2':['daiyu','qingwen'],laughter:['daiyu',''],
  },
  'original80.027.butterflies':{
    chase:['baochai',''],hear:['baochai','zhuier xiaohong'],open:['baochai','xiaohong zhuier'],
    pretend:['baochai xiaohong zhuier','xiaohong zhuier baochai'],believe:['','xiaohong zhuier'],
  },
  'original80.048.rhyme':{
    pace:['xiangling',''],window:['xiangling','tanchun xiangling'],mishear:['xiangling','tanchun xiangling'],
  },
};
// An adult portrait, a reported encounter or an apparition must not be
// promoted to an onstage participant when a scene gains a set.
const witnessed = {
  'original80.001.revisit': {actors:['zhenshiyin','huoqi']},
  'original80.006.into-town': {actors:['liulaolao','baner']},
  'original80.023.moving-in': {actors:['baoyu','daiyu','jiamu']},
  'original80.030.dismissal': {actors:['jinchuan','baoyu','wangfuren','yuchuan'],voices:{'send-away':['jinchuan']}},
  'original80.032.well-news': {actors:['xiren','baochai']},
  'original80.032.consolation': {actors:['wangfuren','baochai']},
  'original80.033.distracted': {actors:['baoyu','jiazheng']},
  'original80.033.accusation': {actors:['jiazheng','jiahuan'],voices:{'aside-charge':['jiahuan']}},
  'original80.033.intercede': {actors:['jiazheng','jiamu'],voices:{'stop-blow':['wangfuren'],rebuke:['jiazheng']}},
  'original80.033.second-gate': {actors:['mingyan','xiren']},
  'original80.039.revisit': {actors:['liulaolao','jiamu','baoyu','mingyan']},
  'original80.066.revisit': {actors:['liuxianglian'],voices:{dream:['yousanjie']}},
  'original80.078.flower-spirit': {actors:['baoyu'],voices:{moment:['xiaohuan']}},
  'original80.078.requiem': {actors:['baoyu']},
  'original80.078.revisit': {actors:['baoyu']},
  'original80.079.revisit': {actors:['daiyu','baoyu']},
  'original80.079.match': {actors:['jiamu','baoyu']},
  'original80.080.shelter': {actors:['baochai','xueyima','xiangling']},
  'cheng120.103.companion': {actors:['xueyima','jialian']},
  'cheng120.110.mourning': {actors:['yuanyang','wangxifeng']},
  'cheng120.111.loss': {actors:['baoyu','xiren','jiazheng','jialian']},
};
const beat = z.strictObject({
  sides:z.strictObject({outer:side,inner:side}).optional(),
  id, durationMs: z.int().positive(), text: prose, direction: prose,
  paragraphIds: source.paragraphIds, actors: z.array(actor), voices: z.array(id),
  highlight: z.strictObject({paragraphId: prose, start: z.int().nonnegative(), end: z.int().positive()}).optional(),
  observations: z.array(z.strictObject({
    by: id, kind: z.enum(['heard', 'seen', 'inferred', 'mistaken', 'unidentified']), text: prose,
  })),
});
const scene = z.strictObject({
  ...source, id: z.string().regex(/^(original80|cheng120)\.\d{3}\.[a-z][a-z0-9-]*$/),
  editionId: z.enum(['original80', 'cheng120']),
  title: prose, summary: prose, location: prose, placeId: z.string().nullable(),
  certainty: z.enum(['explicit', 'residency_inference', 'display_only', 'unmodeled']),
  eventId: id.nullable(), chapterSha256: z.string().regex(/^[a-f\d]{64}$/),
  characterIds: z.array(id), mentionedIds: z.array(id), beats: z.array(beat).min(1),
});
const catalogue = z.strictObject({
  version: z.literal(1), sourceEdition: z.literal('wikisource-collated'),
  reviewStatus: z.literal('source_checked'), note: prose,
  characters: z.array(z.strictObject({
    ...source, id, name: prose, aliases: z.array(prose), aliasFrom: z.record(prose, source.chapter).optional(),
    earlyName: z.strictObject({name: prose, before: source.chapter}).optional(),
    bio: prose, modelId: id.nullable(),
  })).min(112),
  relations: z.array(z.strictObject({...source, fromId: id, toId: id, label: prose, sceneId: scene.shape.id.optional()})).min(1),
  scenes: z.array(scene).min(120),
  trails: z.array(z.strictObject({
    title: prose, intro: prose, sceneIds: z.array(scene.shape.id).min(2),
  })).length(8),
});

function check(condition, detail) {
  if (!condition) throw Error('Repertory: ' + detail);
}
function distinct(items, detail) {
  check(new Set(items).size === items.length, 'duplicate ' + detail);
}
function sameSet(items, expected, detail) {
  distinct(items, detail);
  check(items.length === expected.size && items.every(item => expected.has(item)), detail);
}

// UTF-16 offsets in the untouched source. A shot can share one sentence
// with its neighbour only at a comma, covering the sentence without gaps.
function checkHighlight(beat, texts, prior, next, anchors, detail) {
  if (!beat.highlight) return prior;
  const {paragraphId, start, end} = beat.highlight;
  check(beat.paragraphIds.includes(paragraphId), 'highlight outside beat ' + detail);
  const raw = texts.get(paragraphId);
  check(start < end && end <= raw.length && end - start <= 160, 'highlight bounds ' + detail);
  const sentences = [...raw.matchAll(/[^。！？]+(?:[。！？]+[”」’』]*)?/gu)];
  const continues = (offset, mark, edge) => mark?.paragraphId === paragraphId &&
    mark[edge] === offset && raw[offset - 1] === '，';
  const first = sentences.findIndex(m => m.index === start ||
    (m.index < start && start < m.index + m[0].length && continues(start, prior, 'end')));
  const last = sentences.findIndex(m => m.index + m[0].length === end ||
    (m.index < end && end < m.index + m[0].length && continues(end, next, 'start')));
  check(first >= 0 && last >= first && last - first < 3, 'highlight sentence boundary ' + detail);
  check(!prior || paragraphId > prior.paragraphId || (paragraphId === prior.paragraphId && start >= prior.start),
    'highlight sequence ' + detail);
  // Passage renders links from every scene on the same paragraph.
  const spans = anchors.get(paragraphId) ?? [];
  check(!spans.some(other => start < other.end && other.start < end), 'overlapping highlight ' + detail);
  spans.push(beat.highlight);
  anchors.set(paragraphId, spans);
  return beat.highlight;
}

/** Validate reviewed public records before publishing. No writes or private inputs. */
// The garden sketch is bundled in the optional stage. Only a reviewed
// three-shot sequence is eligible, with no edition, quotation or chapter.
export function validateMorning(input=canon('morning')) {
  const shot=(name,ms)=>z.strictObject({
    id:z.literal(name),name:prose.max(16),durationMs:z.literal(ms),text:prose.max(60),direction:prose.max(100),
  });
  return z.strictObject({
    id:z.literal('garden.morning'),kind:z.literal('artistic'),reviewStatus:z.literal('staging_checked'),
    placeId:z.literal('xiaoxiangguan'),location:z.literal('潇湘馆'),actorId:z.literal('daiyu'),
    title:prose.max(16),notice:prose.startsWith('原创小景'),
    shots:z.tuple([shot('enter',6600),shot('listen',5800),shot('leaf',9200)]),
  }).parse(input);
}

export function validateRepertory(input = canon('repertory')) {
  const data = catalogue.parse(input);
  const corpus = canon('corpus/manifest');
  check(corpus.sourceEdition === data.sourceEdition && corpus.reviewStatus === data.reviewStatus, 'unreviewed source');
  check(corpus.chapters.length === 120, 'incomplete source');
  const paragraphs = corpus.chapters.map(({chapter, title, paragraphs, sha256}, index) => {
    const text = [title, ...paragraphs.map(p => p.text)].join('\n\n') + '\n';
    check(chapter === index + 1 && createHash('sha256').update(text).digest('hex') === sha256, 'chapter ' + chapter);
    return new Set(paragraphs.map(p => p.id));
  });
  const texts = new Map(corpus.chapters.flatMap(ch => ch.paragraphs.map(p => [p.id, p.text])));
  const evidence = ({chapter, paragraphIds}) => {
    distinct(paragraphIds, 'evidence in chapter ' + chapter);
    for (const key of paragraphIds) check(paragraphs[chapter - 1].has(key), 'unmatched ' + key + ' in chapter ' + chapter);
  };
  const people = new Map(data.characters.map(c => [c.id, c]));
  check(people.size === data.characters.length, 'duplicate character');
  distinct(data.characters.flatMap(c => [c.name, ...c.aliases]), 'character name or alias');
  const models = {
    ...read('config/simulation.characters.json').characters,
    ...read('config/character-extras.json').characters,
  };
  check(Object.keys(models).length >= 100, 'incomplete acting roster');
  for (const [key, model] of Object.entries(models)) {
    check(people.get(key)?.name === model.name && people.get(key).modelId === key, 'unmatched model ' + key);
  }
  for (const c of canon('characters')) check(people.get(c.id)?.name === c.name, 'renamed character ' + c.id);
  for (const c of data.characters) {
    evidence(c);
    for (const alias of Object.keys(c.aliasFrom ?? {})) check(c.aliases.includes(alias), 'missing alias for ' + c.id);
    if (c.earlyName) {
      const {name, before} = c.earlyName;
      check(c.aliases.includes(name) && (c.aliasFrom?.[name] ?? c.chapter) < before, 'early name not yet readable for ' + c.id);
    }
    check(c.modelId === null || (c.modelId === c.id && Object.hasOwn(models, c.id)), 'borrowed model ' + c.id);
  }
  for (const r of data.relations) {
    evidence(r);
    check(r.fromId !== r.toId && people.has(r.fromId) && people.has(r.toId), 'relation ' + r.label);
  }
  const places = new Set(canon('places').map(p => p.id));
  const events = new Map(canon('events').map(e => [e.id, e]));
  const covered = new Set();
  const anchors = new Map();
  let beats = 0;
  let previous = '';
  distinct(data.scenes.map(s => s.id), 'scene ID');
  for (const s of data.scenes) {
    evidence(s);
    check(s.paragraphIds[0] >= previous, 'out of sequence ' + s.id);
    previous = s.paragraphIds[0];
    covered.add(s.chapter);
    check(s.editionId === (s.chapter <= 80 ? 'original80' : 'cheng120'), 'edition ' + s.id);
    check(s.id.startsWith(s.editionId + '.' + String(s.chapter).padStart(3, '0') + '.'), 'scene prefix ' + s.id);
    check(s.chapterSha256 === corpus.chapters[s.chapter - 1].sha256, 'source revision ' + s.id);
    check(s.certainty === 'unmodeled' ? s.placeId === null : places.has(s.placeId), 'place ' + s.id);
    if (s.eventId !== null) {
      const event = events.get(s.eventId);
      check(event?.chapter === s.chapter && event.displayPlaceId === s.placeId, 'event ' + s.id);
    }
    const involved = [...s.characterIds, ...s.mentionedIds];
    distinct(involved, 'participating or mentioned character in ' + s.id);
    for (const key of involved) check(people.has(key), 'unknown ' + key + ' in ' + s.id);
    distinct(s.beats.map(b => b.id), 'beat in ' + s.id);
    const participants = new Set();
    let previousHighlight;
    for (const [i, b] of s.beats.entries()) {
      ++beats;
      const detail = s.id + '/' + b.id;
      evidence({chapter: s.chapter, paragraphIds: b.paragraphIds});
      previousHighlight = checkHighlight(b, texts, previousHighlight, s.beats[i+1]?.highlight, anchors, detail);
      const visible = b.actors.map(a => a.id);
      for (const id of visible) check(people.get(id)?.modelId === id, 'actor without a model in ' + detail + ': ' + id);
      const present = [...visible, ...b.voices];
      const sides=sideCasting[s.id]?.[b.id];
      check(!!sides===!!b.sides,'two-sided staging in '+detail);
      if(sides)for(const [i,view] of [b.sides.outer,b.sides.inner].entries()){
        check(view.actors.map(a=>a.id).join(' ')===sides[i],'point of view cast in '+detail);
        for(const a of view.actors)check(people.get(a.id)?.modelId===a.id&&
          s.beats.some(t=>t.actors.some(c=>c.id===a.id&&c.slot===a.slot))&&
          (!a.targetId||view.actors.some(other=>other.id===a.targetId)),'point of view mark in '+detail);
      }
      distinct(present, 'actor or voice in ' + detail);
      distinct(b.actors.map(a => a.slot), 'slot in ' + detail);
      const viewpoint = witnessed[s.id];
      if (viewpoint) {
        check(b.highlight && visible.some(id => people.get(id)?.modelId), 'missing witnessed action in ' + detail);
        check(visible.every(id => viewpoint.actors.includes(id)), 'unsupported actor in ' + detail);
        sameSet(b.voices, new Set(viewpoint.voices?.[b.id] ?? []), 'offstage account in ' + detail);
      }
      if (detail === 'original80.036.revisit/release') {
        sameSet(visible, new Set(['jiaqiang']), 'person releasing the bird');
        sameSet(b.voices, new Set(['lingguan']), 'offstage question during bird release');
      }
      if (detail === 'original80.037.poetry-club/gather') {
        sameSet(visible, new Set(['tanchun', 'baoyu', 'liwan', 'baochai', 'daiyu', 'yingchun', 'xichun']), 'founding members in ' + detail);
        check(clubSlots.every(slot => b.actors.some(a => a.slot === slot)), 'missing club position in ' + detail);
      } else {
        check(b.actors.every(a => !clubSlots.includes(a.slot)), 'unexpected club position in ' + detail);
      }
      for (const key of present) participants.add(key);
      for (const a of b.actors) if (a.targetId) check(visible.includes(a.targetId), 'absent target in ' + detail);
      for (const o of b.observations) check(present.includes(o.by), 'absent witness in ' + detail);
    }
    sameSet(s.characterIds, participants, 'participant list in ' + s.id);
    sameSet(s.paragraphIds, new Set(s.beats.flatMap(b => b.paragraphIds)), 'paragraph list in ' + s.id);
  }
  check(covered.size === 120, 'missing chapters');
  const linked = new Set(data.scenes.flatMap(s => s.paragraphIds));
  for (const record of [...data.characters, ...data.relations]) {
    for (const key of record.paragraphIds) check(linked.has(key), 'no readable scene for ' + key);
  }
  const sceneOrder = new Map(data.scenes.map((s, index) => [s.id, index]));
  for (const r of data.relations) {
    const candidates = data.scenes.filter(s => s.chapter === r.chapter && s.paragraphIds.some(p => r.paragraphIds.includes(p)));
    const matches = candidates.filter(s => [r.fromId, r.toId].every(id => s.characterIds.includes(id) || s.mentionedIds.includes(id)));
    if (candidates.length > 1 && matches.length) check(r.sceneId, 'ambiguous relation ' + r.label);
    if (r.sceneId) check(matches.some(s => s.id === r.sceneId), 'relation target outside its source or people ' + r.sceneId);
  }
  distinct(data.trails.map(t => t.title), 'trail');
  for (const trail of data.trails) {
    let last = -1;
    for (const key of trail.sceneIds) {
      const index = sceneOrder.get(key);
      check(index !== undefined && index > last, 'unknown, repeated or unordered scene ' + key + ' in ' + trail.title);
      last = index;
    }
  }
  return {characters: people.size, relations: data.relations.length, scenes: data.scenes.length, beats};
}

if (import.meta.main) console.log(validateRepertory());
