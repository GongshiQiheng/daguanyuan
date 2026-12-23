import {chapterName} from './chapter';
import {fetchJson} from '../providers/fetchJson';
import type {Repertory, RepertoryBeat, RepertoryScene} from './data';
import type {ReplayRequest} from './navigation';

export const observationNames = {heard: '听闻', seen: '亲见', inferred: '推想', mistaken: '误信', unidentified: '未辨明'};
export const locationNames = {explicit: '原著明记', residency_inference: '依居所推定', display_only: '借景', unmodeled: '未列入园图'};
export const sourceNumber = (id: string) => Number(id.slice(id.lastIndexOf('p') + 1));

let catalogue: Repertory | undefined;
export async function fetchRepertory(signal?: AbortSignal) {
  if (catalogue) return catalogue;
  const result = await fetchJson<Repertory>(import.meta.env.BASE_URL + 'data/repertory.json', signal);
  if (result.version !== 1 || result.reviewStatus !== 'source_checked' || result.sourceEdition !== 'wikisource-collated') throw Error('剧目与校本不符');
  return catalogue = result;
}

export function allowedRepertory(data: Repertory, limit: number | null): Repertory {
  if (limit === null) return data;
  const scenes = data.scenes.filter(s => s.chapter <= limit);
  const relations = data.relations.filter(r=>r.chapter<=limit);
  const ids=new Set(scenes.map(s=>s.id));
  const known = new Set([...scenes.flatMap(s => [...s.characterIds, ...s.mentionedIds]),...relations.flatMap(r=>[r.fromId,r.toId])]);
  return {
    ...data, scenes,
    fiction:data.fiction?{...data.fiction,variations:data.fiction.variations.filter(v=>ids.has(v.sceneId))}:undefined,
    motifs:data.motifs?.map(m=>({...m,nodes:m.nodes.filter(n=>ids.has(n.sceneId))})).filter(m=>m.nodes.length),
    trails:data.trails.map(t=>({...t,sceneIds:t.sceneIds.filter(id=>scenes.some(s=>s.id===id)),intro:''})).filter(t=>t.sceneIds.length),
    // A later card can identify an earlier speaker without disclosing their future aliases or fate.
    characters: data.characters.filter(c => known.has(c.id) || c.chapter <= limit)
      .map(c=>{
        const early = c.earlyName && limit < c.earlyName.before;
        const name = early?c.earlyName!.name:c.name;
        const aliases=c.aliases.filter(a=>a!==name&&(c.aliasFrom?.[a]??c.chapter)<=limit);
        const identity={...c,name,aliases,modelId:early?null:c.modelId,aliasFrom:undefined,earlyName:undefined};
        return c.chapter<=limit?identity:{...identity,bio:'',paragraphIds:[]};
      }),
    relations,
  };
}

export const defaultScene = 'original80.026.closed-door';
export function firstScene(data: Pick<Repertory,'scenes'>, req: ReplayRequest, lastId?: string) {
  const scenes = data.scenes;
  if (req.episode) return req.episode.scene;
  const linked = scenes.find(s => req.eventId && s.eventId === req.eventId)
    ?? scenes.find(s => s.chapter === req.chapter)
    ?? scenes.find(s => s.placeId === req.placeId && s.beats.length > 1)
    ?? scenes.find(s => s.placeId === req.placeId)
    ?? scenes.find(s => req.personId && s.characterIds.includes(req.personId));
  return linked ?? scenes.find(s => s.id === lastId) ?? scenes.find(s => s.id === defaultScene) ?? scenes[0];
}


// Return undefined for free text, so an out-of-range chapter never falls
// through to a substring match in a title or a person's name.
function matchChapter(n:number,value:string):boolean|undefined {
  const chapter = value.match(/^第?0*(\d+)回?$/);
  if (chapter) return n === Number(chapter[1]);
  // Accept both the printed heading and the usual shorter spoken form.
  const spoken=value.match(/^第?([零〇一二三四五六七八九十百]+)[回囘]?$/);
  if(spoken&&(/[第回囘十百]/.test(value)||spoken[1].length>1)){
    return chapterName(n)===spoken[1].replace(/〇/g,'零').replace(/^百/,'一百');
  }
}

