// Run from the repository root with Node and the locked project dependencies.
// No live model calls, player state, file writes or deployment credentials.
import {readFileSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const json=path=>JSON.parse(readFileSync(path,'utf8'));
const canon=name=>json('data/canon/'+name+'.json');
const {scenes,characters}=canon('repertory');
const {shots}=canon('garden-shots');
const places=json('public/scene-manifest.json').places;
const beats=scenes.flatMap(s=>s.beats);
const options=canon('repertory-variations').variations.flatMap(s=>s.options);
const duration=list=>list.reduce((n,b)=>n+b.durationMs,0);
const count=list=>new Set(list).size;
const summarize=list=>({
  scenes:list.length,chapters:count(list.map(s=>s.chapter)),
  shots:list.flatMap(s=>s.beats).length,nominalMs:duration(list.flatMap(s=>s.beats))
});
const match=shots.map(shot=>scenes.find(s=>s.id===shot.sceneId).beats.find(b=>b.id===shot.beatId));
const observations=beats.flatMap(b=>b.observations);
const appearances=characters.filter(c=>c.modelId).map(c=>scenes.filter(s=>s.beats.some(b=>b.actors.some(a=>a.id===c.id))).length);
const inventory={
  originalSelection:summarize(scenes),
  singleShot:scenes.filter(s=>s.beats.length===1).length,
  above30s:scenes.filter(s=>duration(s.beats)>30000).length,
  medianSceneMs:scenes.map(s=>duration(s.beats)).sort((a,b)=>a-b)[Math.floor(scenes.length/2)],
  highlightedParagraphs:count(beats.flatMap(b=>b.highlight?[b.highlight.paragraphId]:[])),
  locationByCertainty:Object.fromEntries([...new Set(scenes.map(x=>x.certainty))].map(k=>[k,summarize(scenes.filter(x=>x.certainty===k))])),
  gardenSubset:{scenes:count(shots.map(b=>b.sceneId)),chapters:count(shots.map(b=>b.chapter)),shots:shots.length,nominalMs:duration(match)},
  places:places.map(p=>{
    const list=shots.filter(b=>b.placeId===p.id);
    return {name:p.name,scenes:count(list.map(b=>b.sceneId)),shots:list.length,
      roomCamera:!!p.interiorCamera,study:p.hotspots.some(h=>h.id===p.id+'-study')};
  }),
  interiorRoutes:Object.keys(json('config/simulation.stage.json').courts),
  characters:characters.length,withModel:appearances.length,appearingInOneScene:appearances.filter(n=>n===1).length,
  appearingInOneOrTwoScenes:appearances.filter(n=>n>0&&n<=2).length,
  modelFiles:readdirSync('public/models/characters-stream').filter(f=>f.endsWith('.glb')).length,
  poetryClubCasts:scenes.find(s=>s.id==='original80.037.poetry-club').beats.map(b=>b.actors.length),
  variations:{options:options.length,shots:options.flatMap(o=>o.beats).length,nominalMs:duration(options.flatMap(o=>o.beats))},
  observations:{scenes:scenes.filter(s=>s.beats.some(b=>b.observations.length)).length,entries:observations.length,
    types:Object.fromEntries([...new Set(observations.map(o=>o.kind))].map(k=>[k,observations.filter(o=>o.kind===k).length]))}
};

// Bundle the same TypeScript state transitions in memory. Shadow fetch and browser storage.
const modelInputs=[];
const offlineFetch=async(_url,options)=>{
  const {operation,payload:p}=JSON.parse(options.body);
  modelInputs.push({operation,through:p.source.through,branch:p.branchCondition,
    branchContext:p.branchContext,memories:p.stageActors.map(a=>[a.id,a.memories.length])});
  throw Error('Network disabled in assessment');
};
const code=`
import {createJournal,currentWorld,readJournal,queueDirective} from './src/simulation/world';
import {runTick} from './src/simulation/engine';
import {prepareContinuation} from './src/simulation/continuation';
import {useGarden} from './src/state/store';
import {useSimulation} from './src/simulation/store';
export async function measure(data) {
  useGarden.setState({data});
  const sim=useSimulation.getState;
  sim().initialize(data);
  useSimulation.setState({accessToken:'test-only',open:true,sceneReady:false});
  sim().enterStory('flowers-27',false);
  const start=currentWorld(sim().journal);
  const fork={chapter:start.storyChapter,memories:Object.values(start.agents).map(a=>[a.id,a.memories.length])};
  await sim().next();
  const saves=[];
  const provider={name:'in-memory',story:async()=>{throw Error('Unexpected model request')}};
  for(const withContinuation of [false,true]){
    let j=createJournal(data);
    if(withContinuation)j=prepareContinuation(j,data,'想看看四人将来如何',80);
    for(let round=1;round<=64;round++){
      for(const agent of ['baoyu','daiyu','baochai','wangxifeng'])j=queueDirective(j,data,{agent,kind:'rest'});
      j=await runTick(j,data,provider,async()=>{},new AbortController().signal,()=>{});
      if(round<63)continue;
      const record={withContinuation,round,snapshots:j.main.snapshots.length};
      try{readJournal(JSON.stringify(j),data);saves.push({...record,readable:true})}
      catch(e){saves.push({...record,readable:false,issues:e.issues?.map(z=>({path:z.path,code:z.code,maximum:z.maximum}))??e.message})}
    }
  }
  return {fork,saves};
}`;
const build=buildSync({stdin:{contents:code,loader:'ts',resolveDir:process.cwd()},bundle:true,write:false,
  format:'cjs',platform:'node',packages:'external',
  define:{'import.meta.env.BASE_URL':JSON.stringify('/'),'import.meta.env.MODE':JSON.stringify('test')}});
const localModule={exports:{}};
const storage={getItem:()=>null,setItem:()=>{}};
new Function('module','require','localStorage','fetch',build.outputFiles[0].text)(localModule,createRequire(import.meta.url),storage,offlineFetch);
const data=Object.fromEntries(['places','characters','events','sources','routes','relations','editionCatalog'].map(k=>[k,canon(k)]));
const result=await localModule.exports.measure({...data,manifest:json('public/scene-manifest.json')});
console.log(JSON.stringify({inventory,...result,modelInputs},null,2));
