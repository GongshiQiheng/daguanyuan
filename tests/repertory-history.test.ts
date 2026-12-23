import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,describe,expect,it,vi} from 'vitest';
import type {EditionId} from '../src/data/editions';
import type {CanonData} from '../src/data/types';
import StoryHistory,{openSavedStory} from '../src/panels/StoryHistory';
import {earlierStories,hasEarlierStories,matchesStory} from '../src/repertory/history';
import {useReplay} from '../src/repertory/navigation';
import {replayEpisode} from '../src/repertory/saved';
import {prepareContinuation} from '../src/simulation/continuation';
import {reviewSchema,type Continuation} from '../src/simulation/continuationTypes';
import {canContinue,hiddenWorld,requiredChapter} from '../src/simulation/readingLimit';
import {useSimulation} from '../src/simulation/store';
import type {Journal} from '../src/simulation/types';
import {createJournal,currentBranch,currentWorld,forkWorld,readJournal,restoreTick,resumeArchive} from '../src/simulation/world';
import {useGarden} from '../src/state/store';
import {approvedReview} from './review-fixture';

const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const data=Object.fromEntries([
 ...['places','characters','events','sources','routes','relations','editionCatalog'].map(k=>[k,read('data/canon/'+k+'.json')]),
 ['manifest',read('public/scene-manifest.json')],
]) as unknown as CanonData;
type Episode=Continuation['episodes'][number];
const at=(j:Journal,i:number)=>currentBranch(j).snapshots[i].worldState;
const ep=(j:Journal,i:number)=>at(j,i).continuation!.episodes.at(-1)!;
const fork=(j:Journal)=>forkWorld(j,{type:'world',field:'jia_family_finance',value:55},'不入目录的设想');
const roundTrip=(j:Journal)=>readJournal(JSON.stringify(j),data);

// Synthetic public metadata and private-field sentinels. No actual saved game,
// model call, chapter body, storage or HTTP endpoint is needed.
function append(j:Journal,count:number,prefix:string){
 const branch=currentBranch(j);
 for(let i=0;i<count;i++){
  const snapshot=structuredClone(branch.snapshots[branch.cursor]);
  const world=snapshot.worldState,c=world.continuation!,n=++c.sequence;
  world.tick++;
  const episode:Episode={number:n,title:prefix+n,narrative:'窗前落雨'+n+'。\n'+'竹梢滴雨，黛玉铺纸题字。'.repeat(20),
   causality:'雨声渐歇。',review:reviewSchema.parse(approvedReview()),shots:[{agent:'daiyu',place:'xiaoxiangguan',action:'write',caption:'铺纸题字'}]};
  if(j.active==='main'&&j.editionId!=='original80'){
   world.storyChapter=c.playbackChapter=80+n;
   episode.sourceChapter={chapter:80+n,title:'示例回目',sourceEdition:j.editionId==='cheng120'?'wikisource-collated':'user-pdf-guiyou108',sha256:'c'.repeat(64)};
  }
  c.episodes=[...c.episodes,episode].slice(-3);
  c.direction=c.memory=c.source.tail='不入目录的前情';
  branch.snapshots.push(snapshot);
  branch.cursor++;
 }
 return j;
}
function sample(count=6,id:EditionId='original80'){
 return append(prepareContinuation(createJournal(data,id),data,'',80),count,'主线题名');
}
afterEach(()=>{
 vi.unstubAllGlobals();
 useReplay.setState({request:null});
 useGarden.setState(useGarden.getInitialState(),true);
 useSimulation.setState(useSimulation.getInitialState(),true);
});

