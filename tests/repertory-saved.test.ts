import {readFileSync} from 'node:fs';
import {describe, expect, it, vi} from 'vitest';
import {playbackSource} from '../server/story-playback.mjs';
import type {EditionId} from '../src/data/editions';
import type {CanonData} from '../src/data/types';
import {canPerform, stagePlan} from '../src/repertory/director';
import {approvedForReplay, isSaved, placeForBeat, replayEpisode} from '../src/repertory/saved';
import {isBookPlayback, prepareContinuation, runContinuation} from '../src/simulation/continuation';
import type {Continuation} from '../src/simulation/continuationTypes';
import {agentIds, type Journal} from '../src/simulation/types';
import {createJournal, currentBranch, currentWorld, forkWorld, readJournal, restoreTick, resumeArchive} from '../src/simulation/world';
import {approvedReview} from './review-fixture';

const read = (file:string) => JSON.parse(readFileSync(file, 'utf8'));
const data = Object.fromEntries([
  ...['places','characters','events','sources','routes','relations','editionCatalog'].map(k => [k, read('data/canon/'+k+'.json')]),
  ['manifest', read('public/scene-manifest.json')],
]) as unknown as CanonData;

type Episode = Continuation['episodes'][number];
const start = (edition:EditionId='original80') => prepareContinuation(createJournal(data, edition), data, '', 80);
const roundTrip = (journal:Journal) => readJournal(JSON.stringify(journal), data);
const episode = (journal:Journal) => currentWorld(journal).continuation!.episodes.at(-1)!;
const fork = (journal:Journal) => forkWorld(journal, {type:'world',field:'jia_family_finance',value:55}, '若贾府减省开支');
const main = (journal:Journal):Journal => ({...structuredClone(journal),active:'main'});

// Use the checked public text for Cheng. The other fixture tests metadata only.
// No private import, live model or real user save is needed to run this suite.
function chapterFor(edition:EditionId, chapter:number) {
  if (edition === 'cheng120') {
    const {title,sourceEdition,sha256} = playbackSource(edition, chapter, 'data/canon/corpus');
    return {chapter,title,sourceEdition,sha256};
  }
  if (edition === 'guiyou108') return {chapter,title:'测试回目',sourceEdition:'user-pdf-guiyou108',sha256:'b'.repeat(64)};
  throw Error('Free continuations have no book chapter');
}

// Exercise the same draft, review, movement, snapshot and readback contracts as
// the UI, replacing only the remote provider and real-time animation.
async function advance(journal:Journal, title='窗前两笺', variant:'pair'|'departed'|'walk'='pair') {
  const world = currentWorld(journal);
  const departed = variant==='departed';
  const first = {agent:'daiyu',place:'xiaoxiangguan',action:'write',caption:'铺纸题字'};
  const second = {agent:'baoyu',place:'yihongyuan',action:'rest',caption:'依窗歇息'};
  const walk = {agent:'baoyu',place:'xiaoxiangguan',action:'observe',caption:'看竹梢滴雨'};
  const paragraph = variant==='walk'?'宝玉先在潇湘馆看竹梢滴雨，再回怡红院依窗歇息。'
    :departed?'宝玉独坐怡红院，听见窗外雨声渐歇。':'一场雨过，黛玉在潇湘馆铺纸题字。怡红院里，宝玉依窗歇息。';
  const result = {
    title, review:approvedReview(),
    narrative:(title+'。'+paragraph).repeat(11),
    memory:'窗外雨声已歇。', threads:[], causality:'雨停后各自歇息。', consequences:[],
    characterStates:agentIds.map(agent => ({agent,alive:world.agents[agent].alive && !(departed && agent==='daiyu')})),
    staging:departed?[second]:[variant==='walk'?walk:first,second],
    ...(isBookPlayback(journal)?{sourceChapter:chapterFor(journal.editionId!, (world.continuation!.playbackChapter??80)+1)}:{}),
  };
  const provider = {name:'fixture',narrative:async () => structuredClone(result)};
  return roundTrip(await runContinuation(journal, data, provider, async () => {}, new AbortController().signal, () => {}));
}

