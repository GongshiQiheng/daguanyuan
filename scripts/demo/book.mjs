import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

export const digest=buf=>createHash('sha256').update(buf).digest('hex');
const read=f=>JSON.parse(readFileSync('data/canon/'+f+'.json','utf8'));
const ids=['026.closed-door','027.farewell','027.butterflies','027.burial','028.revisit'].map(k=>'original80.'+k);
export function demoBook(){
  const {reviewStatus:status,scenes}=read('repertory');
  const {reviewStatus:checked,variations}=read('repertory-variations');
  const manifest=read('corpus/manifest');
  const script=read('demo-journey');
  if(script.reviewStatus!=='staging_checked'||script.version!==1)throw Error('Unreviewed demo script');
  if(status!=='source_checked'||checked!=='staging_checked'||manifest.reviewStatus!=='source_checked')throw Error('Unreviewed source');
  const chapters=manifest.chapters.filter(c=>[26,27,28].includes(c.chapter)).map(c=>{
    const hash=digest(readFileSync('data/canon/corpus/'+c.path));
    if(c.sha256!==hash)throw Error('Chapter drift '+c.chapter);
    return {number:c.chapter,title:c.title,hash,url:c.url,revision:c.revisionId,paragraphs:c.paragraphs.map(p=>p.text)};
  });
  for(const [chapter,paragraph,quotation] of [
    ...script.beats.map(beat=>beat.source),...script.proofs.flatMap(q=>q.fragments),...Object.values(script.rambles).map(r=>r.source)
  ]){
    const line=chapters.find(x=>x.number===chapter)?.paragraphs[paragraph-1];
    if(!line||quotation&&!line.includes(quotation))throw Error('Inaccurate citation '+chapter+' / '+paragraph);
  }
  const selections=ids.map(id=>{
    const s=scenes.find(s=>s.id===id);
    const chapter=chapters.find(c=>c.number===s.chapter);
    if(s.chapterSha256!==chapter.hash)throw Error('Stale score '+id);
    const extra=variations.find(v=>v.sceneId===id);
    if(extra&&extra.chapterSha256!==chapter.hash)throw Error('Stale variation '+id);
    return {...s,beats:[...s.beats,...(extra?.options.flatMap(o=>o.beats)??[])]};
  });
  return {scenes:selections,chapters};
}