describe('往期故事 · 本线阅读',()=>{
 it('仅在展开时检索旧快照，未满四段时不重复列出已显示的正文',()=>{
  expect(renderToStaticMarkup(createElement(StoryHistory,{journal:sample(3)}))).toBe('');
  const journal=sample(4);
  Object.defineProperty(journal.main.snapshots,1,{get(){throw Error('折叠状态扫描了往期')}});
  const html=renderToStaticMarkup(createElement(StoryHistory,{journal}));
  expect(html).toContain('往期故事');
  expect(html).toContain('aria-expanded="false"');
  expect(html).not.toMatch(/查找往期故事|主线题名|窗前落雨/);
 });
 it('只投影正文、标题、编号和核对标志，支持全角检索和精确号数',()=>{
  const j=roundTrip(sample(15)),rows=earlierStories(j);
  expect(rows.map(r=>r.number)).toEqual([12,11,10,9,8,7,6,5,4,3,2,1]);
  expect(rows[0]).toEqual({number:12,title:'主线题名12',narrative:ep(j,12).narrative,label:'第 12 段',reviewed:true});
  expect(JSON.stringify(rows)).not.toMatch(/不入目录|"caption"|"source"|"checks"/);
  const search=(text:string)=>rows.filter(r=>matchesStory(r,text)).map(r=>r.number);
  expect(search(' 第１段 ')).toEqual([1]);
  expect(search('1')).toEqual([1]);
  expect(search('第1回')).toEqual([]);
  expect(search('主线题名１２')).toEqual([12]);
  expect(search('落雨２。')).toEqual([2]);
  expect(search('不入目录')).toEqual([]);
  expect(search('  ')).toHaveLength(12);
 });
 it('回到旧时间点绝不读未来快照，也不取当前段之后的同号副本',()=>{
  const j=restoreTick(sample(8),5);
  Object.defineProperty(j.main.snapshots,6,{get(){throw Error('越过游标')}});
  expect(earlierStories(j).map(r=>r.number)).toEqual([2,1]);
  expect(replayEpisode(j,7,data)).toBeNull();
  expect(replayEpisode(j,2,data)?.scene.title).toBe('主线题名2');
  at(j,1).tick=currentWorld(j).tick+1;
  expect(earlierStories(j).map(r=>r.number)).toEqual([2]);
  expect(replayEpisode(j,1,data)).toBeNull();
 });
 it('旧档缺审或缺镜头保留可读正文，不把后续副本的核对结果借给它',()=>{
  const j=sample();
  delete j.editionId;
  delete j.main.uid;
  for(const {worldState} of j.main.snapshots){delete worldState.editionId;delete worldState.worldId}
  delete ep(j,1).review;
  delete ep(j,2).shots;
  const save=roundTrip(j),rows=earlierStories(save);
  expect(rows.map(r=>[r.number,r.reviewed])).toEqual([[3,true],[2,true],[1,false]]);
  for(const n of [1,2])expect(replayEpisode(save,n,data)).toBeNull();
  expect(replayEpisode(save,3,data)?.scene.title).toBe('主线题名3');
 });
 it('互动产生的同段快照不会多列、改标题、补齐已拒绝的演出',()=>{
  const j=sample();
  const duplicate=structuredClone(j.main.snapshots[1]);
  duplicate.worldState.continuation!.episodes[0].title='后来的副本';
  j.main.snapshots.splice(2,0,duplicate);
  j.main.cursor++;
  expect(earlierStories(j).map(r=>r.title)).toEqual(['主线题名3','主线题名2','主线题名1']);
  ep(j,1).review!.approved=false;
  expect(earlierStories(j).map(r=>r.number)).toEqual([3,2]);
  expect(replayEpisode(j,1,data)).toBeNull();
 });
 const rejected:[string,(j:Journal)=>void][]=[
  ['跨分支',j=>{at(j,1).branchId='if'}],
  ['跨世界',j=>{at(j,1).worldId='if:123'}],
  ['错版',j=>{at(j,1).editionId='cheng120'}],
  ['原文起点',j=>{at(j,1).continuation!.source.through=79}],
  ['来源混用',j=>{at(j,1).continuation!.source.imported=true}],
  ['来源摘要',j=>{at(j,1).continuation!.source.sha256='other'}],
  ['重复同号',j=>{at(j,1).continuation!.episodes.push(ep(j,1))}],
  ['无正文',j=>{ep(j,1).narrative='  '}],
  ['未通过',j=>{ep(j,1).review!.approved=false}],
  ['有遗留问题',j=>{ep(j,1).review!.issues=['待核']}],
  ['核对阻断',j=>{ep(j,1).review!.checks[0].status='blocked'}],
  ['核对项重复',j=>{ep(j,1).review!.checks[0]=ep(j,1).review!.checks[1]}],
  ['核对依据为空',j=>{ep(j,1).review!.checks[0].evidence='   '}],
 ];
 it.each(rejected)('拒绝异常原快照 %s，仍可读其他段',(_,reject)=>{
  const j=sample();
  reject(j);
  expect(earlierStories(j).map(r=>r.number)).toEqual([3,2]);
  expect(replayEpisode(j,1,data)).toBeNull();
 });
});

