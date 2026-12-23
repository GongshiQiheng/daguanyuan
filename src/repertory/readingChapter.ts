import type {RepertoryBeat,RepertoryScene} from './data';

// Count a cited paragraph only once even when the same text has several
// marked phrases. A citation may supply context without carrying a shot.
export function chapterSelection(scenes:readonly RepertoryScene[],chapter:number){
  const acts=scenes.filter(s=>s.chapter===chapter);
  const beats=acts.flatMap(s=>s.beats);
  return {scenes:acts.length,shots:beats.length,
    cited:new Set(acts.flatMap(s=>s.paragraphIds)).size,
    marked:new Set(beats.flatMap(b=>b.highlight?[b.highlight.paragraphId]:[])).size};
}

// Use the filtered catalogue so turning the page never crosses a reading
// limit. A chapter can contain several scenes, but opens at its beginning.
export function chapterStarts(scenes:readonly RepertoryScene[]){
  return scenes.filter((s,i)=>!i||s.chapter!==scenes[i-1].chapter);
}

// Keep the cast index and the source intact. In the performance the
// audience first hears someone outside the frame. A rewind puts viewers
// back in that moment, even after they have learned who it was.
export function unseenVoice(sceneId:string,beatId:string){
  if(sceneId==='original80.076.miaoyu-arrives'&&beatId==='voice')
    return {id:'miaoyu',label:'栏外赞诗的人'};
  if(sceneId==='original80.027.burial')return {id:'daiyu',label:'坡后的人'};
}
export function previewLine(beat:RepertoryBeat,unseen?:ReturnType<typeof unseenVoice>){
  if(unseen?.id==='miaoyu'){
    if(beat.id==='appear')return '两人回头细看，才认出从石后走来的人。';
    if(beat.id==='invite')return '来人止住联句，邀两人一道喝茶。';
  }
  return beat.text;
}

// Close-ups in the normal cut follow the action. A reader who opens one
// of these scenes through an onlooker needs the wider view of the group.
const onlookers:Record<string,string[]>={
  'original80.030.revisit/trace':['baoyu'],
  'original80.048.rhyme/window':['tanchun'],
  'original80.050.snow-hill/moment':['wangxifeng','jiamu'],
  'original80.064.revisit/moment':['daiyu','baochai'],
  'original80.066.swords/moment':['jialian'],
  'cheng120.095.revisit/moment':['yuanyang'],
  'cheng120.115.revisit/moment':['jiahuan'],
};
export function entranceLens(scene:RepertoryScene,index:number,id?:string){
  const beat=scene.beats[index];
  return beat&&id&&onlookers[scene.id+'/'+beat.id]?.includes(id)&&beat.actors.some(a=>a.id===id)?'wide':'director';
}
