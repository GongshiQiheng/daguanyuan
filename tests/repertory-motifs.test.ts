import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import data from '../data/canon/repertory-motifs.json';
import {validateRepertoryMotifs} from '../scripts/validate-repertory-motifs.mjs';
import type {Repertory} from '../src/repertory/data';
import {allowedRepertory} from '../src/repertory/reading';

const canon=(name:string)=>JSON.parse(readFileSync('data/canon/'+name+'.json','utf8'));
const repertory:Repertory=canon('repertory');
const chapters:{paragraphs:{id:string;text:string}[]}[]=canon('corpus/manifest').chapters;
const motif=(id:string)=>data.motifs.find(m=>m.id===id)!;
const atChapter=(id:string,limit:number)=>{
  const allowed=new Set(allowedRepertory(repertory,limit).scenes.map(s=>s.id));
  return motif(id).nodes.filter(n=>allowed.has(n.sceneId));
};

// Short, unnormalised witnesses in node order. Some relevant actions are in
// the surrounding paragraph rather than the one-to-three-sentence highlight.
const evidence:Record<string,string[]>={
  jade:['通靈寶玉','可也有玉','狠命摔去','親與他帶上','項圈上的兩句','下死力砸玉','已經剪了幾段','桌上并沒有玉','寶色','幫著抱住寶玉','在寶玉手里拿了這玉'],
  book:['會真記','十六出','多愁多病身','忙拿了書','方才所見《西廂記》'],
  petals:['花瓣浮在水面','肩上擔著花鋤','鳳仙石榴','儂收葬','芍藥花瓣枕著'],
  kerchief:['自己的一塊','還芸二爺去','兩條手帕子','欄杆上晾手帕','家常舊的','兩塊舊帕子','題詩的舊帕','絹子拿在手中','燒毀帕子'],
  fan:['取出扇子','玉玦扇墜','馬上丟了','撕了兩半','他手里的扇子','拾去破扇','忙拿了扇子','扇子在地下'],
  sash:['大紅汗巾子','擲在個空箱子裡','紅汗巾子'],
  begonias:['兩盆花兒','抬進兩盆白海棠','兩盆海棠花'],
  poems:['遞與迎春','寶釵已謄寫','擲與眾人','社里一定請你','五美吟','從頭寫出來','提筆一揮而就','詩稿拿起來','所餘無幾','焚化詩稿'],
  gauze:['霞影紗','霞影紗'],
  'qiao-name':['就叫他是巧哥兒','你的名字還是他起的呢','我的巧姐兒也是千災百病的，也交給你了','平兒便將巧姐裝做青兒模樣'],
  cloak:['孔雀金線','幫著拈線','竹弓','剔出絨毛','晴雯所補的那件雀金裘'],
  lot:['簽上畫著一支牡丹','大家共賀了一杯','湘雲忙一手奪了'],
  swords:['兩把合体','留下這劍作定','還你的定禮'],
};

