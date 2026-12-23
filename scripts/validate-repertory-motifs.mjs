import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {z} from 'zod';

const canon = name => JSON.parse(readFileSync(new URL('../data/canon/' + name + '.json',import.meta.url),'utf8'));
const key = z.string().regex(/^[a-z][a-z0-9-]*$/);
const shortText = limit => z.string().trim().min(1).max(limit).regex(/\p{Script=Han}/u).regex(/^[^\n\r\t<>]*$/u);
const node = z.strictObject({
  sceneId: z.string().regex(/^(original80|cheng120)\.\d{3}\.[a-z][a-z0-9-]*$/),
  beatId: key,
  paragraphId: z.string().regex(/^collated-\d{3}-p\d{4}$/),
  note: shortText(48),
});
const catalogue = z.strictObject({
  version: z.literal(1),
  sourceEdition: z.literal('wikisource-collated'),
  reviewStatus: z.literal('source_checked'),
  motifs: z.array(z.strictObject({
    id: key, title: shortText(12), kind: z.enum(['object','echo']),
    nodes: z.array(node).min(2),
  })).min(8),
});
function check(value,detail) {
  if (!value) throw Error('Repertory motifs: ' + detail);
}

/** Validate the full, unfiltered public records. Multiple beats in one scene may
 * refer to the same paragraph. No cue may jump back to an earlier beat. */
export function validateRepertoryMotifs(input = canon('repertory-motifs'), repertory = canon('repertory')) {
  const data = catalogue.parse(input);
  const corpus = canon('corpus/manifest');
  for (const source of [repertory,corpus]) {
    check(source.reviewStatus === data.reviewStatus && source.sourceEdition === data.sourceEdition, 'unreviewed source');
  }
  check(repertory.version === 1, 'unknown repertory version');
  const sceneIndex = new Map(repertory.scenes.map((s,index) => [s.id,index]));
  check(sceneIndex.size === repertory.scenes.length,'duplicate scene');
  const hashes = new Map();
  const ids = new Set(), titles = new Set();
  let nodes = 0, objects = 0;
  for (const motif of data.motifs) {
    check(!ids.has(motif.id) && !titles.has(motif.title),'duplicate motif ' + motif.id);
    ids.add(motif.id);
    titles.add(motif.title);
    if (motif.kind === 'object') objects++;
    let lastScene = -1, lastBeat = -1, lastParagraph = '';
    for (const {sceneId,beatId,paragraphId} of motif.nodes) {
      const detail = motif.id + ' ' + sceneId + '/' + beatId;
      const index = sceneIndex.get(sceneId);
      check(index !== undefined,'missing scene ' + detail);
      const scene = repertory.scenes[index];
      const number = String(scene.chapter).padStart(3,'0');
      const edition = scene.chapter <= 80 ? 'original80' : 'cheng120';
      check(scene.editionId === edition && sceneId.startsWith(edition + '.' + number + '.'),'edition or chapter ' + detail);
      const beatIndex = scene.beats.findIndex(b => b.id === beatId);
      check(beatIndex >= 0,'missing beat ' + detail);
      const beat = scene.beats[beatIndex];
      check((index > lastScene || (index === lastScene && beatIndex > lastBeat)) && paragraphId >= lastParagraph,
        'repeated or unordered beat ' + detail);
      check(scene.paragraphIds.includes(paragraphId) && beat.paragraphIds.includes(paragraphId)
        && beat.highlight?.paragraphId === paragraphId, 'paragraph outside shot focus ' + detail);
      const chapter = corpus.chapters[scene.chapter - 1];
      check(chapter?.chapter === scene.chapter && paragraphId.startsWith('collated-' + number + '-p'),'wrong chapter ' + detail);
      if (!hashes.has(number)) {
        const text = [chapter.title,...chapter.paragraphs.map(p => p.text)].join('\n\n') + '\n';
        hashes.set(number,createHash('sha256').update(text).digest('hex'));
      }
      check(hashes.get(number) === chapter.sha256 && chapter.sha256 === scene.chapterSha256,'source revision ' + detail);
      const paragraph = chapter.paragraphs[Number(paragraphId.slice(-4)) - 1];
      const {start,end} = beat.highlight;
      check(paragraph?.id === paragraphId && Number.isInteger(start) && Number.isInteger(end)
        && start >= 0 && start < end && end <= paragraph.text.length && paragraph.text.slice(start,end).trim(),
      'missing source text ' + detail);
      lastScene = index;
      lastBeat = beatIndex;
      lastParagraph = paragraphId;
      nodes++;
    }
  }
  return {motifs:ids.size,nodes,objects,echoes:ids.size-objects};
}

if (import.meta.main) console.log(validateRepertoryMotifs());
