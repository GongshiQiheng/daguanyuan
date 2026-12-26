import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {drive,gestures,progress,resetControl,type Gesture} from '../src/demo/gesture';
import {first,move,steps,restore,story,solve,unlocked} from '../src/demo/journey';
import {emptyProfile,persist,readProfile,secureRecovery,snapshot,storageKeys, type Disk} from '../src/demo/profile';
import {bare,pan,subjects,zoom,validAlbum,rememberView,type Composition} from '../src/demo/walk/album';
import {scatter} from '../src/demo/scatter';

describe('story camera, live objects and reader album',()=>{
  it('deferred gestures hold the action, accept a human drag and finish in reduced motion',()=>{
    for(const key of Object.keys(gestures) as Gesture[]){
      expect(steps.filter(b=>b.act===key)).toHaveLength(1);
      const control=resetControl(),g=gestures[key];
      let t=0;
      const tick=()=>{t=drive(key,control,t,.05,false);};
      for(let i=0;i<70;i++)tick();
      expect(t).toEqual(g.start);
      control.target=.39;
      for(let i=0;i<70;i++)tick();
      expect(progress(key,t)).toBeCloseTo(.39,4);
      expect(drive(key,control,t,18,false)).toBe(t);
      expect(drive(key,control,t,0,true)).toBe(g.start);
      control.auto=true;
      expect(drive(key,control,t,.03,true)).toBe(1);
      for(let i=0;i<70;i++)tick();
      expect(t).toBe(1);
      expect(progress(key,t)).toBe(1);
    }
  });
  it('the entire handful falls and stays where it fell on rewind',()=>{
    for(let i=0;i<106;i++){
      const start=scatter(0,i),last=scatter(1,i);
      expect(start[1]).toBeGreaterThan(.68);
      expect(last[1]).toBeGreaterThan(0);
      expect(last[1]).toBeLessThan(.025);
      expect(scatter(.785,i)).toEqual(scatter(.785,i));
      expect(last).toEqual(scatter(.9,i));
    }
  });
  it('unlocks only visited passages and keeps the reader solution out of the cast ledger',()=>{
    let run=first();
    for(const q of story.proofs){
      expect(unlocked(run)).not.toContain(q);
      while(run.current&&run.current.id!==q.available){
        const n=run.current;
        const cmd=n.choice?.find(a=>a.canon)?.key??n.inspect?.[run.opened.length]?.key??
          (n.deduce&&!run.reply?n.deduce.find(a=>a.right)!.key:'next');
        const next=move(run,cmd);if(next===run)throw Error(n.id);run=next;
      }
      expect(unlocked(run)).toContain(q);
      const before=JSON.stringify(run);
      const pairs=q.fragments.flatMap((_,i)=>q.fragments.map((_,j)=>[i,j])).filter(a=>solve(q,a));
      expect(pairs).toHaveLength(2);
      expect(solve(q,[...q.pair].reverse())).toBe(true);
      expect(JSON.stringify(run)).toBe(before);
    }
    const {chapters}=JSON.parse(readFileSync('data/canon/corpus/manifest.json','utf8'));
    for(const [c,p,s] of [...story.proofs.flatMap(v=>v.fragments),...Object.values(story.rambles).map(v=>v.source)]){
      expect(chapters[c-1].paragraphs[p-1].text).toContain(s);
    }
  });
  it('preserves the title, photograph composition and three reading seals in a complete local save',()=>{
    expect(subjects.length).toBe(9);
    let album:Composition[]=[];
    for(const [key,,u] of subjects)album=rememberView(album,{...bare(),key,u});
    expect(album).toHaveLength(9);
    const x=album[0];const replacement={...x};
    pan(replacement,4,-5);zoom(replacement,90);
    expect(replacement).toMatchObject({yaw:.96,pitch:-.438,fov:64});
    album=rememberView(album,replacement);
    expect(album).toHaveLength(9);expect(album[8]).toEqual(replacement);
    expect(validAlbum([...album,x])).toBe(false);
    for(const bad of [null,{...x,key:'sys'},{...x,u:-23},{...x,yaw:Infinity},{...x,fov:0}])expect(validAlbum([bad])).toBe(false);
    const saved=new Map<string,string>();
    const disk:Disk={getItem:k=>saved.get(k)??null,setItem:(k,v)=>{saved.set(k,v);}};
    const profile={...emptyProfile(),completed:true,studied:story.proofs.map(q=>q.key),album};
    expect(persist(disk,profile)).toEqual({...profile,sequence:1});
    expect(readProfile(disk).profile.album).toEqual(album);
    expect(persist(disk,{...profile,studied:['other']})).toBeNull();
  });
  it('upgrades the pre-release question order and preserves a damaged pair before further play',()=>{
    const raw=new Map<string,string>();
    const disk:Disk={getItem:k=>raw.get(k)??null,setItem:(k,v)=>{raw.set(k,v);}};
    let run=first();
    while(run.current&&run.current.id!=='window'){
      const n=run.current;
      const cmd=n.choice?.find(a=>a.canon)?.key??n.inspect?.[run.opened.length]?.key??
        (n.deduce&&!run.reply?n.deduce.find(a=>a.right)!.key:'next');
      const next=move(run,cmd);if(next===run)throw Error(n.id);run=next;
    }
    const slot=snapshot(run),old=[...slot.log];
    old.push(...old.splice(old.findIndex(x=>x[0]==='warn'),1));
    expect(restore(old)).toBeNull();
    const [a,b]=storageKeys;
    raw.set(a,JSON.stringify({...emptyProfile(),sequence:1,active:{...slot,log:old}}));
    expect(readProfile(disk).profile.active).toEqual(slot);
    raw.set(a,'{older');raw.set(b,'{newer');
    expect(readProfile(disk).damaged).toBe(true);expect(secureRecovery(disk)).toBe(true);
    expect(raw.get(a+'.unreadable')).toBe('{older');
    expect(raw.get(b+'.unreadable')).toBe('{newer');
    raw.set(a,'{third');
    expect(secureRecovery(disk)).toBe(false);
    expect(raw.get(a+'.unreadable')).toBe('{older');
  });
});
