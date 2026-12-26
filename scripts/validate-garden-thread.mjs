import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export const threadInputs=['garden-thread','garden-thread-later','garden-life','thread-encore'].map(n=>'data/canon/'+n+'.json');
const read=path=>JSON.parse(readFileSync(path,'utf8'));

// Keep invented causality and temporary sets outside the literary scene
// count. Every quotation can still be traced to a checked chapter on disk.
export function validateGardenThread(book,inputs=threadInputs.map(read)){
  const [first,last,life,encore]=inputs;
  const scenes=new Map(book.scenes.map(s=>[s.id,s]));
  const chapters=new Map();
  for(const [i,d] of inputs.entries()){
    assert.equal(d.version,1,threadInputs[i]);
    assert.equal(d.kind,'fiction',threadInputs[i]);
    assert.equal(d.reviewStatus,'staging_checked',threadInputs[i]);
    assert.ok(d.note.length>25,threadInputs[i]);
  }
  function source(n){
    if(!chapters.has(n)){
      assert.ok(Number.isInteger(n)&&n>=1&&n<=80);
      const body=readFileSync('data/canon/corpus/chapters/'+String(n).padStart(3,'0')+'.txt');
      chapters.set(n,{hash:createHash('sha256').update(body).digest('hex'),lines:body.toString('utf8').split('\n\n')});
    }
    return chapters.get(n);
  }
  function passage(n,p,text=p.quote){
    const {paragraphId:id,start,end}=p;
    const match=id.match(/^collated-(\d{3})-p(\d{4})$/);
    assert.equal(Number(match?.[1]),n,id);
    const line=source(n).lines[Number(match[2])];
    assert.ok(line&&Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end>start&&end<=line.length,id);
    assert.equal(line.slice(start,end),text,id);
  }
  let count=0;
  for(const d of [first,last,life])for(const a of Object.values(d.anchors)){
    const s=scenes.get(a.sceneId??a.id);
    assert.ok(s&&s.editionId==='original80',a.sceneId??a.id);
    assert.equal(a.chapter,s.chapter,s.id);
    assert.equal(a.chapterSha256,s.chapterSha256,s.id);
    assert.equal(a.chapterSha256,source(a.chapter).hash,s.id);
    if(d===life){
      const b=s.beats.find(b=>b.id===a.beatId);
      const {paragraphId,start,end}=a;
      assert.deepEqual(b?.highlight,{paragraphId,start,end},s.id);
      passage(a.chapter,a);
    }else{
      assert.equal(a.placeId,s.placeId,s.id);
      assert.equal(d===last?a.certainty:a.placeId===null?'unmodeled':'explicit',s.certainty,s.id);
    }
    count++;
  }
  passage(27,first.burial.source);
  passage(28,first.hillside.source);
  passage(28,first.hillside.passage);
  for(const entry of Object.values(last.inquiry.traces))passage(74,entry.source);
  assert.equal(last.costume.actor,'xiren');
  assert.equal(last.costume.chapter,51);
  assert.equal(last.costume.chapterSha256,source(51).hash);
  passage(51,last.costume);
  passage(77,last.teaPassage);
  const {paragraphId,start,end,text}=last.inscription;
  passage(78,last.inscription,text);
  assert.deepEqual(scenes.get(last.anchors.flowers.id).beats.find(b=>b.id==='offerings')?.highlight,{paragraphId,start,end});
  assert.equal(life.inscription.length,6);
  for(const line of life.inscription)assert.ok(line.length===7&&source(34).lines.some(s=>s.includes(line)),line);
  const club=read('data/canon/editionCatalog.json').nodes.find(n=>n.id===encore.node);
  assert.ok(club&&club.chapter===encore.chapter&&club.place===encore.place);
  assert.equal(encore.chapter,first.anchors.poetry.chapter);
  assert.equal(encore.place,first.anchors.poetry.placeId);
  assert.equal(encore.source,threadInputs[0]);
  return {chapters:chapters.size,anchors:count};
}