describe('saved scene admission', () => {
  it('retains a pre-edition main journal, without requiring new fields for a reviewed scene', async () => {
    const j = await advance(start());
    delete j.editionId;
    delete j.main.uid;
    for (const {worldState} of j.main.snapshots) {
      delete worldState.editionId;
      delete worldState.worldId;
    }
    const replay = replayEpisode(roundTrip(j), 1, data)!;
    expect(replay.scene).toMatchObject({editionId:'original80',chapter:80,certainty:'display_only',eventId:null});
    expect(replay.scene.bookSource).toBeUndefined();
    expect(replay.title).toContain('自由推演');
  });

  const rejected: [string, (ep:Episode) => void][] = [
    ['legacy episode without shots', ep => {delete ep.shots;}],
    ['empty staging', ep => {ep.shots=[];}],
    ['legacy episode without review', ep => {delete ep.review;}],
    ['unapproved review', ep => {ep.review!.approved=false;}],
    ['open issues despite approval', ep => {ep.review!.issues.push('地点待核');}],
    ['blocked check despite approval', ep => {ep.review!.checks[3].status='blocked';}],
    ['duplicate category replacing a required one', ep => {ep.review!.checks[0]=ep.review!.checks[1];}],
    ['blank evidence for a passed check', ep => {ep.review!.checks[2].evidence='   ';}],
    ['blank narrative', ep => {ep.narrative=' ';}],
    ['blank captions', ep => {for (const shot of ep.shots!) shot.caption=' ';}],
  ];
  it.each(rejected)('keeps %s readable but does not stage it', async (_, change) => {
    const j = await advance(start());
    change(episode(j));
    const old = roundTrip(j);
    expect(episode(old).title).toBe('窗前两笺');
    expect(replayEpisode(old, 1, data)).toBeNull();
  });

  it('requires seven distinct passing checks, independent of ordering and without trusting the approval bit', async () => {
    const j = await advance(start());
    const ep = episode(j);
    ep.review!.checks.reverse();
    expect(approvedForReplay(ep)).toBe(true);
    expect(replayEpisode(j,1,data)).not.toBeNull();
    for (let i=0;i<7;i++) {
      const partial=structuredClone(j);
      episode(partial).review!.checks.splice(i,1);
      expect(approvedForReplay(episode(partial))).toBe(false);
      expect(replayEpisode(partial,1,data)).toBeNull();
      // The ordinary storage reader rejects six checks even before replay.
      expect(() => roundTrip(partial)).toThrow();
    }
  });
});

