import {existsSync,readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {PerspectiveCamera,Vector3} from 'three';
import type {Repertory} from '../src/repertory/data';
import {stagePlan,actorMark,viewAt,type Performance,type XYZ} from '../src/repertory/director';
import {business} from '../src/repertory/stageActions';
import {writingAtDesk} from '../src/repertory/blocking';
import {brushAt,drumAt,forkAt,plumAt,plumCut,roasting,snowInk,strikes,winterContacts,winterScene} from '../src/repertory/winterActions';

const data:Repertory=JSON.parse(readFileSync('data/canon/repertory.json','utf8'));
const cast=new Set(data.characters.filter(a=>a.modelId).map(a=>a.id));
function shot(code:string,beatId='moment',compact=false){
  const scene=data.scenes.find(s=>s.id==='original80.'+code)!;
  const beat=scene.beats.find(b=>b.id===beatId)!;
  return stagePlan(scene,beat,cast,compact)!;
}
const grill=shot('049.revisit'),plum=shot('050.plum'),drum=shot('050.brazier'),hill=shot('050.snow-hill');
const roster=shot('050.snow-poem','roster'),line=shot('050.snow-poem','line'),poem=shot('050.snow-poem','continue');
const score=[grill,plum,drum,hill,roster,line,poem];
function project(p:Performance,t:number,aspect:number,point:XYZ){
  const frame=viewAt(p,t,aspect,'director');
  const camera=new PerspectiveCamera(frame.fov,aspect,.04,125);
  camera.position.fromArray(frame.eye);
  camera.lookAt(...frame.aim);
  camera.updateMatrixWorld();
  const v=new Vector3(...point).project(camera);
  return Math.max(Math.abs(v.x),Math.abs(v.y));
}
describe('snow, iron grill, red plum and linked verse',()=>{
  it('checks the roll and both lines against their cited paragraphs in chapter 50',()=>{
    const corpus=JSON.parse(readFileSync('data/canon/corpus/manifest.json','utf8'));
    const source=(p:Performance,n:number)=>{
      const {id,text}=corpus.chapters[49].paragraphs[n-1];
      expect(p.beat.paragraphIds).toContain(id);
      const glyphs:Record<string,string>={農:'农',鳳:'凤',風:'风',緊:'紧',開:'开',門:'门',飄:'飘'};
      return Array.from(text as string,c=>glyphs[c]??c).join('');
    };
    expect(source(roster,1)).toContain(snowInk.first+'之上補了一個“'+snowInk.head+'”字');
    expect(source(poem,2)).toBe(snowInk.opening+'，');
    expect(source(poem,4).startsWith(snowInk.answer+'。')).toBe(true);
  });
  it('limits props to their reviewed scenes and the visible cast',()=>{
    expect(score.map(winterScene)).toEqual(['roast','plum','drum','hill','poem','poem','poem']);
    expect(winterScene({...plum,scene:{...plum.scene,id:'saved.050.plum'}})).toBeUndefined();
    expect(winterScene(shot('050.quick-verse'))).toBeUndefined();
    expect(winterContacts({...drum,visible:[]},'xiangyun',.71)).toEqual([]);
    expect(score.some(writingAtDesk)).toBe(false);
  });
  it('slips the bangle first, then turns the meat over the grill',()=>{
    expect(roasting(.3).bangle[0]).toBeGreaterThan(roasting(0).bangle[0]);
    expect(forkAt(.32,-1).turn).toBe(0);
    expect(forkAt(.716,-1).turn).toBe(1);
    expect(forkAt(.716,1).turn).toBe(0);
    expect(forkAt(1,1).turn).toBe(1);
  });
  it('gives the shoulder branch to Baoyu, never the vase to Baoqin',()=>{
    expect(winterContacts(plum,'baoyu',.259)[0].point).toEqual(plumAt(.259).grip);
    expect(winterContacts(plum,'tanchun',plumCut)[0].weight).toBe(1);
    expect(winterContacts(plum,'tanchun',.89)).toEqual([]);
    expect(winterContacts(plum,'baoyu',.89).map(c=>c.side)).toEqual(['left']);
    for(const actor of hill.visible)for(const t of [0,.4,.65,.93])expect(winterContacts(hill,actor.id,t)).toEqual([]);
    const boy=hill.visible.find(a=>a.id==='baoyu')!;
    expect(actorMark(hill,boy,0).z).toBeLessThan(actorMark(hill,hill.visible[0],0).z-.6);
    expect(actorMark(hill,boy,1).x).toBeLessThan(-.52);
  });
  it('uses one wine cup, sets it down, beats time, then holds the brush clear of the paper',()=>{
    expect(drumAt(.18).cup[1]).toBeGreaterThan(1.27);
    for(const t of strikes){
      expect(drumAt(t).tip[1]).toBeCloseTo(1.144);
      expect(drumAt(t-.051).tip[1]).toBeGreaterThan(1.181);
      const hands=winterContacts(drum,'xiangyun',t);
      expect(hands.map(c=>c.side)).toEqual(['left','right']);
      expect(hands[0].point[0]).toBeGreaterThan(drumAt(t).cup[0]+.07);
      expect(hands[1].point).toEqual(drumAt(t).grip);
    }
    expect(winterContacts(drum,'daiyu',.221)).toEqual([]);
    expect(brushAt(drum,.911).tip[1]).toBeGreaterThan(1.03);
    expect(brushAt(roster,1).progress).toBe(1);
    expect(winterContacts(roster,'baochai',.7)[0].point).toEqual(brushAt(roster,.7).grip);
    expect(line.visible.every(a=>!winterContacts(line,a.id,.5).length)).toBe(true);
    expect(brushAt(poem,1).progress).toBe(10);
    expect(winterContacts(poem,'liwan',.5)[0].point).toEqual(brushAt(poem,.5).grip);
  });
  it('keeps targets within the reach of both installed rig sizes',()=>{
    type Joint={name:string;translation:XYZ;extras?:{handAnchorY:number}};
    const up=new Vector3(0,1,0);
    const failures:Record<string,number>={};
    for(const p of score)for(const actor of p.visible)for(const tier of ['-low','']){
      const file='public/models/characters-stream/'+actor.id+tier+'.glb';
      if(!tier&&!existsSync(file))continue;
      const bytes=readFileSync(file);
      const nodes:Joint[]=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12))).nodes;
      for(let i=0;i<=100;i++){
        const t=i/100,mark=actorMark(p,actor,t);
        const contacts=winterContacts(p,actor.id,t);
        if(!contacts.length)continue;
        expect(business(p,actor.id,t)).toEqual(expect.arrayContaining(contacts));
        for(const {side,point,weight} of contacts){
          if(weight<.89)continue;
          const arm=nodes.find(n=>n.name===actor.id+'_'+side+'Arm')!;
          const fore=nodes.find(n=>n.name===actor.id+'_'+side+'Forearm')!;
          const reach=new Vector3(...fore.translation).length()+Math.abs(fore.extras!.handAnchorY);
          const shoulder=new Vector3(...arm.translation).applyAxisAngle(up,mark.yaw).add(new Vector3(mark.x,0,mark.z));
          const miss=shoulder.distanceTo(new Vector3(...point))-reach;
          const tag=[p.id,actor.id+tier,side].join(' ');
          if(miss>0)failures[tag]=Math.max(miss,failures[tag]??0);
        }
      }
    }
    expect(failures).toEqual({});
  });
  it.each([16/9,9/16])('frames each prop at aspect %s',aspect=>{
    const view=(plan:Performance,t:number,point:XYZ)=>{
      const p=shot(plan.scene.id.slice('original80.'.length),plan.beat.id,aspect<1);
      expect(project(p,t,aspect,point),p.id+' '+t+' '+point.join(',')).toBeLessThan(.94);
    };
    view(grill,.18,roasting(.18).bangle);
    for(const side of [-1,1])view(grill,.68,forkAt(.68,side).tip);
    for(const t of [.28,.37])view(plum,t,plumAt(t).grip);
    for(const t of [.547,.673,.795])view(plum,t,plumAt(t).cup);
    view(drum,.188,drumAt(.188).cup);
    for(const t of strikes)view(drum,t,drumAt(t).tip);
    view(drum,.876,brushAt(drum,.876).tip);
    for(const p of [roster,poem])for(const t of [.59,.722,.844])view(p,t,brushAt(p,t).tip);
    for(const p of [roster,poem]){
      const t=.91;
      expect(viewAt(p,t,aspect,'director').eye[1]).toBeLessThan(1.42);
      expect(brushAt(p,t).tip[0]).toBeGreaterThan(.23);
      for(const x of [.072,.173])for(const z of [.299,.504])view(p,t,[x,.948,z]);
    }
    view(hill,.211,[.726,1.845,.012]);
    view(hill,.941,[-.633,1.734,.53]);
  });
});
