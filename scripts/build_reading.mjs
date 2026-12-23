import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {escape,readingIndex} from './reading-index.mjs';

// Run only after data:build has validated and published the reviewed canon.
const hash = body=>createHash('sha256').update(body).digest('hex');
const names=['places','characters','events','sources'];
const inputs=Object.fromEntries([...names,'repertory'].map(n=>[n,readFileSync(`public/data/${n}.json`)]));
const data=Object.fromEntries(names.map(n=>[n,JSON.parse(inputs[n])]));
for(const rows of [data.events,data.sources])if(rows.some(row=>row.reviewStatus!=='source_checked'))throw Error('Reading page requires reviewed canon');
const index=readingIndex(JSON.parse(inputs.repertory),data.characters);
const cited=new Set([...data.places,...data.characters,...data.events].flatMap(row=>row.sourceRefs??[]));
const otherEvidence=data.sources.filter(s=>!cited.has(s.id)).map(s=>s.id);
const sources=ids=>(ids??[]).map(id=>{
 const source=data.sources.find(s=>s.id===id);if(!source)throw Error(`Unknown source ${id}`);
 const url=new URL(source.url);if(url.protocol!=='https:')throw Error('Source must use HTTPS');
 if(source.revisionId)url.searchParams.set('oldid',source.revisionId);
 return `<details><summary>${escape(source.title)} · 原文依据</summary><blockquote>${escape(source.evidenceExcerpt)}</blockquote><p>${escape(source.paragraphLocator)}</p><a href="${escape(url.href)}" rel="noreferrer">查看来源原文</a></details>`;
}).join('');
const section=(id,title,rows,body)=>`<section id="${id}"><h2>${title}</h2>${rows.map(row=>`<article id="${escape(row.id)}"><h3>${escape(row.name??row.title)}</h3>${body(row)}${sources(row.sourceRefs)}</article>`).join('')}</section>`;
export const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#182B33"><meta name="description" content="无需三维和脚本，按回目或人物阅读红楼梦选场，查阅大观园的地点、故事与原文依据。"><title>大观园 · 轻量阅读</title><style>
*{box-sizing:border-box}html{background:#182B33;color:#F2E9D8;scroll-padding-top:16px}body{max-width:880px;margin:auto;padding:28px 24px 64px;font:17px/1.8 STSong,"Songti SC",SimSun,serif;overflow-wrap:anywhere}
h1,h2,h3,h4,p,ul{margin:0}h1,h2,h3,h4,strong{font-weight:400;line-height:1.4}h1{font-size:clamp(25px,4vw,36px);margin:16px 0 10px}h2{font-size:26px;margin-bottom:14px}h3{font-size:21px}h4{font-size:20px}p{margin:8px 0 14px}a{color:#F2E9D8;text-underline-offset:4px;text-decoration-color:#90ABA5}a:hover{color:#FFE0A6}a:focus-visible,summary:focus-visible{outline:2px solid #F2E9D8;outline-offset:3px}
::selection{background:#586F69;color:#fff}small,.note,header p,footer{color:#CCD0C8;font-size:15px}small,.note,footer,.back,.caps,.chaplinks,.alphabet,.ranges{font-family:system-ui,sans-serif}
nav,.caps,.back,.chaplinks,.batch h3{display:flex;flex-wrap:wrap;gap:0 20px;align-items:center}nav a,.back a,.caps a,.batch h3 a,.chaplinks a,details>a{display:inline-block;min-height:44px;padding:8px 0}
.caps,.batch h3{justify-content:space-between}.caps,.batch h3 a{font-size:14px;color:#BDCEC8}
header{border-top:2px solid #D9BE8D;padding-top:6px}header p{margin:3px 0}.warning,summary span,.piece h4,.ranges strong{color:#EAD0A0}
.featured{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:22px 0 12px}.featured a{font-size:21px;background:#27444B;border-left:3px solid #DFC088;padding:14px 18px;text-decoration:none}.featured small{display:block;font-size:14px}
.places{margin-top:8px;gap:0 18px;font-size:15px}.places a{text-decoration-style:dotted}
main>section{margin-top:36px;padding-top:26px;border-top:1px solid #647B77}article{padding:18px 0 26px;border-bottom:1px solid #59706D}article h3{margin-bottom:6px}
details{margin:10px 0;background:#223B43;border-radius:5px;padding:0 15px}summary{cursor:pointer;padding:11px 0;min-height:48px}summary::marker{color:#D3B37C}blockquote{margin:12px 0;padding:0 12px;border-left:2px solid #BEA578}
:target>h3,:target>h2{color:#FFE0AC}details:target,article:target{outline:2px solid #D8B779;outline-offset:2px}details[open]>summary{border-bottom:1px solid #526763}
.ranges{margin-top:18px}.ranges>div{display:grid;grid-template-columns:6em 1fr;align-items:baseline;margin:6px 0}.ranges nav,.alphabet{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}.alphabet{grid-template-columns:repeat(6,minmax(0,1fr))}
.ranges a,.alphabet a{background:#294448;text-align:center;border-radius:4px;text-decoration:none;font-size:15px;line-height:28px}
.batch{margin:18px 0 30px}.batch h3 a,.back a{font-size:14px}.batch details{margin:5px 0}.batch summary span{display:inline-block;min-width:5em}
.piece{padding:17px 0 10px}.piece+.piece{border-top:1px solid #59706D}.piece small{display:block;margin:5px 0}.who{color:#C3D5D1;font-size:15px}.who a{display:inline-block;line-height:2.2}
.cuts{list-style:none;padding:0;margin-top:6px}.cuts li{margin-top:4px}.cuts a{font-size:15px;color:#F0D09B;display:inline-block;padding:9px 0;margin-right:.8em;min-height:44px}.back{border-top:1px solid #536A6B}
.roster{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;align-items:start}.roster details{margin:0}.roster summary small{margin-left:.8em;font-size:14px}.chaplinks{gap:0;font-size:15px;margin:6px 0}.chaplinks span{color:#EAD0A0;margin-right:8px}.chaplinks a{text-align:center;min-width:40px}
footer{margin-top:42px}
@media(max-width:640px){body{padding:18px 16px 52px;font-size:16px}.featured{gap:8px}.featured a{font-size:18px;padding:12px}.featured small{font-size:13px}.ranges>div{display:block;margin:14px 0}.ranges nav{margin-top:8px;grid-template-columns:repeat(2,minmax(0,1fr))}.alphabet{grid-template-columns:repeat(3,minmax(0,1fr))}.roster{grid-template-columns:1fr}.batch summary span{min-width:auto;margin-right:.8em}.batch h3{font-size:18px}details{padding:0 12px}h2{font-size:23px}.places{gap:0 15px}}
</style></head><body><header><div class="caps"><span>红楼梦选读</span><a href="./">返回三维游园</a></div>
<h1>大观园 · 轻量阅读</h1>
<p>无需加载三维园景，关闭脚本也能阅读。地点与人物为资料整理，空间布局为设计解释，原文依据单独列出。</p>
<p class="warning">目录和人物别称涉及全书情节，故事列表默认收起。</p>
<nav class="featured" aria-label="选读入口">
<a href="#chapters">逐回选场<small>${index.counts.chapters} 回 · ${index.counts.scenes} 幕</small></a>
<a href="#people">按人物找<small>${index.counts.people} 人 · 含别称</small></a>
</nav>
<nav aria-label="阅读目录"><a href="#places">园中景致</a><a href="#characters">园中人物</a><a href="#stories">回目与故事</a></nav>
<nav class="places" aria-label="地点目录">${data.places.map(p=>`<a href="#${escape(p.id)}">${escape(p.name)}</a>`).join('')}</nav>
</header><main>
${index.chapters}
${index.people}
${section('places','园中景致',data.places,p=>`<small>${escape(p.theme)} · 空间呈现属于设计解释</small><p>${escape(p.description)}</p>`)}
${section('characters','园中人物',data.characters,p=>`<p>${escape(p.shortBio)}</p>`)}
<section id="stories"><h2>回目与故事</h2><p class="note">园中资料的原文依据来自维基文库各回的存档版本，段号按各自版本编排，与选场所用的数字汇校本可能不同。</p>
${data.events.map(e=>`<details><summary>第${escape(e.chapter)}回 · ${escape(e.title)}</summary><p>${escape(e.summary)}</p><p>原著情节摘要，展示位置不等同于原著明确地点。</p>${sources(e.sourceRefs)}</details>`).join('')}
${otherEvidence.length?'<h3>补充原文依据</h3>'+sources(otherEvidence):''}</section></main>
<footer>文学空间再现 · 非唯一考据复原。以上为已核查资料的轻量呈现，人物推演与作画请返回三维游园。<p><a href="#">回到页首</a> · <a href="#chapters">逐回目录</a> · <a href="#people">人物目录</a> · <a href="./">进入三维游园</a></p></footer></body></html>`;

export const report={
  bytes:Buffer.byteLength(html),sha256:hash(html),
  sources:Object.entries(inputs).map(([name,body])=>({path:`public/data/${name}.json`,sha256:hash(body)})),
  counts:Object.fromEntries(names.map(n=>[n,data[n].length])),
  repertory:index.counts,javascriptRequired:false,externalRuntimeRequests:0,
};
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const preview=process.argv[2]==='--preview';
  const dir='.local/wupgrade/reading/';
  if(preview)mkdirSync(dir,{recursive:true});
  writeFileSync(preview?dir+'reading.html':'dist/reading.html',html);
  writeFileSync(preview?dir+'reading-build.json':'reports/acceptance/reading-build.json',JSON.stringify({at:new Date().toISOString(),...report},null,2));
  console.log(`Reading page: ${report.bytes} bytes, no JavaScript or model requests`);
}