describe('snapshot boundary and physical cast', () => {
  it('reconstructs two different sets and actor cues without using the current camera or substituting actors', async () => {
    const j = await advance(start());
    const {scene,paragraphs,cast} = replayEpisode(j,1,data)!;
    expect(isSaved(scene)).toBe(true);
    expect(paragraphs).toEqual({[scene.id]:episode(j).narrative});
    expect(scene.summary).toBe(episode(j).causality);
    expect(scene.characterIds).toEqual(['daiyu','baoyu']);
    expect(cast.map(c => c.modelId)).toEqual(scene.characterIds);
    expect(scene.beats.map(b => b.paragraphIds)).toEqual([[scene.id],[scene.id]]);
    expect(scene.beats.map(b => b.text)).toEqual(['铺纸题字','依窗歇息']);
    expect(scene.beats.map(b => placeForBeat(scene,b).location)).toEqual(['潇湘馆','怡红院']);
    expect(scene.beats.map(b => placeForBeat(scene,b).placeId)).toEqual(['xiaoxiangguan','yihongyuan']);
    const models = new Set(scene.characterIds);
    expect(canPerform(scene,models)).toBe(true);
    const [a,b] = scene.beats.map(beat => stagePlan(scene,beat,models,false));
    expect(a).toMatchObject({set:'study',visible:[{id:'daiyu',cue:'write'}]});
    expect(b).toMatchObject({set:'chamber',visible:[{id:'baoyu',cue:'wait'}]});
    expect(a!.id).not.toBe(b!.id);
    expect(stagePlan(scene,scene.beats[0],new Set(['baoyu']),true)).toBeNull();
    expect(canPerform(scene,new Set(['baochai']))).toBe(false);
  });

  it('restages the first action even when the same person finished the episode elsewhere', async () => {
    const j=await advance(start(),'雨中归途','walk');
    expect(currentWorld(j).agents.baoyu.location).toBe('yihongyuan');
    const {scene,cast}=replayEpisode(j,1,data)!;
    expect(cast.map(actor => actor.id)).toEqual(['baoyu']);
    expect(scene.beats.map(b => [placeForBeat(scene,b).placeId,b.actors[0].cue])).toEqual([
      ['xiaoxiangguan','observe'],['yihongyuan','wait'],
    ]);
  });

  it('uses life and name at the recorded moment, never a copied episode in a later world', async () => {
    const first = await advance(start());
    const j = await advance(first,'雨歇','departed');
    const past = currentWorld(first).agents.daiyu;
    expect(past.alive).toBe(true);
    expect(currentWorld(j).agents.daiyu.alive).toBe(false);
    currentWorld(j).agents.daiyu.name='后段称谓';
    const old = replayEpisode(j,1,data)!;
    expect(old.cast.find(actor => actor.id==='daiyu')?.name).toBe(past.name);
    expect(old.scene.beats[0].text).toBe('铺纸题字');
    // A stale shot left in a later legacy save cannot resurrect a body.
    episode(j).shots!.unshift(episode(first).shots![0]);
    const later = replayEpisode(roundTrip(j),2,data)!;
    expect(later.cast.map(actor => actor.id)).toEqual(['baoyu']);
    expect(later.scene.beats.map(beat => beat.text)).toEqual(['依窗歇息']);
    expect(later.scene.location).toBe('怡红院');
    currentWorld(j).agents.baoyu.alive=false;
    expect(replayEpisode(j,2,data)).toBeNull();
  });

  it('drops unmodeled invalid locations without borrowing the other shot or an actor home', async () => {
    const j = await advance(start());
    episode(j).shots![0].place='虚构的庭院';
    const scene = replayEpisode(roundTrip(j),1,data)!.scene;
    expect(scene.characterIds).toEqual(['baoyu']);
    expect(scene.beats).toHaveLength(1);
    expect(placeForBeat(scene,scene.beats[0]).placeId).toBe('yihongyuan');
    episode(j).shots![1].place='未知书房';
    expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
  });

  it('reads only the cursor and earlier snapshots, even after recent history rotates', async () => {
    let j = start();
    for (const title of ['第一段','第二段','第三段','第四段']) j=await advance(j,title);
    expect(currentWorld(j).continuation!.episodes.map(ep => ep.number)).toEqual([2,3,4]);
    expect(replayEpisode(j,1,data)!.scene.title).toBe('第一段');
    const rewound = restoreTick(j,2);
    expect(replayEpisode(rewound,1,data)!.scene.title).toBe('第一段');
    expect(replayEpisode(rewound,2,data)!.scene.title).toBe('第二段');
    for (const n of [-1,0,1.5,3,4,Infinity,NaN]) expect(replayEpisode(rewound,n,data)).toBeNull();
    expect(replayEpisode(restoreTick(j,0),1,data)).toBeNull();
    currentWorld(rewound).continuation!.episodes.push(episode(j));
    expect(replayEpisode(roundTrip(rewound),4,data)).toBeNull();
  });

  it('requires an original snapshot, not a later copy after pruning or a duplicate segment number', async () => {
    const j = await advance(await advance(start()),'后段');
    j.main.snapshots.splice(0,2);
    j.main.cursor=0;
    expect(currentWorld(j).continuation!.episodes[0].number).toBe(1);
    expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
    const c=currentWorld(j).continuation!;
    c.episodes.push({...episode(j),title:'重复的同号段'});
    expect(replayEpisode(roundTrip(j),2,data)).toBeNull();
  });

  it('never borrows an approval from later history to stage an unreviewed original', async () => {
    const j=await advance(await advance(start()),'后段');
    const original=j.main.snapshots[1].worldState.continuation!.episodes[0];
    delete original.review;
    expect(approvedForReplay(currentWorld(j).continuation!.episodes[0])).toBe(true);
    expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
    expect(replayEpisode(roundTrip(j),2,data)!.scene.title).toBe('后段');
  });
});