describe('往期故事 · 分支和版本隔离',()=>{
 it('只从分岔之后开始编号，换线与恢复归档时同号指向各自的正文',()=>{
  const first=append(fork(sample(5)),5,'甲线');
  expect(hasEarlierStories(restoreTick(first,3),null)).toBe(false);
  expect(hasEarlierStories(restoreTick(first,4),null)).toBe(true);
  const second=append(fork({...first,active:'main'}),5,'乙线');
  const old=roundTrip(resumeArchive(second,first.if!.uid!));
  for(const [save,title] of [[first,'甲线'],[second,'乙线'],[old,'甲线']] as const){
   const rows=earlierStories(save);
   expect(rows.map(r=>r.label)).toEqual(['IF · 第 2 段','IF · 第 1 段']);
   expect(rows.map(r=>r.title)).toEqual([title+'7',title+'6']);
   expect(rows.filter(row=>matchesStory(row,'１')).map(r=>r.number)).toEqual([6]);
   expect(rows.filter(row=>matchesStory(row,'6'))).toEqual([]);
   expect(replayEpisode(save,5,data)).toBeNull();
   expect(replayEpisode(save,6,data)?.scene.title).toBe(title+'6');
  }
  Object.defineProperty(second,'archives',{get(){throw Error('访问了归档线')}});
  Object.defineProperty(second,'main',{get(){throw Error('访问了主线')}});
  expect(earlierStories(second).map(r=>r.title)).toEqual(['乙线7','乙线6']);
 });
 it('旧档分岔可考时保留原编号，分岔信息缺失或矛盾时不擅自重排',()=>{
  const j=append(fork(sample(5)),6,'甲线');
  j.if!.forkSequence=3;
  expect(earlierStories(j)).toEqual([]);
  delete j.if!.forkSequence;
  expect(earlierStories(j).at(-1)?.number).toBe(6);
  j.if!.snapshots.splice(0,2);
  j.if!.cursor-=2;
  expect(earlierStories(j)).toEqual([]);
  expect(hasEarlierStories(j,null)).toBe(false);
  j.if!.forkSequence=5;
  expect(earlierStories(j).map(r=>r.label)).toEqual(['IF · 第 3 段','IF · 第 2 段']);
 });
 it.each(['cheng120','guiyou108'] as const)('%s 按本版回次、阅读上限与来源过滤',id=>{
  const j=sample(6,id);
  expect(earlierStories(j,80)).toEqual([]);
  expect(earlierStories(j,82).map(r=>r.label)).toEqual(['第 82 回','第 81 回']);
  expect(earlierStories(j).filter(r=>matchesStory(r,'第８３回')).map(r=>r.number)).toEqual([3]);
  ep(j,1).sourceChapter!.sourceEdition=id==='cheng120'?'user-pdf-guiyou108':'wikisource-collated';
  ep(j,2).sourceChapter!.chapter=83;
  expect(earlierStories(j).map(r=>r.number)).toEqual([3]);
  currentWorld(j).storyChapter=81;
  expect(earlierStories(j)).toEqual([]);
  expect(replayEpisode(j,3,data)).toBeNull();
 });
 it('从续本分岔后只列新创作，按分岔回次保护阅读进度',()=>{
  const j=append(fork(sample(4,'cheng120')),5,'分支');
  expect(hasEarlierStories(j,83)).toBe(false);
  expect(earlierStories(j,83)).toEqual([]);
  expect(earlierStories(j,84).map(r=>r.label)).toEqual(['IF · 第 2 段','IF · 第 1 段']);
  at(j,1).storyChapter=80;
  expect(earlierStories(j,83)).toEqual([]);
  expect(replayEpisode(j,5,data)).toBeNull();
  j.if!.forkChapter=80;
  expect(earlierStories(j)).toEqual([]);
 });
});

