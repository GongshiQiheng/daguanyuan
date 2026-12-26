import {z} from 'zod';
import {strict as assert} from 'node:assert';

// Alternatives have their own editorial status. Only their point of departure
// can cite the book. They cannot supply an episode, a command or a source.
const text=z.string().trim().min(1).max(160);
const key=z.string().regex(/^[a-z][a-z0-9-]{1,36}$/);
const cue=z.enum(['walk','observe','turn','gesture','talk','listen','leave','wait']);
const actor=z.object({id:key,cue,slot:z.enum(['inner','outer','left','center','right'])}).strict();
const beat=z.object({id:z.string().regex(/^if-[a-z-]{2,26}$/),durationMs:z.number().int().min(3000).max(14000),
  text,direction:text,actors:z.array(actor).min(1).max(3),voices:z.array(z.never()).length(0),
  paragraphIds:z.array(z.never()).length(0),observations:z.array(z.never()).length(0)}).strict();
const option=z.object({id:key,title:text,result:text,beats:z.array(beat).min(2).max(5)}).strict();
const variation=z.object({
  sceneId:text,after:key,chapterSha256:z.string().regex(/^[0-9a-f]{64}$/),
  anchor:z.object({paragraphId:text,start:z.number().int().nonnegative(),end:z.number().int().positive()}).strict(),
  question:text,context:text,contrast:text.min(12).max(48),options:z.array(option).length(2),
}).strict();
const file=z.object({version:z.literal(1),kind:z.literal('fiction'),reviewStatus:z.literal('staging_checked'),variations:z.array(variation).min(1)}).strict();
const slots={
  'original80.026.closed-door':{qingwen:'inner',daiyu:'outer'},
  'original80.027.butterflies':{baochai:'outer',xiaohong:'inner',zhuier:'inner'},
  'original80.048.rhyme':{xiangling:'outer',tanchun:'inner'},
};
const duets={
  'original80.018.guide':{baoyu:'left',yuanchun:'right'},
  'original80.034.revisit':{qingwen:'left',daiyu:'right'},
  'original80.037.poetry-club':{baoyu:'left',baochai:'right',daiyu:'right'},
  'original80.040.granny-banquet':{yuanyang:'left',liulaolao:'right'},
  'original80.050.snow-poem':{wangxifeng:'left',liwan:'right'},
  'original80.063.flower-lots':{baochai:'left',baoyu:'right'},
  'original80.074.search-bamboo':{daiyu:'left',wangxifeng:'right'},
  'original80.076.tea':{daiyu:'left',miaoyu:'center',xiangyun:'right'},
};

export function validateVariations(data,book){
  const {variations}=file.parse(data);
  const models=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
  const sceneIds=new Set(),ids=new Set(),options=new Set();
  for(const v of variations){
    const scene=book.scenes.find(s=>s.id===v.sceneId);
    const duet=Object.hasOwn(duets,v.sceneId);
    assert(scene?.editionId==='original80'&&scene.chapterSha256===v.chapterSha256&&(duet||Object.hasOwn(slots,v.sceneId)),'invalid variation source');
    const positions=(duet?duets:slots)[scene.id];
    assert(!sceneIds.has(v.sceneId),'repeated variation');
    sceneIds.add(v.sceneId);
    const i=scene.beats.findIndex(b=>b.id===v.after);
    assert(i>=0&&i+1<scene.beats.length,'variation needs a fork and a return');
    assert.deepEqual(v.anchor,scene.beats[i].highlight,'anchor differs from original');
    const present=new Set(scene.beats.slice(0,i+1).flatMap(b=>[...b.actors,...Object.values(b.sides??{}).flatMap(p=>p.actors)]).map(a=>a.id));
    for(const o of v.options){
      assert(!options.has(o.id),'repeated option');options.add(o.id);
      const pair=o.beats[0].actors.map(a=>a.id).sort();
      if(duet)assert(o.beats.length===3,'each staged exchange needs three shots');
      for(const b of o.beats){
        assert(!ids.has(b.id)&&!scene.beats.some(x=>x.id===b.id),'repeated beat');ids.add(b.id);
        assert(new Set(b.actors.map(a=>a.id)).size===b.actors.length,'duplicate actor');
        for(const a of b.actors)assert(present.has(a.id)&&models.has(a.id)&&positions[a.id]===a.slot,'actor unavailable on this side of the fork');
        if(duet){
          assert.deepEqual(b.actors.map(a=>a.cue),['talk','listen'],'a duet has one speaker followed by one listener');
          assert.deepEqual(b.actors.map(a=>a.id).sort(),pair,'cast changes within a duet');
        }
      }
    }
  }
  return {forks:sceneIds.size,alternatives:options.size,beats:ids.size};
}