describe('reviewed object trails',()=>{
  it('checks the source paragraph of every selected beat and preserves the identity distinction',()=>{
    expect(validateRepertoryMotifs()).toEqual({motifs:13,nodes:71,objects:6,echoes:7});
    expect(data.motifs.filter(m=>m.kind==='object').map(m=>m.id).sort())
      .toEqual(['begonias','book','cloak','lot','sash','swords']);
    expect(data.motifs.map(m=>m.id).sort()).toEqual(Object.keys(evidence).sort());
    for(const {id,nodes} of data.motifs){
      expect(nodes).toHaveLength(evidence[id].length);
      nodes.forEach(({sceneId,beatId,paragraphId,note},i)=>{
        const scene=repertory.scenes.find(s=>s.id===sceneId)!;
        const beat=scene.beats.find(b=>b.id===beatId)!;
        expect(beat.highlight?.paragraphId).toBe(paragraphId);
        const source=chapters[scene.chapter-1].paragraphs.find(p=>p.id===paragraphId)!;
        expect(source.text,sceneId+'/'+beatId).toContain(evidence[id][i]);
        expect(source.text).not.toContain(note);
      });
    }
  });

  it('keeps successive beats from the same paragraph, including the same scene inside two trails',()=>{
    const first=motif('jade').nodes.filter(n=>n.paragraphId==='collated-003-p0022');
    expect(first.map(n=>n.beatId)).toEqual(['ask-jade','throw-jade','soothe']);
    const lot=motif('lot').nodes;
    expect(new Set(lot.map(n=>n.sceneId)).size).toBe(1);
    expect(lot.map(n=>n.beatId)).toEqual(['draw','sing','return']);
    const fan=motif('fan').nodes.find(n=>n.beatId==='notice')!;
    const sash=motif('sash').nodes.find(n=>n.beatId==='notice')!;
    expect(fan.sceneId).toBe(sash.sceneId);
    expect(fan.note).toContain('扇坠');
    expect(sash.note).toContain('红汗巾');
  });

  it('exposes no later outcomes in titles or early notes when the reader stops at a chapter',()=>{
    for(const m of data.motifs) {
      const early=atChapter(m.id,80);
      expect(early.every(n=>n.sceneId.startsWith('original80.'))).toBe(true);
      expect(m.title+early.map(n=>n.note).join('')).not.toMatch(/焚帕|焚稿|临终|炕桌|火盆|宝玉去见和尚/);
    }
    expect(atChapter('cloak',51)).toEqual([]);
    expect(atChapter('cloak',52).map(n=>n.beatId)).toEqual(['inspect','thread','stitch','finish']);
    expect(atChapter('kerchief',34).at(-1)?.beatId).toBe('inscribe');
    expect(atChapter('kerchief',97).at(-1)?.beatId).toBe('burn-cloth');
    expect(atChapter('sash',28).map(n=>n.note).join('')).not.toContain('长史官');
    expect(atChapter('jade',95).at(-1)?.note).toContain('疑心');
    expect(atChapter('poems',97).find(n=>n.beatId==='burn-pages')?.note).not.toMatch(/五美吟|联句|秋窗/);
  });

  it('rejects unreviewed, missing, ambiguous or unbounded data',()=>{
    const reject=(change:(copy:typeof data)=>void)=>{
      const copy=structuredClone(data);
      change(copy);
      expect(()=>validateRepertoryMotifs(copy)).toThrow();
    };
    reject(d=>{d.sourceEdition='other';});
    reject(d=>{d.reviewStatus='draft';});
    reject(d=>{d.motifs[1].id=d.motifs[0].id;});
    reject(d=>{d.motifs[1].title=d.motifs[0].title;});
    reject(d=>{d.motifs[0].kind='guess';});
    reject(d=>{d.motifs[0].nodes.splice(1);});
    reject(d=>{d.motifs[0].nodes[0].note='长'.repeat(49);});
    reject(d=>{Object.assign(d.motifs[0].nodes[0],{text:'额外原文'});});
    reject(d=>{d.motifs[0].nodes[0].sceneId='cheng120.001.dream-jade';});
    reject(d=>{d.motifs[0].nodes[0].beatId='missing';});
    reject(d=>{d.motifs[0].nodes[0].paragraphId='collated-003-p0022';});
    reject(d=>{d.motifs[0].nodes[0].paragraphId='collated-001-p0012';});
    reject(d=>{d.motifs[0].nodes[2]=d.motifs[0].nodes[1];});
    reject(d=>{d.motifs[0].nodes.splice(1,2,...d.motifs[0].nodes.slice(1,3).reverse());});
    reject(d=>{d.motifs[0].nodes.reverse();});
  });

  it('rejects an incorrect edition, changed source revision or broken shot range',()=>{
    const reject=(change:(s:Repertory['scenes'][number])=>void)=>{
      const copy=structuredClone(repertory);
      change(copy.scenes.find(s=>s.id===motif('jade').nodes[0].sceneId)!);
      expect(()=>validateRepertoryMotifs(data,copy)).toThrow();
    };
    reject(s=>{s.editionId='cheng120';});
    reject(s=>{s.chapter=2;});
    reject(s=>{s.chapterSha256='0'.repeat(64);});
    reject(s=>{s.beats[0].paragraphIds=[];});
    reject(s=>{s.beats[0].highlight!.end=1e8;});
  });
});
