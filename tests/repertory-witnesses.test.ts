import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {validateRepertory} from '../scripts/validate-repertory.mjs';
import type {Repertory} from '../src/repertory/data';
import {actorMark,stagePlan,viewAt} from '../src/repertory/director';
import {actorPhase,poseActor} from '../src/repertory/poseActor';
import {allowedRepertory} from '../src/repertory/reading';
import {stillPhase} from '../src/repertory/stagePhase';
import {costume} from '../src/repertory/staging';
import {readActor} from './performerFixture';

const read=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const book:Repertory=read('repertory');
const models=new Set(book.characters.filter(c=>c.modelId).map(c=>c.id));
const chapters:{paragraphs:{id:string;text:string}[]}[]=read('corpus/manifest').chapters;
const scene=(code:string,library=book)=>library.scenes.find(s=>s.id.endsWith('.'+code))!;
const paragraph=(n:number,p:number)=>chapters[n-1].paragraphs[p-1].text;

// The body on stage, a voice outside the frame, and a name in a report
// are three different claims. Check the framing in both cast sizes.
const cuts:[string,string,string,string,string,string?][]=[
  ['030.dismissal','wave-away','金釧抿嘴一笑','plain','jinchuan baoyu'],
  ['030.dismissal','whisper','我明日和太太討你','plain','baoyu jinchuan'],
  ['030.dismissal','send-away','帶出你姐姐去','plain','wangfuren yuchuan','jinchuan'],
  ['032.well-news','tidings','忽見一個老婆子','rockery','xiren baochai'],
  ['032.consolation','account','我一件東西弄坏了','plain','wangfuren baochai'],
  ['032.consolation','offer-clothes','我前兒倒做了兩套','plain','baochai wangfuren'],
  ['033.distracted','dazed','究竟不曾聽見','court','baoyu jiazheng'],
  ['033.accusation','halt','忙低頭站住','threshold','jiazheng jiahuan'],
  ['033.accusation','aside-charge','小廝們明白','threshold','jiazheng','jiahuan'],
  ['033.intercede','stop-blow','向椅上坐了','scholar','jiazheng','wangfuren'],
  ['033.intercede','rebuke','難道寶玉就禁得起了','court','jiamu','jiazheng'],
  ['033.second-gate','ask-page','偏生我沒在跟前','threshold','mingyan xiren'],
  ['080.shelter','keep-her','留下我使喚','plain','baochai xueyima'],
  ['080.shelter','consent','情願跟著姑娘','plain','xiangling xueyima baochai'],
  ['103.companion','recall','帶著病就去了','plain','xueyima jialian'],
  ['103.companion','suspicion','無奈寶蟾一口咬定','plain','jialian xueyima'],
  ['110.mourning','plea','必得求二奶奶','plain','yuanyang wangxifeng'],
  ['111.loss','grief','你要哭就哭','estate','baoyu xiren'],
  ['111.loss','arrangements','連夜買棺盛殮','estate','jiazheng jialian'],
];