describe('读者降低进度后重新打开世界',()=>{
 it.each(['cheng120','guiyou108'] as const)('隐藏 %s 未读近况，保留读过的最近一段及其原快照',id=>{
  const j=roundTrip(sample(3,id)),unchanged=JSON.stringify(j);
  expect(hiddenWorld(j,null,82)).toBe(true);
  expect(hiddenWorld(j,null,83)).toBe(false);
  expect(hiddenWorld(j,null,null)).toBe(false);
  expect(earlierStories(j,82,true).map(r=>r.label)).toEqual(['第 82 回','第 81 回']);
  expect(earlierStories(j,80,true)).toEqual([]);
  expect(canContinue(j,83)).toBe(false);
  expect(canContinue(j,84)).toBe(true);
  const old=restoreTick(j,1);
  expect(hiddenWorld(old,null,81)).toBe(false);
  expect(hiddenWorld(old,currentWorld(j),81)).toBe(true);
  expect(JSON.stringify(j)).toBe(unchanged);
 });
 it('只用分岔点与前情回次，不能按续演段号解锁后四十回',()=>{
  const j=append(fork(sample(3,'cheng120')),4,'分支');
  expect(requiredChapter(currentWorld(j))).toBe(83);
  expect(canContinue(j,82)).toBe(false);
  expect(canContinue(j,83)).toBe(true);
  expect(earlierStories(j,82,true)).toEqual([]);
  const free=sample();
  expect(hiddenWorld(free,null,79)).toBe(true);
  expect(canContinue(free,80)).toBe(true);
  const early=createJournal(data);
  currentWorld(early).storyChapter=27;
  expect(hiddenWorld(early,null,27)).toBe(false);
  expect(canContinue(early,27)).toBe(false);
 });
 it('超过已读回次时不发起下一回或自动续演，也不改存档',async()=>{
  const request=vi.fn(),j=sample(1,'cheng120'),before=JSON.stringify(j);
  vi.stubGlobal('fetch',request);
  useSimulation.setState({journal:j,editionId:'cheng120',phase:'ready',automatic:true,accessToken:'offline-test'});
  useGarden.setState({data,spoilerLimit:81});
  await useSimulation.getState().next();
  expect(request).not.toHaveBeenCalled();
  expect(useSimulation.getState().automatic).toBe(false);
  expect(useSimulation.getState().error).toContain('阅读进度');
  expect(JSON.stringify(j)).toBe(before);
 });
});

describe('往期故事 · 读者点击时再次核对',()=>{
 it('回放只传本段，不改游标、持久化、请求网络或分享来源资料',()=>{
  const j=roundTrip(sample()),before=JSON.stringify(j);
  const fetch=vi.fn(),setItem=vi.fn();
  vi.stubGlobal('fetch',fetch);
  vi.stubGlobal('localStorage',{setItem});
  useSimulation.setState({journal:j,editionId:'original80',phase:'ready'});
  useGarden.setState({data});
  openSavedStory(j,earlierStories(j)[1].number);
  const request=useReplay.getState().request;
  expect(request?.episode?.scene.title).toBe('主线题名2');
  expect(JSON.stringify(request)).not.toMatch(/不入目录|核对依据|主线题名[13]/);
  expect(useSimulation.getState().journal).toBe(j);
  expect(JSON.stringify(j)).toBe(before);
  expect(setItem).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
 });
 it('拒绝删档、同键覆盖、恢复游标、换线、预览或自动续演时的过期点击',()=>{
  const j=sample();
  useGarden.setState({data});
  const ready={journal:j,editionId:'original80',phase:'ready',preview:null,automatic:false} as const;
  for(const patch of [{journal:null},{journal:sample()},{journal:fork(j)},{journal:restoreTick(j,4)},
   {editionId:'cheng120' as const},{phase:'reviewing' as const},{preview:currentWorld(j)},{automatic:true}]){
   useSimulation.setState({...ready,...patch});
   openSavedStory(j,1);
   expect(useReplay.getState().request).toBeNull();
  }
  useSimulation.setState(ready);
  useGarden.setState({spoilerLimit:79});
  openSavedStory(j,1);
  expect(useReplay.getState().request).toBeNull();
  useGarden.setState({spoilerLimit:null});
  useReplay.setState({request:{personId:'daiyu'}});
  openSavedStory(j,1);
  expect(useReplay.getState().request).toEqual({personId:'daiyu'});
 });
});
