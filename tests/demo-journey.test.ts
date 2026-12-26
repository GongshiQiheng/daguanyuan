import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {canGo,first,move,originalPath,restore,rewind,steps,story,type Run} from '../src/demo/journey';
import {savedStory} from '../src/demo/reading';
import {emptyProfile,persist,readProfile,remember,resume,snapshot,storageKeys,type Disk} from '../src/demo/profile';
const doors=['shut','ask','open'],windows=['name','hail','back'],hills=['wait','speak','flowers'];
function walk(answer:string,window:string,hillside:string,end:string){
  const path:Record<string,string>={answer,window,hillside,return:end};
  let r=first();
  while(r.current){
    const node=r.current;
    const which=node.choice?path[node.id]:node.deduce&&!r.reply?node.deduce.find(a=>a.right)!.key:
      node.inspect?.[r.opened.length]?.key??'next';
    const next=move(r,which);
    if(next===r)throw Error('Stalled at '+node.id+' / '+which);
    r=next;
  }
  return r;
}
const routes=doors.flatMap(d=>windows.flatMap(w=>hills.flatMap(h=>['finish','visit'].map(e=>walk(d,w,h,e)))));
describe('chapter demo · knowledge, branch and evidence boundaries',()=>{
  it('identifies each of 54 completed paths without spoiling choices in earlier slots',()=>{
    const entries=routes.map(savedStory);
    expect(new Set(entries.map(({title})=>title)).size).toBe(9);
    expect(new Set(entries.map(item=>JSON.stringify(item))).size).toBe(54);
    for(const run of routes){
      for(const [i,{at}] of run.visits.filter(s=>s.node.choice).entries()){
        const prior=savedStory(rewind(run,at));
        expect(prior.route).toEqual(savedStory(run).route.slice(0,i));
        expect(prior.kind).not.toBe('次日再访');
      }
    }
  });
  it('resolves every route and can reach every scene',()=>{
    expect(routes.length).toBe(54);
    expect(new Set(routes.map(r=>JSON.stringify(r.log))).size).toBe(54);
    expect(new Set(routes.flatMap(r=>r.visits.map(v=>v.node.id))).size).toBe(steps.length);
    expect(steps.every(n=>!!story.actors[n.role])).toBe(true);
    expect(routes.filter(r=>r.forkAt===null)).toHaveLength(1);
    for(const r of routes){
      expect(r.current).toBeNull();
      expect(Object.keys(r.answers)).toEqual(['answer','window','hillside','return']);
      expect(r.visits.some(v=>v.node.section==='visit')).toBe(r.answers.return==='visit');
    }
  });
  it('never imports a reader’s knowledge into mistaken witnesses',()=>{
    for(const r of routes){
      const notes=(id:string)=>r.notes.filter(n=>n.owner===id);
      const told=notes('baoyu').find(m=>m.node==='delivered');
      expect(!!told).toBe(r.answers.answer==='open');
      expect(notes('xiaohong').some(m=>m.kind==='误信')).toBe(r.answers.window==='name');
      expect(notes('xiaohong').some(m=>m.kind==='未辨')).toBe(r.answers.window!=='name');
      expect(notes('daiyu').some(m=>m.section==='pool'||m.section==='path')).toBe(false);
      expect(notes('qingwen').some(m=>m.kind==='眼见'&&m.text.includes('林姑娘'))).toBe(r.answers.answer==='open');
      expect(r.visits.some(v=>v.node.id==='fall')).toBe(r.answers.hillside==='wait');
      expect(r.visits.some(v=>v.node.id==='still')).toBe(r.answers.hillside==='speak');
      expect(r.visits.some(v=>v.node.id==='rest')).toBe(r.answers.hillside==='flowers');
      const original=originalPath(r);
      expect(original.forkAt).toBeNull();
      expect(restore(r.log)).toEqual(r);
      for(const {node,at} of r.visits.filter(v=>v.node.choice)){
        const replay=rewind(r,at);
        expect(replay.current?.id).toBe(node.id);
        expect(replay.answers[node.id]).toBeUndefined();
        expect(replay.notes.every(n=>n.step<at)).toBe(true);
      }
    }
  });
  it('anchors each excerpt to the cited, reviewed paragraph',()=>{
    const {chapters}=JSON.parse(readFileSync('data/canon/corpus/manifest.json','utf8'));
    for(const n of steps){
      const [c,p,t]=n.source;
      const para=chapters[c-1].paragraphs[p-1];
      expect(para.id).toBe('collated-0'+c+'-p'+String(p).padStart(4,'0'));
      if(t)expect(para.text).toContain(t);
      expect(n.line.length).toBeGreaterThan(1);
      const items=n.inspect??n.deduce??n.choice??[];
      expect(new Set(items.map(p=>p.key)).size).toBe(items.length);
      if(n.deduce)expect(n.deduce.filter(a=>a.right)).toHaveLength(1);
      if(n.choice)expect(n.choice.filter(a=>a.canon)).toHaveLength(1);
    }
  });
  it('refuses skipped scenes, duplicates, wrong order, spoilers and fabricated answers',()=>{
    const r=move(first(),'next');
    expect(move(r,'next')).toBe(r);
    const m=move(r,'latch');
    expect(move(m,'latch')).toBe(m);
    expect(canGo(m)).toBe(false);
    expect(restore([['door','next'],['hush','next']])).toBeNull();
    expect(restore([['door','next'],['hush','__proto__']])).toBeNull();
    expect(restore([['window','back']])).toBeNull();
    const route=routes[0],test=rewind(route,route.visits.find(v=>v.node.id==='identity')!.at);
    const wrong=move(test,'maid');
    expect(move(wrong,'next')).toBe(wrong);
    expect(move(wrong,'maid')).toBe(wrong);
    expect(canGo(move(wrong,'word'))).toBe(true);
  });
});
describe('desktop local save integrity',()=>{
  function storage(){
    const files=new Map<string,string>();let block=false;
    const disk:Disk={getItem:k=>files.get(k)??null,setItem:(k,v)=>{if(block)throw Error('disk full');files.set(k,v);}};
    return {files,disk,full(){block=true;}};
  }
  it('survives partial read, quota failure, damaged newest copy and revisiting recent saves',()=>{
    const {files,disk,full}=storage();
    let p=emptyProfile();
    for(const r of routes)p=persist(disk,remember({...p,active:snapshot(r)},snapshot(r)))!;
    expect(p.archive).toHaveLength(12);
    expect(files.size).toBe(2);
    expect(readProfile(disk).profile).toEqual(p);
    expect(resume(p.active)).toEqual(routes.at(-1));
    files.set(storageKeys[1],'{');
    const result=readProfile(disk);
    expect(result.damaged).toBe(true);
    expect(resume(result.profile.active)).toEqual(routes.at(-2));
    full();expect(persist(disk,p)).toBeNull();
    expect(readProfile(disk).profile).toEqual(result.profile);
    expect(readProfile({getItem:()=>{throw Error('private')},setItem:()=>{}}).blocked).toBe(true);
  });
  it('restores every midway save, with checked clues and first fork intact',()=>{
    const {disk}=storage();
    let p=emptyProfile();
    for(const r of [routes[0],routes[19],routes.at(-1)!]){
      for(const {at} of r.visits){
        const partial=restore(r.log.slice(0,at)) as Run;
        p=persist(disk,{...p,active:snapshot(partial)})!;
        const save=readProfile(disk);
        expect(save.damaged).toBe(false);
        expect(resume(save.profile.active)).toEqual(partial);
      }
    }
  });
});