/** null excludes the chapter, '' accepts all of it. A compound search
 * such as 第四十八回 黛玉 keeps the same results in both directories. */
export function chapterQuery(n:number,input:string) {
  const value=input.toLowerCase().trim().normalize('NFKC');
  const scoped=value.match(/^(第\S+回)\s+(.+)$/);
  const include=matchChapter(n,scoped?.[1]??value);
  return include===undefined?value:include?(scoped?.[2]??''):null;
}

export function matchesScene(scene: RepertoryScene, input: string, people: Repertory['characters']) {
  const value=chapterQuery(scene.chapter,input);
  if(!value)return value==='';
  return [scene.title, scene.location, scene.summary, ...scene.beats.map(b => b.text),
    ...people.filter(c => scene.characterIds.includes(c.id) || scene.mentionedIds.includes(c.id))
      .flatMap(c => [c.name, ...c.aliases])].some(t => t.toLowerCase().includes(value));
}

export function splitChapter(chapter: number, raw: string) {
  const [title, ...paragraphs] = raw.replace(/\n$/, '').split('\n\n');
  return {title, paragraphs: Object.fromEntries(paragraphs.map((p, i) =>
    ['collated-' + String(chapter).padStart(3, '0') + '-p' + String(i + 1).padStart(4, '0'), p]))};
}
export async function loadChapter(chapter: number, sha256: string, signal: AbortSignal) {
  const url = import.meta.env.BASE_URL + 'data/corpus/chapters/' + String(chapter).padStart(3, '0') + '.txt';
  const res = await fetch(url, {signal});
  if (!res.ok) throw Error('原文载入失败');
  const bytes = await res.arrayBuffer();
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
    if (actual !== sha256) throw Error('所选场次的正文版本有变');
  }
  return splitChapter(chapter, new TextDecoder().decode(bytes));
}

/** Segment the actual narration. Keep terminal punctuation and closing quotes
 * attached to the words, and avoid flashing isolated two-character fragments. */
export function subtitlePhrases(text:string, width=25) {
  const glyphs=Array.from(text);
  const lines:string[]=[];
  let start=0;
  while(glyphs.length-start>width){
    let best=-Infinity, end=start+width;
    const ideal=(glyphs.length-start)/Math.ceil((glyphs.length-start)/width);
    for(let i=start+Math.max(1,Math.floor(ideal*.49));i<=start+width;i++){
      const after=glyphs[i],prev=glyphs[i-1];
      const punctuation=/[。？！；…]/.test(prev)?16:/[，”’》、：]/.test(prev)?11:0;
      const orphan=/[，。？！、：”’》；…）]/.test(after)||/[“‘（《]/.test(prev)?24:0;
      const score=punctuation-orphan-Math.abs(i-start-ideal)-Math.max(0,6-(glyphs.length-i))*3;
      if(score>best){end=i;best=score}
    }
    lines.push(glyphs.slice(start,end).join(''));start=end;
  }
  lines.push(glyphs.slice(start).join(''));
  return lines;
}
export function subtitleAt(parts:string[],fraction:number) {
  let n=parts.reduce((count,s)=>count+s.length+3,0)*fraction;
  for(const part of parts) {
    n-=part.length+3;
    if(n<0)return part;
  }
  return parts.at(-1)??'';
}

export function buildTimeline(beats: RepertoryBeat[]) {
  let duration = 0;
  const starts = beats.map(b => {const start = duration; duration += b.durationMs; return start;});
  return {starts, duration};
}
export function momentAt(beats: RepertoryBeat[], elapsed: number) {
  const {starts, duration} = buildTimeline(beats);
  const time = Math.max(0, Math.min(elapsed, duration));
  let index = 0;
  while (index + 1 < beats.length && starts[index+1] <= time) ++index;
  const local = time - starts[index];
  return {index, time, local, fraction: local / beats[index].durationMs, beat: beats[index], done: time === duration};
}
export function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + '∶' + String(seconds % 60).padStart(2, '0');
}