describe('branch ownership', () => {
  it('does not relabel inherited chapters and numbers IF from the fork, not the edition origin', async () => {
    const base = await advance(start('cheng120'),'主线第八十一回');
    const inherited=fork(base);
    expect(replayEpisode(inherited,1,data)).toBeNull();
    const j=await advance(inherited,'分岔第一段');
    expect(currentWorld(j).continuation!.playbackChapter).toBe(81);
    expect(replayEpisode(j,1,data)).toBeNull();
    const first=replayEpisode(j,2,data)!;
    expect(first.title).toMatch(/IF 分支.*第\s*1\s*段/);
    expect(first.scene.bookSource).toBeUndefined();
    expect(first.scene.title).toBe('分岔第一段');
    expect(JSON.stringify(first)).not.toContain('主线第八十一回');
    const back=main(j);
    expect(replayEpisode(back,1,data)!.scene.bookSource).toEqual(chapterFor('cheng120',81));
    expect(replayEpisode(back,2,data)).toBeNull();
    episode(j).sourceChapter=chapterFor('cheng120',82);
    expect(replayEpisode(roundTrip(j),2,data)).toBeNull();
  });

  it('keeps equal sequence numbers separate between main, a replacement IF and the resumed archive', async () => {
    const first = await advance(fork(await advance(start(),'分岔前')),'第一条假设');
    const original = await advance(main(first),'主线后文');
    const replacement = await advance(fork(restoreTick(original,1)),'另一条假设');
    const restored = roundTrip(resumeArchive(replacement,first.if!.uid!));
    const switchedBack = restoreTick(main(restored),2);
    const scenes=[restored,replacement,switchedBack].map(j => replayEpisode(j,2,data)!);
    const titles=['第一条假设','另一条假设','主线后文'];
    expect(scenes.map(s => s.scene.title)).toEqual(titles);
    expect(new Set(scenes.map(s => s.scene.id)).size).toBe(3);
    expect(scenes[0]).toEqual(replayEpisode(first,2,data));
    for (const [index,s] of scenes.entries()) {
      expect(s.paragraphs[s.scene.id]).toContain(titles[index]);
      for (const title of titles.filter((_,i) => i!==index)) expect(JSON.stringify(s)).not.toContain(title);
    }
    expect(replayEpisode(restoreTick(restored,0),2,data)).toBeNull();
    expect(replayEpisode(restoreTick(main(restored),1),2,data)).toBeNull();
  });

  it('uses a known origin after pruning, but never guesses which episodes an older IF inherited', async () => {
    const j=await advance(fork(await advance(start())),'首个分支段');
    const b=currentBranch(j);
    const exact=structuredClone(j);
    delete exact.if!.forkSequence;
    expect(replayEpisode(roundTrip(exact),1,data)).toBeNull();
    expect(replayEpisode(roundTrip(exact),2,data)!.scene.title).toBe('首个分支段');
    b.snapshots.shift();
    b.cursor--;
    expect(replayEpisode(roundTrip(j),2,data)!.scene.title).toBe('首个分支段');
    delete b.forkSequence;
    expect(replayEpisode(roundTrip(j),2,data)).toBeNull();
  });

  it('rejects a contradictory declared origin instead of exposing inherited free text as IF', async () => {
    const j=await advance(fork(await advance(start(),'继承内容')));
    j.if!.forkSequence=0;
    expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
  });

  it('refuses a different IF identity even when the generic branch label and edition match', async () => {
    const j=await advance(await advance(fork(start())));
    const previous=j.if!.snapshots[1].worldState;
    previous.worldId='if:999';
    expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
    previous.worldId=j.if!.uid;
    currentWorld(j).worldId='if:999';
    expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
    expect(replayEpisode(roundTrip(j),2,data)).toBeNull();
  });

  it('does not accept an IF identity on main or mix snapshot branches or editions', async () => {
    const j=await advance(start());
    currentWorld(j).branchId='if';
    expect(replayEpisode(j,1,data)).toBeNull();
    currentWorld(j).branchId='main';
    currentWorld(j).editionId='cheng120';
    expect(replayEpisode(j,1,data)).toBeNull();
    currentWorld(j).editionId='original80';
    currentWorld(j).worldId=j.main.uid='if:123';
    expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
  });
});