describe('witnesses, hearsay and absence',()=>{
  it.each(cuts)('%s/%s has its own source and only the people present',(code,id,phrase,set,actors,voices)=>{
    const s=scene(code);
    const b=s.beats.find(b=>b.id===id)!;
    expect(s.placeId).toBeNull();
    expect(s.certainty).toBe('unmodeled');
    const h=b.highlight!;
    const p=chapters[s.chapter-1].paragraphs.find(p=>p.id===h.paragraphId)!;
    expect(p.text.slice(h.start,h.end)).toContain(phrase);
    expect(b.voices).toEqual(voices?.split(' ')??[]);
    for(const compact of [false,true]){
      const stage=stagePlan(s,b,models,compact)!;
      expect(stage.set).toBe(set);
      expect(stage.night).toBe(code==='111.loss');
      expect(stage.visible.map(a=>a.id)).toEqual(actors.split(' '));
    }
  });

  it('keeps the distinct accounts apart and leaves Baoyu in the hall during the charge',()=>{
    expect(paragraph(30,10)).toContain('寶玉見王夫人起來，早一溜煙去了');
    expect(scene('032.well-news').mentionedIds).toEqual(expect.arrayContaining(['baoyu','jinchuan']));
    expect(paragraph(32,8)).toContain('多半他下去住著，或是在井跟前憨頑，失了腳掉下去的');
    expect(scene('032.consolation').beats[0].observations.map(o=>o.kind)).toEqual(['heard','inferred']);
    expect(paragraph(33,1)).toContain('寶玉會過雨村回來聽見了');
    expect(paragraph(33,4)).toContain('賈環便悄悄說道：“我母親告訴我說');
    expect(paragraph(33,5)).toContain('那里承望賈環又添了許多的話');
    expect(scene('033.accusation').beats[1].observations[0]).toMatchObject({by:'jiazheng',kind:'heard'});
    expect(scene('033.second-gate').beats[0].observations.map(o=>[o.by,o.kind]))
      .toEqual([['mingyan','heard'],['xiren','inferred']]);
    expect(book.scenes.filter(s=>s.chapter>30&&s.characterIds.includes('jinchuan'))).toEqual([]);
    expect(scene('043.revisit').mentionedIds).not.toContain('jinchuan');
  });

  it('keeps the request to stay in the original eighty, and the retrospective account in the continuation',()=>{
    const early=allowedRepertory(book,80);
    expect(scene('080.shelter',early).editionId).toBe('original80');
    expect(scene('103.companion',early)).toBeUndefined();
    expect(paragraph(80,5)).toContain('究竟不知誰作的');
    expect(paragraph(80,5)).toContain('香菱果跟隨寶釵去了');
    const news=scene('103.companion');
    expect(news.editionId).toBe('cheng120');
    expect(news.mentionedIds).toEqual(['xiagui','xiangling','baochan']);
    expect(news.beats.every(b=>b.observations[0].by==='jialian'&&b.observations[0].kind==='heard')).toBe(true);
  });

  it('distinguishes the funeral preparations, the news, and a later vision',()=>{
    expect(paragraph(110,1)).toContain('竟是去了，享年八十三歲');
    expect(paragraph(110,2)).toContain('鴛鴦跪著，鳳姐便拉起來');
    expect(scene('110.mourning').mentionedIds).toEqual(['jiamu']);
    expect(scene('111.loss').mentionedIds).toEqual(['yuanyang','jiamu']);
    expect(paragraph(111,4)).toContain('明日便跟著老太太的殯送出');
    expect(scene('116.revisit').beats[0].observations[0]).toMatchObject({by:'baoyu',text:expect.stringContaining('幻境')});
    expect(book.scenes.filter(s=>s.chapter>110&&s.characterIds.includes('yuanyang')).map(s=>s.id))
      .toEqual(['cheng120.116.revisit']);
  });

  it.each([.47,.65,1.78])('holds both speakers in the cut until the departure at aspect %s',aspect=>{
    const rigs=new Map<string,ReturnType<typeof readActor>>();
    for(const [code,id] of cuts){
      const s=scene(code);
      const p=stagePlan(s,s.beats.find(b=>b.id===id)!,models,aspect<1)!;
      for(const a of p.visible){
        const look=costume(s,id,a.id);
        if(!rigs.has(look))rigs.set(look,readActor(a.id,look));
        const {rig,root}=rigs.get(look)!;
        if(a.cue==='leave'){
          expect(actorMark(p,a,stillPhase(p)).stride).toBe(0);
          expect(actorMark(p,a,1).x-actorMark(p,a,0).x).toBeGreaterThan(1);
        }
        for(const time of [0,.26,null,.55,.78,1]){
          const t=time??stillPhase(p);
          if(a.cue==='leave'&&t>.6)continue;
          poseActor(rig,root,p,a,t,time===null,actorPhase(a.id),null,null);
          const eye=rig.head.localToWorld(new Vector3(0,.057,.01));
          for(const lens of ['director','wide'] as const){
            const view=viewAt(p,t,aspect,lens);
            const camera=new PerspectiveCamera(view.fov,aspect,.04,125);
            camera.position.fromArray(view.eye);
            camera.lookAt(...view.aim);
            camera.updateMatrixWorld();
            const center=eye.clone().project(camera);
            const detail=[p.id,a.id,lens,t].join(' ');
            expect(Math.abs(center.x),detail).toBeLessThan(.85);
            expect(Math.abs(center.y),detail).toBeLessThan(.69);
            expect(eye.clone().add(new Vector3(0,.2,0)).project(camera).y,detail).toBeLessThan(.94);
          }
        }
      }
    }
  });

  it.each([['032.well-news','baoyu'],['033.accusation','baoyu'],['103.companion','xiangling'],
    ['110.mourning','jiamu'],['111.loss','yuanyang']])('rejects a staged bystander in %s even with a matching cast list',(code,id)=>{
    const copy=structuredClone(book);
    const s=scene(code,copy);
    s.mentionedIds=s.mentionedIds.filter(k=>k!==id);
    s.characterIds.push(id);
    s.beats[0].actors.push({id,slot:'center',cue:'observe'});
    expect(()=>validateRepertory(copy)).toThrow(/unsupported actor/);
  });
});
