import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {validateRepertory} from '../scripts/validate-repertory.mjs';
import type {Repertory, RepertoryBeat} from '../src/repertory/data';
import {allowedRepertory, matchesScene, splitChapter} from '../src/repertory/reading';
import {propState, stagePlan} from '../src/repertory/director';
import {sceneForRelation} from '../src/repertory/Library';
import {costume} from '../src/repertory/staging';

const read = (name: string) => JSON.parse(readFileSync('data/canon/' + name + '.json', 'utf8'));
const catalogue: Repertory = read('repertory');
function findScene(code: string, data = catalogue) {
  const scene = data.scenes.find(s => s.id.endsWith('.' + code));
  if (!scene) throw Error('Missing scene ' + code);
  return scene;
}
const onStage = (b: RepertoryBeat) => b.actors.map(a => a.id);
const modeled = new Set(catalogue.characters.filter(c => c.modelId).map(c => c.id));
const writing = (b: RepertoryBeat) => b.actors.filter(a => a.cue === 'write').map(a => a.id);

describe('reviewed public repertory', () => {
  it('covers every chapter, indexed event and modeled character', () => {
    const counts = validateRepertory();
    expect(counts.characters).toBeGreaterThanOrEqual(112);
    expect(counts.scenes).toBeGreaterThanOrEqual(120);
    expect(counts.beats).toBeGreaterThan(counts.scenes);
    const {characters, scenes, relations} = catalogue;
    expect([...new Set(scenes.map(s => s.chapter))]).toEqual(Array.from({length: 120}, (_, i) => i + 1));
    expect(scenes.map(s => s.paragraphIds[0])).toEqual(scenes.map(s => s.paragraphIds[0]).sort());
    expect(new Set(scenes.map(s => s.eventId).filter(Boolean))).toEqual(
      new Set(read('events').map((event: {id: string}) => event.id)),
    );
    const ids = new Set(characters.map(c => c.id));
    expect(new Set(scenes.flatMap(s => [...s.characterIds, ...s.mentionedIds]))).toEqual(ids);
    expect(new Set(relations.flatMap(r => [r.fromId, r.toId]))).toEqual(ids);
    const modeled = characters.filter(c => c.modelId);
    expect(modeled.length).toBeGreaterThanOrEqual(100);
    expect(new Set(scenes.flatMap(s => s.beats.flatMap(onStage)))).toEqual(new Set(modeled.map(c => c.id)));
    for (const c of modeled) expect(scenes.some(s => s.beats.some(b => onStage(b).includes(c.id)))).toBe(true);
    for (const ch of [23, 26, 27, 37, 40, 48, 74, 76]) {
      expect(scenes.some(s => s.chapter === ch && s.beats.length >= 3)).toBe(true);
    }
  });

  it('refuses duplicate scene IDs, mixed editions, mismatched evidence and borrowed models', () => {
    const rejected = (edit: (copy: Repertory) => void) => {
      const copy = structuredClone(catalogue);
      edit(copy);
      expect(() => validateRepertory(copy)).toThrow();
    };
    rejected(c => {findScene('074.search-siqi', c).id = findScene('074.search-ruhua', c).id;});
    rejected(c => {findScene('082.revisit', c).editionId = 'original80';});
    rejected(c => {c.scenes[0].chapterSha256 = '0'.repeat(64);});
    rejected(c => {c.scenes[0].beats[0].paragraphIds = c.scenes.at(-1)!.paragraphIds;});
    rejected(c => {c.relations[0].chapter = 120;});
    rejected(c => {c.characters[0].modelId = c.characters[1].modelId;});
    rejected(c => {findScene('027.butterflies', c).mentionedIds.push('baochai');});
    rejected(c => {findScene('026.closed-door', c).beats[0].voices.push('daiyu');});
    rejected(c => {findScene('026.closed-door', c).beats[0].observations[0].by = 'baoyu';});
    rejected(c => {findScene('036.revisit', c).beats[1].actors[0].id = 'baoyu';});
    rejected(c => {
      const b = findScene('066.revisit', c).beats[0];
      b.actors.push({id:b.voices.pop()!,slot:'right',cue:'wait'});
    });
    for(const [code, id] of [['001.revisit','xiangling'],['078.requiem','qingwen'],['079.match','yingchun']]) {
      rejected(c => {
        const scene = findScene(code, c);
        scene.mentionedIds = scene.mentionedIds.filter(person => person !== id);
        scene.characterIds.push(id);
        scene.beats[0].actors.push({id,slot:'left',cue:'wait'});
      });
    }
    rejected(c => {findScene('037.poetry-club',c).beats[0].actors.pop();});
    rejected(c => {findScene('037.poetry-club',c).beats[1].actors[0].slot='back.left';});
    rejected(c => {c.trails[0].sceneIds.reverse();});
    rejected(c => {c.trails[0].sceneIds.push('original80.080.missing');});
    rejected(c => {c.characters[0].aliases.push('林黛玉');});
    rejected(c => {c.characters[0].aliasFrom = {未知别名: 9};});
    rejected(c => {c.characters[0].earlyName = {name: '怡红公子', before: 37};});
  });

  it('resolves shared paragraphs to the reviewed scene and never substitutes another scene', () => {
    const pairs = [
      ['zhenshiyin','xiangling','001.revisit'],
      ['zhenshiyin','huoqi','001.revisit'],
      ['zhenshiyin','jiayucun','001.midautumn'],
      ['mingyan','jinrong','009.quarrel'],
      ['jiaqiang','mingyan','009.quarrel'],
      ['baochai','xiaohong','027.butterflies'],
      ['xiaohong','zhuier','027.visitors'],
      ['wenguan','siqi','027.visitors'],
      ['baoyu','xiren','032.revisit'],
      ['daiyu','baoyu','032.confidant'],
      ['qingwen','daiyu','034.revisit'],
      ['chunxian','qingwen','034.railing'],
      ['tanchun','baoyu','037.invitations'],
      ['zijuan','baoyu','057.revisit'],
      ['liuxianglian','baoyu','066.promise-question'],
      ['tanchun','wangshanbaojia','074.tanchun-protest'],
      ['wangshanbaojia','siqi','074.search-siqi'],
      ['ruhua','xichun','074.search-ruhua'],
      ['miaoyu','xiangyun','076.miaoyu-arrives'],
      ['yingchun','wangfuren','080.grievance'],
      ['lishier','jiazheng','099.trust'],
      ['zhenbaoyu','baoyu','115.revisit'],
      ['zijuan','xiren','117.revisit'],
      ['baochai','baoyu','117.take-jade'],
      ['baochai','xiren','117.take-jade'],
      ['baoyu','jiazheng','120.revisit'],
      ['jiazheng','baoyu','120.revisit'],
    ];
    for (const [fromId,toId,code] of pairs) {
      const scene = findScene(code);
      const r = catalogue.relations.find(r => r.chapter===scene.chapter && r.fromId===fromId && r.toId===toId)!;
      expect(r.sceneId).toBe(scene.id);
      expect(sceneForRelation(r,catalogue.scenes)).toBe(scene);
      expect(sceneForRelation(r,catalogue.scenes.filter(s => s!==scene))).toBeUndefined();
      expect(sceneForRelation({...r,sceneId:undefined},catalogue.scenes)).toBeUndefined();
      expect(sceneForRelation(r,[{...scene,editionId:scene.editionId==='original80'?'cheng120':'original80'}])).toBeUndefined();
    }
    const noScene = catalogue.relations.find(r => r.fromId==='qinger' && r.toId==='qiaojie')!;
    expect(sceneForRelation(noScene,catalogue.scenes)).toBeUndefined();
    const simple = catalogue.relations.find(r => r.fromId==='zijuan' && r.toId==='baoyu' && r.chapter===98)!;
    expect(sceneForRelation(simple,catalogue.scenes)).toBe(findScene('098.last-words'));
    expect(sceneForRelation(simple,allowedRepertory(catalogue,97).scenes)).toBeUndefined();
  });

  it('rejects missing, cross-chapter, unrelated-paragraph and absent-person relation links', () => {
    const copy = structuredClone(catalogue);
    const link = copy.relations.find(r => r.fromId==='wangshanbaojia' && r.toId==='siqi')!;
    delete link.sceneId;
    expect(() => validateRepertory(copy)).toThrow(/ambiguous relation/);
    for (const code of ['071.revisit','074.pouch','074.search-ruhua']) {
      link.sceneId = findScene(code).id;
      expect(sceneForRelation(link,copy.scenes)).toBeUndefined();
      expect(() => validateRepertory(copy)).toThrow(/relation target/);
    }
  });

  it('reads each highlight from unmodified source text using JS UTF-16 slice offsets', () => {
    type Chapter = {chapter: number; title: string; paragraphs: {id: string; text: string}[]};
    const corpus: {chapters: Chapter[]} = read('corpus/manifest');
    const chapters = corpus.chapters.map(c => splitChapter(c.chapter,
      [c.title, ...c.paragraphs.map(p => p.text)].join('\n\n') + '\n').paragraphs);
    for (const s of catalogue.scenes) for (const b of s.beats) {
      const range = b.highlight!;
      expect(Object.keys(range).sort()).toEqual(['end', 'paragraphId', 'start']);
      expect(b.paragraphIds).toContain(range.paragraphId);
      const raw = chapters[s.chapter - 1][range.paragraphId];
      const marked = raw.slice(range.start, range.end);
      expect(marked.length).toBeGreaterThan(0);
      expect(marked.length).toBeLessThanOrEqual(160);
      expect(raw.slice(0, range.start) + marked + raw.slice(range.end)).toEqual(raw);
      expect(marked.split(/[。！？]+[”」’』]*/u).filter(Boolean).length).toBeLessThanOrEqual(3);
    }
    const focus = (code: string) => {
      const s = findScene(code);
      return s.beats.map(b => {
        const {paragraphId, start, end} = b.highlight!;
        return chapters[s.chapter - 1][paragraphId].slice(start, end);
      });
    };
    expect(focus('018.guide')).toEqual(['元妃等起身，命寶玉導引，遂同諸人步至園門前，','早見燈光火樹之中，諸般羅列非常。']);
    const door = findScene('026.closed-door');
    expect(new Set(door.beats.map(b => b.highlight!.paragraphId))).toEqual(new Set(['collated-026-p0021']));
    expect(focus('026.closed-door')).toEqual(['叫門', '高聲', '沒聽出來', '笑語'].map(part => expect.stringContaining(part)));
    expect(focus('001.midautumn')).toEqual(['明月', '五十兩白銀'].map(part => expect.stringContaining(part)));
    const witnesses = {
      '001.revisit':['命家人霍啟','再使幾人去尋找'],
      '006.into-town':['天未明','撣了撣衣服','繞到後街'],
      '023.moving-in':['竹子隱著一道曲欄','拍手笑道','二月二十二日'],
      '039.revisit':['白綾裙子','小祠堂','幾百錢','茗煙拍手'],
      '066.revisit':['環珮叮當','似夢非夢','起身稽首'],
      '078.flower-spirit':['總花神','專管這芙蓉花','乃指芙蓉笑道'],
      '078.requiem':['挂于芙蓉枝上','群花之蕊、冰鮫之縠、沁芳之泉、楓露之茗','公子情深'],
      '078.revisit':['焚帛奠茗','山石之後'],
      '079.revisit':['卻是林黛玉','霞影紗'],
      '079.match':['知道了','紫菱洲','燕泥點點污棋枰'],
    };
    for(const [code, parts] of Object.entries(witnesses)) {
      expect(focus(code),code).toEqual(parts.map(part => expect.stringContaining(part)));
    }
    expect(focus('003.arrival')).toEqual(['宁國府','西邊角門'].map(part => expect.stringContaining(part)));
    expect(focus('003.revisit')).toEqual(['笑聲','璉嫂子','拭淚','轉悲為喜'].map(part => expect.stringContaining(part)));
    expect(focus('003.first-meeting')).toEqual(
      ['紫金冠','半舊大襖','面善','有玉沒有','狠命摔去','親與他帶上'].map(part => expect.stringContaining(part)));
    expect(focus('003.quarters')).toEqual(['暫安置','陪侍在外面'].map(part => expect.stringContaining(part)));
    expect(focus('007.forgotten')).toEqual(['小錦匣','人命官司','蓉大奶奶','不記得了'].map(part => expect.stringContaining(part)));
    expect(focus('028.exchange')).toEqual(['玉玦扇墜','松花汗巾'].map(part => expect.stringContaining(part)));
    expect(focus('028.missing-pendant')[0]).toContain('原是襲人的');
    expect(focus('030.revisit')).toEqual(['蹲在花下','手心','半邊臉'].map(part => expect.stringContaining(part)));
    expect(focus('032.confidant')).toEqual(['仕途經濟','知己','放心'].map(part => expect.stringContaining(part)));
    expect(focus('045.swallows')).toEqual(['燕窩','多心'].map(part => expect.stringContaining(part)));
    expect(focus('045.delivery')[0]).toContain('蘅蕪苑的一個婆子');
    expect(focus('052.revisit')).toEqual(['移過燈','拈線','經緯','敲了四下'].map(part => expect.stringContaining(part)));
    expect(focus('096.switch')).toEqual(['掉包','耳邊'].map(part => expect.stringContaining(part)));
    expect(focus('097.revisit')).toEqual(['有字的','兩只手','詩稿','所餘無幾'].map(part => expect.stringContaining(part)));
    expect(focus('097.veil')).toEqual(['雪雁','鶯兒'].map(part => expect.stringContaining(part)));
    expect(focus('120.revisit')).toEqual(['家書','拜了四拜','不言語'].map(part => expect.stringContaining(part)));
    expect(focus('050.quick-verse')[0]).toContain('湘雲笑的彎了腰');
    expect(focus('069.grief')[0]).toContain('向南指');
    expect(focus('103.soup')[0]).toContain('昨日你喝湯');
    expect(focus('117.take-jade')[0]).toContain('在寶玉手里拿了這玉');
    expect(focus('120.snowfield')[0]).toContain('并無一人');
    expect(focus('036.revisit')).toEqual(['齡官起身', '籠子拆了'].map(part => expect.stringContaining(part)));
    expect(focus('066.promise-question')).toEqual(['我卻未見', '混了一個月'].map(part => expect.stringContaining(part)));
    expect(focus('037.poetry-club').slice(4, 6)).toEqual(['謄寫', '案前'].map(part => expect.stringContaining(part)));
    expect(focus('076.moon-poem').slice(1)).toEqual(['鶴影', '花魂'].map(part => expect.stringContaining(part)));
  });

  it('rejects out-of-shot, truncated, reversed and oversized or overlapping marks even when both shots cite valid sentences', () => {
    const copy = structuredClone(catalogue);
    const door = findScene('026.closed-door', copy).beats;
    const second = {...door[1].highlight!};
    const invalid = [
      {...second, paragraphId: 'collated-026-p0009'},
      {...second, start: second.start + 1},
      {...second, end: second.end - 1},
      {...second, start: second.end},
      {...second, end: 999999},
      {...second, start: second.start + 0.5},
      {...second, text: 'extra content'},
    ];
    for (const mark of invalid) {
      door[1].highlight = mark;
      expect(() => validateRepertory(copy)).toThrow();
    }
    door[1].highlight = door[3].highlight;
    expect(() => validateRepertory(copy)).toThrow(/sequence/);
    door[1].highlight = door[0].highlight;
    expect(() => validateRepertory(copy)).toThrow(/overlapping highlight/);
    door[1].highlight = second;
    // Both boundaries are valid, but the run spans more than three sentences.
    const club = findScene('037.poetry-club', copy);
    const start = club.beats.find(b => b.id === 'transcribe')!.highlight!;
    const draft = club.beats.find(b => b.id === 'first-drafts')!.highlight!;
    draft.start = start.start;
    expect(() => validateRepertory(copy)).toThrow(/highlight/);
  });

  it('curates specific scenes even when several stories share a chapter', () => {
    const trail = (title: string) => catalogue.trails.find(t => t.title === title)!.sceneIds;
    expect(catalogue.trails.map(t => t.title)).toEqual([
      '宝黛与金玉', '女儿与诗社', '丫鬟的一生', '荣府家政',
      '两府与外部权力', '薛家与身世', '婚姻与选择', '梦与回声',
    ]);
    const cases = [
      ['宝黛与金玉', '026.closed-door', '026.handkerchief'],
      ['女儿与诗社', '070.peach-club', '070.revisit'],
      ['丫鬟的一生', '027.messenger', '027.burial'],
      ['荣府家政', '039.harvest', '039.revisit'],
      ['两府与外部权力', '033.summons', '003.first-meeting'],
      ['薛家与身世', '062.skirt', '062.revisit'],
      ['婚姻与选择', '079.match', '079.hometown'],
      ['梦与回声', '001.dream-jade', '001.revisit'],
    ];
    for (const [title, include, exclude] of cases) {
      expect(trail(title)).toContain('original80.' + include);
      expect(trail(title)).not.toContain('original80.' + exclude);
    }
    const after80 = (name: string) => trail(name).filter(id => id.startsWith('cheng120.')).map(id => findScene(id.slice(9)).chapter);
    const ending=['096.switch','096.revisit','097.revisit','097.veil','098.revisit','098.last-words'].map(code => 'cheng120.'+code);
    for (const title of ['宝黛与金玉','婚姻与选择']) expect(trail(title).slice(-ending.length)).toEqual(ending);
    expect(trail('宝黛与金玉').slice(0,3)).toEqual(['original80.003.arrival','original80.003.revisit','original80.003.first-meeting']);
    expect(after80('宝黛与金玉').slice(0,2)).toEqual([94,95]);
    expect(trail('女儿与诗社')).toContain('original80.050.snow-hill');
    expect(trail('丫鬟的一生').slice(-4)).toEqual([
      'original80.079.revisit','cheng120.110.revisit','cheng120.110.mourning','cheng120.111.loss',
    ]);
    for(const title of ['丫鬟的一生','梦与回声']) {
      expect(trail(title).filter(id => /^original80\.07[89]\./.test(id))).toEqual([
        'original80.078.flower-spirit','original80.078.requiem','original80.078.revisit','original80.079.revisit',
      ]);
    }
    for (const title of ['丫鬟的一生','荣府家政']) {
      const chest = trail(title).indexOf('original80.074.search-chest');
      expect(trail(title)[chest-1]).toBe('original80.074.pouch');
    }
    for (const title of ['两府与外部权力','薛家与身世']) {
      const verdict = trail(title).indexOf('original80.004.verdict');
      expect(trail(title)[verdict-1]).toBe('original80.004.lost-name');
    }
    expect(after80('两府与外部权力')).toEqual([105, 106, 107]);
    expect(after80('梦与回声')).toEqual([110, 110, 111, 116, 117, 117, 119, 120, 120]);
    expect(after80('薛家与身世')).toEqual([103, 103]);
    for (const [title,prior,next] of [
      ['女儿与诗社','050.snow-poem','050.quick-verse'],
      ['婚姻与选择','069.revisit','069.grief'],
      ['薛家与身世','080.rename','080.shelter'],
      ['薛家与身世','080.shelter','103.companion'],
      ['薛家与身世','103.companion','103.soup'],
      ['梦与回声','110.mourning','111.loss'],
      ['梦与回声','111.loss','116.revisit'],
      ['梦与回声','117.revisit','117.take-jade'],
      ['梦与回声','120.revisit','120.snowfield'],
    ]) {
      const entries=trail(title);
      expect(entries[entries.indexOf(findScene(prior).id)+1]).toBe(findScene(next).id);
    }
  });

  it('separates remembered, absent and departed people from those present in the connecting scenes', () => {
    const verdict = findScene('004.verdict');
    expect(verdict.characterIds).toEqual(['jiayucun']);
    expect(verdict.mentionedIds).toContain('menzi');
    const pouch = findScene('074.pouch');
    expect(pouch.characterIds).toEqual(['wangfuren','wangxifeng']);
    expect(pouch.mentionedIds).toContain('pinger');
    const account = findScene('098.last-words');
    expect(account.characterIds).toEqual(['zijuan','baoyu','tanchun']);
    expect(account.mentionedIds).toContain('daiyu');
    expect(account.beats[0].observations[0]).toMatchObject({by:'baoyu',kind:'heard'});
    expect(account.beats[0].actors.find(a => a.id==='baoyu')?.cue).toBe('sit');
    const news = findScene('119.news');
    expect(news.characterIds).toEqual(['wangfuren','tanchun','liwan']);
    expect(news.mentionedIds).toEqual(['baoyu','jialan']);
    expect(news.beats[0].observations[0]).toMatchObject({by:'wangfuren',kind:'mistaken'});
    expect(findScene('050.quick-verse').beats.map(onStage)).toEqual([['xiangyun','daiyu','baoqin']]);
    expect(findScene('069.grief')).toMatchObject({characterIds:['jialian','jiarong'],mentionedIds:['youerjie']});
    const soup=findScene('103.soup');
    expect(soup.beats.map(onStage)).toEqual([['baochai','xiangling']]);
    expect(soup.beats[0].voices).toEqual(['baochan']);
    expect(soup.mentionedIds).toEqual(['xiagui']);
    expect(allowedRepertory(catalogue,102).characters.some(c => c.id==='baochan')).toBe(false);
    const take=findScene('117.take-jade');
    expect(take.beats.map(onStage)).toEqual([['baochai','baoyu','xiren']]);
    expect(take.beats[0].highlight!.start).toBeGreaterThan(findScene('117.revisit').beats[0].highlight!.end);
    expect(findScene('120.snowfield')).toMatchObject({characterIds:['jiazheng'],mentionedIds:['baoyu']});
  });

  it('distinguishes display anchors, inferred residences and narrated locations', () => {
    expect(findScene('023.read-west')).toMatchObject({certainty: 'display_only', location: '沁芳闸桥边桃树下'});
    expect(findScene('023.moving-in')).toMatchObject({
      certainty:'display_only',placeId:'daguanyuan_gate',eventId:'moving-in',
      characterIds:['baoyu','daiyu','jiamu'],mentionedIds:['baochai','tanchun','xichun','yingchun','liwan','jiazheng'],
    });
    expect(findScene('023.opera')).toMatchObject({placeId: null, certainty: 'unmodeled', characterIds: ['daiyu']});
    expect(findScene('024.companion').characterIds).toContain('xiangling');
    expect(findScene('074.tanchun-protest').certainty).toBe('residency_inference');
    expect(findScene('001.revisit').placeId).toBeNull();
    expect(findScene('120.revisit').placeId).toBeNull();
  });

  it('places the Mid-Autumn gift before the lantern festival and the inquiry before the returned swords', () => {
    const chapter = (n:number) => catalogue.scenes.filter(s => s.chapter===n).map(s => s.id);
    expect(chapter(1)).toEqual(['original80.001.dream-jade','original80.001.midautumn','original80.001.revisit']);
    const gift=findScene('001.midautumn');
    expect(gift.beats.map(onStage)).toEqual([['zhenshiyin','jiayucun'],['zhenshiyin','jiayucun']]);
    expect(gift.beats[1].highlight!.end).toBeLessThan(findScene('001.revisit').beats[0].highlight!.start);
    expect(catalogue.trails.find(t => t.title==='两府与外部权力')!.sceneIds[0]).toBe(gift.id);
    const inquiry=findScene('066.promise-question');
    const wedding=catalogue.trails.find(t => t.title==='婚姻与选择')!;
    expect(wedding.sceneIds.filter(id => id.includes('.066.'))).toEqual(chapter(66));
    expect(chapter(66)).toEqual(['original80.066.swords',inquiry.id,'original80.066.return-gift','original80.066.revisit']);
    expect(inquiry.beats.at(-1)!.highlight!.end).toBeLessThan(findScene('066.return-gift').beats[0].highlight!.start);
    expect(inquiry).toMatchObject({placeId:null,certainty:'unmodeled',characterIds:['liuxianglian','baoyu']});
    expect(inquiry.mentionedIds).toEqual(expect.arrayContaining(['jialian','mingyan','youerjie','yousanjie']));
    expect(inquiry.beats.flatMap(b => b.observations.map(o => [o.by,o.kind]))).toEqual([
      ['baoyu','heard'],['baoyu','seen'],
    ]);
  });

  it('shows the girl under the flowers anonymously until Baoyu recognizes her at Pear Fragrance Court', () => {
    const flowers=findScene('030.revisit');
    for (const ch of [30,35]) {
      const early=allowedRepertory(catalogue,ch);
      expect(early.characters.find(c => c.id==='lingguan')).toMatchObject({
        name:'花下女孩',modelId:null,bio:'',paragraphIds:[],aliases:[],
      });
      expect(matchesScene(flowers,'花下女孩',early.characters)).toBe(true);
      expect(matchesScene(flowers,'龄官',early.characters)).toBe(false);
      expect(JSON.stringify(early)).not.toContain('龄官');
    }
    const known=allowedRepertory(catalogue,36);
    expect(known.characters.filter(c => c.name==='龄官')).toMatchObject([{id:'lingguan',modelId:'lingguan',aliases:['花下女孩']}]);
    expect(matchesScene(flowers,'龄官',known.characters)).toBe(true);
    expect(flowers.beats.map(b => b.id)).toEqual(['trace','palm','rain']);
    expect(flowers.beats.map(onStage)).toEqual(Array.from({length:3},()=>['lingguan','baoyu']));
    expect(flowers.beats.flatMap(b => b.observations.map(o => [o.by,o.kind]))).toEqual([
      ['baoyu','seen'],['lingguan','mistaken'],
    ]);
    const cage=findScene('036.revisit');
    expect(cage.beats.map(b => b.id)).toEqual(['rise','release']);
    expect(cage.beats.map(onStage)).toEqual([['jiaqiang','lingguan','baoyu'],['jiaqiang']]);
    expect(cage.beats[1].voices).toEqual(['lingguan']);
    for (const compact of [true,false]) {
      const limited=allowedRepertory(catalogue,35);
      const cast=new Set(limited.characters.filter(c => c.modelId).map(c => c.id));
      for (const b of flowers.beats) expect(stagePlan(flowers,b,cast,compact)?.visible.map(a => a.id) ?? [])
        .not.toContain('lingguan');
      expect(stagePlan(cage,cage.beats[1],modeled,compact)?.visible.map(a=>a.id)).toEqual(['jiaqiang']);
    }
  });

  it('leaves the slippery moss path before moving to the desk and bookshelves', () => {
    const visit=findScene('040.visit-bamboo');
    expect(visit.beats.map(b => b.id)).toEqual(['slip','books','name']);
    for (const compact of [true,false]) {
      expect(visit.beats.map(b => stagePlan(visit,b,modeled,compact)?.set)).toEqual(['moss','study','study']);
    }
    expect(onStage(visit.beats[0])).toEqual(['liulaolao','hupo','jiamu']);
    expect(visit.beats.flatMap(onStage)).not.toContain('baoyu');
  });

  it('keeps the closed door and false beliefs asymmetric across chapters 26 and 27', () => {
    const door = findScene('026.closed-door');
    expect(door.beats.map(onStage)).toEqual([['daiyu'], ['qingwen'], ['daiyu'], ['daiyu']]);
    expect(door.beats.at(-1)!.voices).toEqual(['baoyu', 'baochai']);
    expect(door.beats.flatMap(b => b.observations.map(o => [o.by, o.kind]))).toEqual([
      ['qingwen', 'unidentified'], ['qingwen', 'unidentified'], ['daiyu', 'heard'], ['daiyu', 'mistaken'],
    ]);
    const pavilion = findScene('027.butterflies');
    expect(new Set(pavilion.characterIds)).toEqual(new Set(['baochai', 'xiaohong', 'zhuier']));
    expect(pavilion.mentionedIds).toEqual(expect.arrayContaining(['daiyu', 'jiayun']));
    expect(pavilion.beats.at(-1)!.observations[0]).toMatchObject({by: 'xiaohong', kind: 'mistaken'});
    const slope = findScene('027.burial');
    expect(slope.beats.flatMap(onStage)).not.toContain('daiyu');
    expect(slope.beats.flatMap(b => b.voices)).toContain('daiyu');
    expect(findScene('028.revisit').characterIds).toContain('daiyu');
  });

  it('links the sash to the later inquiry without letting a witness see an offstage exchange', () => {
    const gifts=findScene('028.exchange');
    expect(gifts.beats.map(b => b.id)).toEqual(['pendant','sashes']);
    expect(gifts.beats.map(onStage)).toEqual([['baoyu','qiguan'],['baoyu','qiguan']]);
    expect(gifts.mentionedIds).toEqual(['shuirong']);
    expect(findScene('028.missing-pendant').beats[0].observations[0]).toMatchObject({by:'xiren',kind:'inferred'});
    expect(findScene('033.summons').mentionedIds).toContain('qiguan');
    const trail=catalogue.trails.find(t => t.title==='两府与外部权力')!.sceneIds;
    expect(trail.slice(trail.indexOf(gifts.id),trail.indexOf(gifts.id)+10)).toEqual([
      gifts.id,'original80.028.missing-pendant','original80.030.dismissal','original80.032.well-news',
      'original80.033.distracted','original80.033.summons','original80.033.accusation',
      'original80.033.intercede','original80.033.revisit','original80.033.second-gate',
    ]);
    const talk=findScene('032.confidant');
    expect(talk.beats.map(b => b.id)).toEqual(['advice','overhear','assure']);
    expect(talk.beats.map(onStage)).toEqual([['baoyu','xiangyun','xiren'],['daiyu'],['baoyu','daiyu']]);
    expect(talk.beats[1].voices).toEqual(['xiangyun','baoyu']);
    expect(talk.beats[1].observations[0]).toMatchObject({by:'daiyu',kind:'heard'});
    expect(findScene('032.revisit').characterIds).not.toContain('daiyu');
  });

  it('keeps the two visits distinct from the courier and assigns the needle to Qingwen alone', () => {
    const [talk,visit,delivery]=catalogue.scenes.filter(s => s.chapter===45);
    expect(talk.characterIds).toEqual(['baochai','daiyu']);
    expect(visit.characterIds).toContain('baoyu');
    expect(delivery.characterIds).toEqual(['daiyu','hengwupo']);
    expect(delivery.mentionedIds).toEqual(['baochai']);
    expect(delivery.beats[0].voices).toEqual(['hengwupo']);
    const fur=findScene('052.revisit');
    expect(fur.beats.map(b => b.id)).toEqual(['inspect','thread','stitch','finish']);
    expect(fur.beats.map(b => b.actors.filter(a => a.cue==='gesture').map(a => a.id)))
      .toEqual([['baoyu'],['sheyue'],['qingwen'],['qingwen']]);
    expect(fur.beats.map(b => b.actors.find(a => a.id==='qingwen')?.cue)).toEqual(['observe','sit','gesture','gesture']);
    expect(new Set(fur.beats.map(b => b.highlight!.paragraphId))).toEqual(new Set(['collated-052-p0018']));
  });

  it('keeps bride, patient and witnesses separate across the two parallel locations', () => {
    const switchPlan=findScene('096.switch');
    expect(new Set(switchPlan.characterIds)).toEqual(new Set(['wangxifeng','wangfuren','jiamu']));
    expect(switchPlan.mentionedIds).toEqual(expect.arrayContaining(['baoyu','baochai','daiyu','xiren']));
    const fire=findScene('097.revisit');
    expect(fire.beats.map(b => b.id)).toEqual(['old-cloth','burn-cloth','burn-pages','remains']);
    expect(fire.beats.filter(b => onStage(b).includes('xueyan')).map(b => b.id)).toEqual(['old-cloth','remains']);
    expect(fire.beats.every(b => b.actors.some(a => a.id==='daiyu' && a.cue==='sit'))).toBe(true);
    expect(fire.beats.at(-1)!.observations[0]).toMatchObject({by:'xueyan',kind:'unidentified'});
    const wedding=findScene('097.veil');
    expect(wedding.beats.map(b => b.id)).toEqual(['escort','unveil']);
    expect(wedding.beats.map(onStage)).toEqual([['baoyu','xueyan'],['baoyu','baochai','yinger']]);
    expect(wedding.beats.map(b => b.observations[0].kind)).toEqual(['mistaken','seen']);
    expect(wedding.mentionedIds).toEqual(['daiyu','zijuan']);
    expect(wedding.beats.flatMap(b => b.voices)).toEqual([]);
    expect(allowedRepertory(catalogue,80).scenes.some(s => s.id===wedding.id)).toBe(false);
  });

  it('does not identify the visitor until the four bows or invent a spoken reply', () => {
    const snow=findScene('120.revisit');
    expect(snow.editionId).toBe('cheng120');
    expect(snow.beats.map(b => b.id)).toEqual(['letter','bows','recognize']);
    expect(snow.beats.map(onStage)).toEqual([['jiazheng'],['jiazheng','baoyu'],['jiazheng','baoyu']]);
    expect(snow.beats.flatMap(b => b.observations.map(o => [o.by,o.kind])))
      .toEqual([['jiazheng','unidentified'],['jiazheng','seen']]);
    expect(snow.beats.flatMap(b => b.actors.filter(a => a.cue==='talk').map(a => a.id))).toEqual(['jiazheng']);
    expect(snow.beats.flatMap(b => b.voices)).toEqual([]);
  });

  it('keeps changes of venue and late arrivals in narrative order', () => {
    expect(findScene('037.poetry-club').characterIds).not.toContain('xiangyun');
    expect(findScene('037.revisit').characterIds).toContain('xiangyun');
    expect(findScene('040.visit-bamboo').mentionedIds).toContain('baoyu');
    expect(findScene('040.granny-banquet').characterIds).toContain('baoyu');
    expect(findScene('048.learn-poetry').beats.slice(0, 3).flatMap(onStage)).not.toContain('baoyu');
    expect(findScene('048.learn-poetry').beats.at(-1)!.paragraphIds).toContain('collated-048-p0011');
    expect(findScene('049.invitation').characterIds).toContain('xiangling');
    expect(findScene('074.search-bamboo').mentionedIds).toContain('baochai');
    expect(catalogue.scenes.filter(s => s.chapter === 74).some(s => s.placeId === 'hengwuyuan')).toBe(false);
    expect(findScene('076.moon-poem').characterIds).not.toContain('miaoyu');
    expect(findScene('076.miaoyu-arrives').beats[0].voices).toEqual(['miaoyu']);
    expect(findScene('076.tea').placeId).toBe('longcuian');
  });

  it('keeps the corner gates, offscreen greeting, two costumes and jade exchange in order', () => {
    const arrival=findScene('003.arrival');
    expect(arrival.beats.map(b => [b.id,b.actors[0].id,b.actors[0].cue])).toEqual([
      ['curtain','daiyu','sit'],['porters','daiyu','walk'],
    ]);
    const welcome=findScene('003.revisit');
    expect(welcome.beats.map(b => b.id)).toEqual(['laughter','enter','tears','smile']);
    expect(welcome.beats[0].voices).toEqual(['wangxifeng']);
    expect(onStage(welcome.beats[0])).toEqual(['daiyu','jiamu']);
    expect(welcome.beats[0].observations[0]).toMatchObject({by:'daiyu',kind:'unidentified'});
    expect(welcome.beats[1].actors.find(a => a.id==='wangxifeng')?.cue).toBe('walk');
    const meeting=findScene('003.first-meeting');
    expect(meeting.beats.map(b => b.id)).toEqual(['crown','return','familiar','ask-jade','throw-jade','soothe']);
    expect(meeting.beats.map(b => b.highlight!.paragraphId)).toEqual(
      [19,19,22,22,22,22].map(p => 'collated-003-p00'+p));
    expect(meeting.beats.map(b => b.actors.find(a => a.id==='baoyu')?.cue)).toEqual(
      ['walk','walk','talk','talk','gesture','listen']);
    expect(meeting.beats.flatMap(b => b.voices)).toEqual(['tanchun']);
    expect(meeting.beats[2].voices).toEqual(['tanchun']);
    expect(meeting.beats.flatMap(onStage)).not.toContain('tanchun');
    expect(meeting.beats.flatMap(b => b.observations.map(o => [o.by,o.kind]))).toEqual([
      ['daiyu','seen'],['baoyu','seen'],['daiyu','inferred'],['baoyu','heard'],
    ]);
    expect(meeting.beats.at(-1)!.text).toContain('从丫鬟手里接过玉');
    const quarters=findScene('003.quarters');
    expect(quarters.beats.map(onStage)).toEqual([['jiamu','baoyu','daiyu'],['baoyu','xiren']]);
    expect(quarters.mentionedIds).toEqual(['xueyan']);
    expect(quarters.beats[1].text).toContain('鹦哥');
    expect(quarters.characterIds).not.toContain('zijuan');
  });

  it('distinguishes the flower box carrier, the witness at the door and the girl being discussed', () => {
    const flowers=findScene('007.forgotten');
    expect(flowers.beats.map(b => b.id)).toEqual(['box','confirm','compare','forget']);
    expect(flowers.beats.map(onStage)).toEqual([
      ['zhouruijia','xiangling','xueyima'],['zhouruijia','jinchuan'],
      ['zhouruijia','xiangling','jinchuan'],['zhouruijia','xiangling','jinchuan'],
    ]);
    expect(flowers.beats[0].voices).toEqual(['wangfuren']);
    expect(flowers.beats[0].actors.find(a => a.id==='xiangling')?.cue).toBe('gesture');
    expect(flowers.beats[1].observations.map(o => o.by)).toEqual(['zhouruijia']);
    expect(flowers.beats[2].actors.find(a => a.id==='xiangling')?.cue).toBe('walk');
    expect(flowers.mentionedIds).toEqual(expect.arrayContaining(['qinkeqing','baochai']));
    for (const ch of [6,7]) {
      const visible=allowedRepertory(catalogue,ch);
      expect(visible.scenes.some(s => s.id===flowers.id)).toBe(ch===7);
      expect(visible.characters.find(c => c.id==='xiangling')?.modelId).toBe(ch===7?'xiangling':null);
    }
  });

  it('does not materialize absent people in recollections, rumors or parallel action', () => {
    const absences = [
      ['078.revisit', 'qingwen'], ['082.revisit', 'baoyu'], ['089.revisit', 'qingwen'],
      ['096.revisit', 'baochai'], ['098.revisit', 'baoyu'], ['101.revisit', 'qinkeqing'],
      ['108.revisit', 'daiyu'], ['112.revisit', 'miaoyu'], ['119.revisit', 'qinger'],
    ];
    for (const [code, id] of absences) {
      expect(findScene(code).mentionedIds).toContain(id);
      expect(findScene(code).characterIds).not.toContain(id);
    }
    const named = catalogue.relations.filter(r => r.fromId === 'liulaolao' && r.toId === 'qiaojie');
    expect(named.map(r => r.chapter)).toEqual([42, 119]);
    expect(findScene('113.revisit').characterIds).toContain('wangxifeng');
    expect(findScene('114.revisit').characterIds).not.toContain('wangxifeng');
  });

  it('stages the correct side of the door and never shows a voice, name or unavailable body', () => {
    for (const compact of [false, true]) {
      const appearances = new Set<string>();
      for (const s of catalogue.scenes) for (const b of s.beats) {
        const plan = stagePlan(s, b, modeled, compact);
        if (!plan) continue;
        const shown = plan.visible.map(a => a.id);
        for (const id of shown) appearances.add(id);
        const gathering = s.id === 'original80.037.poetry-club' && b.id === 'gather';
        expect(shown).toEqual(onStage(b).filter(id => modeled.has(id)).slice(0, compact ? 3 : gathering ? 7 : 5));
        expect([...s.mentionedIds, ...b.voices].some(id => shown.includes(id))).toBe(false);
        expect(stagePlan(s, b, new Set(), compact)).toBeNull();
      }
      expect(appearances).toEqual(modeled);
      const door = findScene('026.closed-door');
      for (const b of door.beats) {
        const plan = stagePlan(door, b, modeled, compact)!;
        const inside = b.id === 'call-2';
        expect(plan.second).toBe(inside);
        expect(plan.visible[0].slot).toBe(inside ? 'door.inner' : 'door.outer');
        for (const t of [0, 0.5, 1]) expect(propState(plan, t).gate).toBe(0);
      }
    }
  });

  it('uses live appearances at the right age and avoids substituting standing poses at sickbeds', () => {
    const appearances = [
      ['005.rest', 'qinkeqing', 'collated-005-p0006'],
      ['004.relatives', 'xuepan', 'collated-004-p0017'],
      ['018.revisit', 'yuanchun', 'collated-018-p0015'],
      ['092.revisit', 'qiaojie', 'collated-092-p0002'],
      ['050.snow-hill', 'baoqin', 'collated-050-p0114'],
      ['026.handkerchief', 'jiayun', 'collated-026-p0009'],
    ];
    for (const compact of [false, true]) {
      const cast = (code: string) => {
        const s = findScene(code);
        return s.beats.flatMap(b => stagePlan(s, b, modeled, compact)?.visible.map(a => a.id) ?? []);
      };
      for (const [code, id, paragraph] of appearances) {
        expect(cast(code)).toContain(id);
        expect(findScene(code).paragraphIds).toContain(paragraph);
      }
      expect(cast('005.rest')).not.toContain('baoyu');
      expect(cast('033.revisit')).not.toContain('baoyu');
      expect(cast('042.revisit')).not.toContain('qiaojie');
      expect(cast('101.revisit')).not.toContain('qinkeqing');
      expect(cast('112.revisit')).not.toContain('miaoyu');
      expect(cast('114.revisit')).not.toContain('wangxifeng');
    }
  });

  it('gives the complete roster a visible part in the compact cast and covers every chapter', () => {
    for(const compact of [true,false]) {
      const cast=new Set<string>();
      const chapters=new Set<number>();
      for(const scene of catalogue.scenes) for(const beat of scene.beats) {
        const plan=stagePlan(scene,beat,modeled,compact);
        if(!plan) throw Error('No playable cast in ' + scene.id + '/' + beat.id);
        if(compact) expect(plan.visible.length).toBeLessThanOrEqual(3);
        for(const actor of plan.visible) {
          expect(onStage(beat)).toContain(actor.id);
          cast.add(actor.id);
        }
        if(plan.visible.length) chapters.add(scene.chapter);
      }
      expect(cast).toEqual(modeled);
      expect(chapters.size).toBe(120);
    }
  });

  it('ties all period variants to their verified roles and moments', () => {
    const variants:Record<string,{agent:string;chapters:number[]}>=
      JSON.parse(readFileSync('config/character-extras.json','utf8')).periodVariants;
    const worn=new Set<string>();
    for(const scene of catalogue.scenes) for(const beat of scene.beats) {
      const plan=stagePlan(scene,beat,modeled,true);
      for(const {id} of plan?.visible ?? []) {
        const key=costume(scene,beat.id,id);
        if(key===id) continue;
        expect(variants[key].agent).toBe(id);
        expect(variants[key].chapters).toContain(scene.chapter);
        worn.add(key);
      }
    }
    expect(worn).toEqual(new Set(Object.keys(variants)));
    expect(findScene('007.school').paragraphIds).toContain('collated-007-p0018');
    for(const [code,beat,id,expected] of [
      ['003.first-meeting','crown','baoyu','baoyu-formal'],
      ['003.first-meeting','return','baoyu','baoyu-home'],
      ['007.forgotten','compare','xiangling','xiangling-early'],
      ['007.revisit','moment','daiyu','daiyu-early'],
      ['007.revisit','moment','baoyu','baoyu-home'],
      ['007.school','moment','baoyu','baoyu-formal'],
      ['001.midautumn','gift','zhenshiyin','zhenshiyin'],
      ['065.ceremony','moment','jialian','jialian-ceremony'],
      ['065.ceremony','moment','youerjie','youerjie-ceremony'],
      ['064.offer','moment','youerjie','youerjie'],
      ['066.swords','moment','jialian','jialian'],
      ['103.revisit','moment','zhenshiyin','zhenshiyin-dao'],
      ['120.revisit','bows','baoyu','baoyu-snow'],
      ['050.snow-hill','moment','baoqin','baoqin-winter'],
      ['049.snow-gathering','moment','daiyu','daiyu-winter'],
      ['049.revisit','moment','xiangyun','xiangyun-winter'],
      ['050.snow-poem','roster','baochai','baochai-winter'],
      ['050.quick-verse','moment','daiyu','daiyu'],
      ['049.invitation','moment','baochai','baochai'],
    ]) {
      const scene=findScene(code);
      const shot=scene.beats.find(b=>b.id===beat)!;
      expect(stagePlan(scene,shot,modeled,true)?.visible.some(a=>a.id===id)).toBe(true);
      expect(costume(scene,beat,id)).toBe(expected);
    }
  });

  it('gives each additional performer an on-stage moment in both layouts', () => {
    const anchors: [string,string,string[]][] = [
      ['001.midautumn','gift',['zhenshiyin','jiayucun']],
      ['002.revisit','moment',['lengzixing','jiayucun']],
      ['004.lost-name','moment',['menzi','jiayucun']],
      ['007.revisit','moment',['zhouruijia','daiyu']],
      ['007.school','moment',['baoyu','qinzhong']],
      ['008.revisit','moment',['baochai','baoyu','yinger']],
      ['031.revisit','another',['sheyue','baoyu','qingwen']],
      ['031.revisit','gather',['qingwen','jiahui','baoyu']],
      ['036.revisit','rise',['jiaqiang','lingguan','baoyu']],
      ['040.visit-bamboo','slip',['liulaolao','hupo','jiamu']],
      ['065.revisit','moment',['youerjie','yousanjie']],
      ['066.promise-question','ask',['liuxianglian','baoyu']],
      ['074.tanchun-protest','defend',['tanchun','wangxifeng','daishu']],
      ['076.tea','find',['zijuan','cuilv','miaoyu']],
      ['084.revisit','moment',['jiazheng','baoyu','mingyan']],
      ['099.trust','moment',['jiazheng','lishier']],
      ['107.revisit','moment',['jiamu','yuanyang','jiashe']],
      ['005.song','moment',['jinghuan']],
      ['007.forgotten','confirm',['jinchuan']],
      ['009.quarrel','moment',['jinrong']],
      ['009.revisit','moment',['jiajun','jialan']],
      ['010.revisit','moment',['zhangyoushi','jiarong']],
      ['011.revisit','moment',['jiarui']],
      ['015.revisit','moment',['shuirong']],
      ['024.revisit','moment',['nier']],
      ['028.exchange','pendant',['qiguan']],
      ['035.revisit','moment',['yuchuan']],
      ['070.revisit','moment',['xueyan']],
      ['080.rename','moment',['xiagui']],
      ['109.revisit','moment',['liuwuer']],
      ['112.revisit','moment',['nuni']],
    ];
    for (const [code,key,ids] of anchors) {
      const scene=findScene(code);
      const beat=scene.beats.find(b => b.id===key)!;
      for (const compact of [true,false]) {
        const plan=stagePlan(scene,beat,modeled,compact)!;
        expect(plan.visible.map(a => a.id),code).toEqual(expect.arrayContaining(ids));
      }
    }
    expect(findScene('036.revisit').beats.filter(b => onStage(b).includes('lingguan')).map(b => b.id)).toEqual(['rise']);
  });

  it('separates the seven founding members from the attendant and the next-day guest', () => {
    const club = findScene('037.poetry-club');
    const first = club.beats[0];
    expect(first.id).toBe('gather');
    expect(first.paragraphIds).toEqual(['collated-037-p0006', 'collated-037-p0007']);
    expect(first.actors.map(a => [a.id,a.cue,a.slot])).toEqual([
      ['tanchun','talk','center'], ['baoyu','walk','left'], ['liwan','walk','right'],
      ['baochai','talk','back.left'], ['daiyu','talk','back.right'],
      ['yingchun','talk','wing.right'], ['xichun','listen','wing.left'],
    ]);
    expect(stagePlan(club,first,modeled,false)?.visible).toEqual(first.actors);
    expect(stagePlan(club,first,modeled,true)?.visible).toEqual(first.actors.slice(0,3));
    expect(club.characterIds.filter(id => id !== 'daishu').sort()).toEqual(
      ['baoyu', 'daiyu', 'baochai', 'tanchun', 'yingchun', 'xichun', 'liwan'].sort(),
    );
    expect(onStage(club.beats.find(b => b.id === 'roles')!)).toEqual(['liwan', 'yingchun', 'xichun']);
    expect(club.beats.filter(b => onStage(b).includes('daishu')).map(b => b.id)).toEqual(['timer']);
    expect(club.beats.flatMap(writing)).toEqual(['tanchun', 'baochai', 'baoyu', 'daiyu']);
    expect(club.beats.map(writing).filter(w => w.length)).toEqual([['tanchun'], ['baochai'], ['baoyu'], ['daiyu']]);
    expect(club.beats.find(b => b.id === 'finish')!.paragraphIds).toContain('collated-037-p0018');
    expect(findScene('037.revisit').beats.flatMap(writing)).toEqual(['xiangyun']);
  });

  it('cuts between successive actions and leaves offscreen reactions offstage', () => {
    const slope = findScene('028.revisit').beats[0];
    expect(onStage(slope)).toEqual(['daiyu']);
    expect(slope.voices).toEqual(['baoyu']);
    const gestures = (code: string) => findScene(code).beats.map(b => b.actors
      .filter(a => a.cue === 'gesture').map(a => a.id));
    expect(gestures('029.revisit')).toEqual([['xiren'], ['daiyu']]);
    expect(gestures('063.flower-lots')).toEqual([['baochai'], [], ['xiangyun']]);
    const fans = findScene('031.revisit').beats;
    expect(fans.map(b => onStage(b).includes('jiahui'))).toEqual([false, false, true]);
    const dream = findScene('048.dream-verse').beats[0];
    expect(onStage(dream)).toEqual(['baochai']);
    expect(dream.voices).toEqual(['xiangling']);
    expect(findScene('057.revisit').beats.map(b => onStage(b).includes('qingwen'))).toEqual([false, true]);
    expect(findScene('074.search-bamboo').beats[0].actors.find(a => a.id === 'daiyu')?.cue).toBe('sit');
    expect(findScene('076.tea').beats.at(-1)!.actors.filter(a => a.cue === 'read').map(a => a.id)).toEqual(['daiyu', 'xiangyun']);
    expect(findScene('085.revisit').mentionedIds).toEqual(['xueke']);
  });

  it('separates the poet from the courier, recorder and person who adds the title', () => {
    const handkerchief = findScene('034.revisit');
    expect(handkerchief.beats.map(onStage)).toEqual([['qingwen', 'daiyu'], ['daiyu']]);
    expect(handkerchief.beats.flatMap(writing)).toEqual(['daiyu']);
    expect(handkerchief.beats[1].paragraphIds).toContain('collated-034-p0014');
    const snow = findScene('050.snow-poem');
    expect(snow.beats.map(writing)).toEqual([['baochai'], [], ['liwan']]);
    expect(snow.beats[1].actors.find(a => a.cue === 'talk')?.id).toBe('wangxifeng');
    expect(findScene('064.revisit').beats.flatMap(writing)).toEqual(['baoyu']);
    expect(findScene('064.revisit').summary).toContain('黛玉的五首');
    const moon = findScene('076.moon-poem');
    expect(moon.beats.flatMap(b => b.actors.filter(a => a.cue === 'talk').map(a => a.id))).toEqual(['xiangyun', 'daiyu']);
    expect(findScene('076.tea').beats.flatMap(writing)).toEqual(['miaoyu', 'miaoyu']);
  });

  it('makes each alias searchable at its documented chapter without duplicating roles', () => {
    const withAlias = (ch: number, alias: string) => allowedRepertory(catalogue, ch).characters
      .filter(c => c.aliases.includes(alias)).map(c => c.id);
    expect(withAlias(79, '秋菱')).toEqual([]);
    for (const alias of ['甄英莲', '英莲', '秋菱']) expect(withAlias(80, alias)).toEqual(['xiangling']);
    for (const alias of ['林红玉', '红玉', '红儿']) expect(withAlias(27, alias)).toEqual(['xiaohong']);
    expect(withAlias(36, '潇湘妃子')).toEqual([]);
    expect(withAlias(37, '潇湘妃子')).toEqual(['daiyu']);
    expect(withAlias(37, '蘅芜君')).toEqual(['baochai']);
    expect(withAlias(37, '藕榭')).toEqual(['xichun']);
    expect(withAlias(23, '焙茗')).toEqual([]);
    expect(withAlias(24, '焙茗')).toEqual(['mingyan']);
    expect(withAlias(27, '蒋玉菡')).toEqual([]);
    expect(withAlias(28, '蒋玉菡')).toEqual(['qiguan']);
    expect(allowedRepertory(catalogue, 80).trails.flatMap(t => t.sceneIds).every(id => id.startsWith('original80.'))).toBe(true);
    expect(findScene('115.revisit').characterIds).toEqual(expect.arrayContaining(['baoyu', 'zhenbaoyu']));
    expect(modeled.has('zhenbaoyu')).toBe(true);
    const pair=findScene('115.revisit');
    for(const compact of [true,false]){
      const actors=stagePlan(pair,pair.beats[0],modeled,compact)!.visible;
      expect(actors.slice(0,2).map(a=>costume(pair,'moment',a.id))).toEqual(['baoyu','zhenbaoyu']);
    }
  });

  it('never exposes the later name or portrait of the missing child in the early chapters', () => {
    for (const limit of [1, 4, 6]) {
      const before = allowedRepertory(catalogue, limit);
      const child = before.characters.find(c => c.id === 'xiangling');
      expect(child).toMatchObject({name: '甄英莲', modelId: null, bio: '', aliases: ['英莲']});
      expect(JSON.stringify(before)).not.toMatch(/香菱|秋菱/);
      expect(before.scenes.filter(s => matchesScene(s, '英莲', before.characters)).map(s => s.chapter))
        .toEqual(limit < 4 ? [1] : [1, 4]);
    }
    const later = allowedRepertory(catalogue, 7);
    expect(later.characters.find(c => c.id === 'xiangling')).toMatchObject({
      name: '香菱', bio: '', aliases: ['甄英莲', '英莲'],
    });
    expect(JSON.stringify(allowedRepertory(catalogue, 79))).not.toContain('秋菱');
  });

  it('unlocks aliases separately from biographies and keeps both ends of each early relation', () => {
    const limits = Array.from({length: 120}, (_, i) => allowedRepertory(catalogue, i + 1));
    for (const [index, allowed] of limits.entries()) {
      const ids = new Set(allowed.characters.map(c => c.id));
      if (allowed.relations.some(r => !ids.has(r.fromId) || !ids.has(r.toId) || r.chapter > index + 1)) {
        throw Error('Invalid relationship at chapter ' + (index + 1));
      }
      const known = new Set(allowed.scenes.map(s => s.id));
      expect(allowed.trails.flatMap(t => t.sceneIds).every(id => known.has(id))).toBe(true);
      expect(allowed.characters.filter(c => c.chapter > index + 1).every(c => !c.bio && !c.paragraphIds.length)).toBe(true);
    }
    for (const c of catalogue.characters) for (const alias of c.aliases) {
      const first = limits.findIndex(data => data.characters.some(person => person.id === c.id &&
        (person.name === alias || person.aliases.includes(alias))));
      expect(first + 1, alias).toBe(c.aliasFrom?.[alias] ?? c.chapter);
    }
  });

  it('does not revive a character after a death or assign a body to a disappearance', () => {
    const lastAllowed = {
      qinkeqing: 13, qingwen: 77, siqi: 91, yuanchun: 94, daiyu: 98,
      yingchun: 109, jiamu: 110, yuanyang: 111, miaoyu: 111, zhaoyiniang: 112, wangxifeng: 113,
    };
    for (const [id, chapter] of Object.entries(lastAllowed)) {
      const later = catalogue.scenes.filter(s => s.chapter > chapter && s.characterIds.includes(id));
      // A figure seen in the vision of chapter 116 is not a living servant in the mansion.
      expect(later.map(s => s.id)).toEqual(id === 'yuanyang' ? ['cheng120.116.revisit'] : []);
    }
  });

  it('stages witnesses instead of reported events, absentees or a child in her older costume', () => {
    const cases: Record<string, [string, string, string, string?, string?][]> = {
      // Beat, set, visible cast, unmodeled actors, offstage voices.
      '001.revisit': [
        ['moment','threshold','zhenshiyin huoqi'],['no-news','threshold','zhenshiyin'],
      ],
      '006.into-town': [
        ['moment','cottage','liulaolao baner'],['dust','threshold','liulaolao baner'],['corner','threshold','liulaolao baner'],
      ],
      '023.moving-in': [
        ['choose','estate','baoyu daiyu'],['agree','estate','baoyu daiyu'],['moment','estate','jiamu baoyu daiyu'],
      ],
      '039.revisit': [
        ['story','estate','liulaolao jiamu baoyu'],['aside','estate','baoyu liulaolao'],
        ['coins','court','baoyu mingyan'],['moment','court','baoyu mingyan'],
      ],
      '066.revisit': [
        ['dream','plain','liuxianglian','','yousanjie'],['moment','temple','liuxianglian'],['salute','temple','liuxianglian'],
      ],
      '078.flower-spirit': [
        ['which','stream','baoyu'],['moment','stream','baoyu','','xiaohuan'],['point','stream','baoyu'],
      ],
      '078.requiem': [
        ['hang','stream','baoyu'],['offerings','stream','baoyu'],['recite','stream','baoyu'],
      ],
      '078.revisit': [['libation','stream','baoyu'],['moment','stream','baoyu']],
      '079.revisit': [['reveal','stream','daiyu baoyu'],['moment','stream','daiyu baoyu']],
      '079.match': [['moment','estate','jiamu'],['linger','bridge','baoyu'],['chess','bridge','baoyu']],
    };
    for (const [code, shots] of Object.entries(cases)) {
      const scene = findScene(code);
      const allowed = allowedRepertory(catalogue, scene.chapter);
      const limited = findScene(code, allowed);
      const available = new Set(allowed.characters.filter(c => c.modelId).map(c => c.id));
      expect(limited.beats.map(b => b.id), code).toEqual(shots.map(shot => shot[0]));
      for (const [index, [id, set, cast, away = '', voices = '']] of shots.entries()) {
        const beat = limited.beats[index];
        const key = code + '/' + id;
        expect(beat.voices.join(' '),key).toBe(voices);
        for (const compact of [false,true]) {
          const plan = stagePlan(limited,beat,available,compact);
          expect(plan?.set,key).toBe(set);
          expect(plan?.visible.map(a => a.id).join(' '),key).toBe(cast);
          expect(plan?.away.join(' '),key).toBe(away);
          const moonlit = ['078.requiem','078.revisit','079.revisit'].includes(code);
          const dark = id === 'moment' && ['001.revisit','006.into-town','039.revisit'].includes(code);
          expect(plan?.night,key).toBe(moonlit || dark);
        }
      }
    }
    const before = allowedRepertory(catalogue,78).scenes.filter(s => s.chapter === 78);
    expect(before.map(s => s.id)).toEqual(['original80.078.flower-spirit','original80.078.requiem','original80.078.revisit']);
    expect(JSON.stringify(before)).not.toMatch(/daiyu|黛玉/);
    for(const scene of before) expect(scene.mentionedIds).toContain('qingwen');
  });
});