describe('book provenance', () => {
  for (const [edition,limit] of [['cheng120',120],['guiyou108',108]] as const) {
    it('checks the beginning and end of '+edition+' without reading another edition', async () => {
      const j=await advance(start(edition));
      const first=replayEpisode(j,1,data)!;
      expect(first.scene).toMatchObject({editionId:edition,bookSource:chapterFor(edition,81),chapter:81});
      expect(first.title).toMatch(/续回演绎.*第\s*81\s*回/);
      const world=currentWorld(j);
      world.storyChapter=world.continuation!.playbackChapter=limit;
      episode(j).number=world.continuation!.sequence=limit-80;
      episode(j).sourceChapter=chapterFor(edition,limit);
      expect(replayEpisode(roundTrip(j),limit-80,data)!.scene.bookSource).toEqual(chapterFor(edition,limit));
      world.storyChapter=world.continuation!.playbackChapter=limit+1;
      episode(j).number=world.continuation!.sequence=limit-79;
      episode(j).sourceChapter!.chapter=limit+1;
      expect(replayEpisode(j,limit-79,data)).toBeNull();
      expect(() => roundTrip(j)).toThrow();
    });
  }

  const mismatches:[string,(j:Journal) => void][]=[
    ['missing attribution', j => {delete episode(j).sourceChapter;}],
    ['wrong original boundary', j => {currentWorld(j).continuation!.source.through=79;}],
    ['wrong source edition', j => {episode(j).sourceChapter=chapterFor('guiyou108',81);}],
    ['wrong source chapter', j => {episode(j).sourceChapter=chapterFor('cheng120',82);}],
    ['wrong world chapter', j => {currentWorld(j).storyChapter=82;}],
    ['wrong playback chapter', j => {currentWorld(j).continuation!.playbackChapter=82;}],
    ['wrong chapter for the sequence even if all chapter fields agree', j => {
      currentWorld(j).storyChapter=currentWorld(j).continuation!.playbackChapter=82;
      episode(j).sourceChapter=chapterFor('cheng120',82);
    }],
    ['missing source heading', j => {episode(j).sourceChapter!.title=' ';}],
    ['adaptation longer than accepted by the server', j => {episode(j).narrative='文'.repeat(1801);}],
  ];
  it.each(mismatches)('does not stage a continuation with %s', async (_, change) => {
    const j=await advance(start('cheng120'));
    change(j);
    expect(replayEpisode(roundTrip(j),1,data)).toBeNull();
  });

  it('rejects book provenance on creative main, swapped books and malformed hashes', async () => {
    const free=await advance(start());
    episode(free).sourceChapter=chapterFor('cheng120',81);
    expect(replayEpisode(roundTrip(free),1,data)).toBeNull();
    const book=await advance(start('guiyou108'));
    episode(book).sourceChapter=chapterFor('cheng120',81);
    expect(replayEpisode(roundTrip(book),1,data)).toBeNull();
    episode(book).sourceChapter={...chapterFor('guiyou108',81),sha256:'invalid'};
    expect(replayEpisode(book,1,data)).toBeNull();
    expect(() => roundTrip(book)).toThrow();
  });
});

it('replays locally without mutating snapshots, retaining live references or making external calls', async () => {
  const j=await advance(fork(await advance(start('cheng120'))),'私有假设');
  const book=main(j);
  const snapshots=(entry:Journal) => JSON.stringify(currentBranch(entry).snapshots);
  const before=[j,book].map(entry => [JSON.stringify(entry),snapshots(entry)]);
  const communication=vi.fn(() => {throw Error('Unexpected communication during saved replay');});
  const storage={getItem:communication,setItem:communication,removeItem:communication,clear:communication};
  try {
    for (const api of ['fetch','WebSocket','XMLHttpRequest','BroadcastChannel','postMessage']) vi.stubGlobal(api,communication);
    vi.stubGlobal('navigator',{sendBeacon:communication});
    vi.stubGlobal('localStorage',storage);
    vi.stubGlobal('sessionStorage',storage);
    expect(replayEpisode(j,1,data)).toBeNull();
    const replay=replayEpisode(j,2,data)!;
    const reading=replayEpisode(book,1,data)!;
    expect(replayEpisode(book,2,data)).toBeNull();
    // Exclude non-public material, including the inherited world and its review.
    expect(JSON.stringify(replay)).not.toContain(j.if!.prompt);
    expect(JSON.stringify(replay)).not.toContain(episode(j).review!.checks[0].evidence);
    expect(JSON.stringify(replay)).not.toContain(currentWorld(j).continuation!.source.tail);
    replay.cast[0].name='临时改名';
    replay.scene.beats[0].text='临时改镜';
    replay.scene.shots[replay.scene.beats[0].id].placeId='临时换景';
    replay.paragraphs[replay.scene.id]='临时改文';
    reading.scene.bookSource!.title='临时改回目';
    expect([j,book].map(entry => [JSON.stringify(entry),snapshots(entry)])).toEqual(before);
    expect(communication).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
