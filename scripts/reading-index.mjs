// This is a projection of the checked public catalogue only. Do not traverse
// its fiction, saved stories, relationship graph or model metadata.
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
}[c]));

const unique = items => [...new Set(items)];
const number = id => Number(id.slice(-4));
const edition = n => n <= 80 ? '前八十回' : '程高续回';
const byName = new Intl.Collator('zh-Hans-CN-u-co-pinyin');
const personName = (c,n) => c.earlyName && n < c.earlyName.before ? c.earlyName.name : c.name;
const chapterRef = (n,ids) => edition(n) + ' · 第' + n + '回第' + unique(ids.map(number)).join('、') + '段';
const jump = (id,name) => '<a href="#'+escape(id)+'">'+escape(name)+'</a>';
const strip = (names,href) => names.map(name => jump(href(name),name)).join('');

function reviewed({version,reviewStatus,sourceEdition,characters,scenes}) {
  if (version !== 1 || reviewStatus !== 'source_checked' || sourceEdition !== 'wikisource-collated' ||
      !Array.isArray(characters) || !Array.isArray(scenes)) throw Error('Reading requires the reviewed public repertory');
  const people = new Map(characters.map(c => [c.id,c]));
  const ids = new Set();
  const chapters = Array.from({length:120},()=>[]);
  const key = /^[a-z][a-z0-9-]*$/;
  for (const c of characters) {
    if (!key.test(c.id) || !c.name || !c.bio || !c.paragraphIds?.length ||
        !chapters[c.chapter-1]) throw Error('Invalid public reading profile');
  }
  if (people.size!==characters.length) throw Error('Duplicate reading profile');
  for (const s of scenes) {
    const n = s.chapter;
    const prefix = (n<=80?'original80.':'cheng120.') + String(n).padStart(3,'0') + '.';
    if (!Number.isInteger(n) || !chapters[n-1] || !s.id.startsWith(prefix) || !key.test(s.id.slice(prefix.length)) ||
        s.editionId!==prefix.split('.')[0] || ids.has(s.id) || !s.beats?.length || !/^[a-f0-9]{64}$/.test(s.chapterSha256) ||
        !s.title || !s.summary || [...s.characterIds,...s.mentionedIds].some(id=>!people.has(id))) throw Error('Invalid public reading scene');
    ids.add(s.id);
    const beats = new Set();
    for (const b of s.beats) {
      const h=b.highlight;
      if (!key.test(b.id) || b.id.startsWith('if-') || beats.has(b.id) || !h ||
          !h.paragraphId.startsWith('collated-'+String(n).padStart(3,'0')+'-p') || !number(h.paragraphId) ||
          !s.paragraphIds.includes(h.paragraphId) || !b.paragraphIds.includes(h.paragraphId) ||
          !Number.isInteger(h.start) || !Number.isInteger(h.end) || h.start<0 || h.start>=h.end)
        throw Error('Invalid original shot in reading index');
      beats.add(b.id);
    }
    chapters[n-1].push(s);
  }
  if (chapters.some(group=>!group.length)) throw Error('Missing chapter in reading index');
  return {people,chapters};
}

function chapterList(chapters,people) {
  const names=(ids,n)=>ids.map(id => jump('p-'+id,personName(people.get(id),n))).join('、');
  function scene(s) {
    const n=s.chapter;
    const actors=unique(s.beats.flatMap(b=>b.actors.map(a=>a.id)));
    const voices=unique(s.beats.flatMap(b=>b.voices)).filter(id=>!actors.includes(id));
    const cast=[['出场',actors],['画外声',voices],['提及',s.mentionedIds]].filter(([,ids])=>ids.length)
      .map(([label,ids])=>'<div>'+label+'　'+names(ids,n)+'</div>').join('');
    const cuts=s.beats.map((b,i)=>{
      const url='/#revisit='+s.id+'&beat='+b.id;
      const cue=s.beats.length>1?escape(b.text):'';
      return '<li><a href="'+escape(url)+'">第'+(i+1)+'镜 · 第'+number(b.highlight.paragraphId)+'段</a>'+cue+'</li>';
    }).join('');
    return '<section class="piece"><h4>'+escape(s.title)+'</h4><small>'+escape(s.location)+'</small>'+
      '<p>'+escape(s.summary)+'</p><div class="who">'+cast+'</div><ul class="cuts">'+cuts+'</ul></section>';
  }
  const blocks=Array.from({length:12},(_,i)=>{
    const start=i*10+1;
    const rows=chapters.slice(start-1,start+9).map((group,j)=>{
      const n=start+j;
      return '<details id="c'+n+'"><summary><span>第'+n+'回</span>'+group.map(s=>escape(s.title)).join(' · ')+
        '</summary>'+group.map(scene).join('')+'<div class="back">'+jump('chapters','逐回目录')+jump('people','按人物找')+'</div></details>';
    }).join('');
    return '<div class="batch" id="range'+start+'"><h3>'+edition(start)+' · '+start+'–'+(start+9)+' 回'+
      jump('chapters','回目录')+'</h3>'+rows+'</div>';
  });
  function ranges(from,to) {
    let nav='';
    for(let i=from;i<=to;i+=10)nav+=jump('range'+i,i+'–'+(i+9)+' 回');
    return '<div><strong>'+edition(from)+'</strong><nav aria-label="'+edition(from)+'选场">'+nav+'</nav></div>';
  }
  return '<section id="chapters"><h2>逐回选场</h2>'+
    '<p class="note">含全书情节。按维基文库数字汇校本分段，前八十回与程高续四十回分列。场名和情节为选编意译，场景取自叙事或演出设计。</p>'+
    '<p class="note">展开回目即可阅读。镜次旁是原文段号，点镜次会打开三维演出，需加载脚本，受游园阅读进度限制。</p>'+
    '<div class="ranges">'+ranges(1,80)+ranges(81,120)+'</div>'+blocks.join('')+'</section>';
}

function personList(people,scenes,profiles) {
  const headings=[['B–H','阿'],['J–K','击'],['L–R','垃'],['S–W','撒'],['X','昔'],['Y–Z','呀']];
  const sorted=[...people.values()].sort((a,b)=>byName.compare(a.name,b.name));
  const groups=headings.map(()=>[]);
  for(const c of sorted) {
    // Keep the visible names searchable with the browser's native Find even
    // while story details and biographies are closed.
    const index=headings.findLastIndex(([,bound])=>byName.compare(c.name,bound)>=0);
    groups[Math.max(0,index)].push(c);
  }
  function profile(c) {
    const cast=unique(scenes.filter(s=>s.characterIds.includes(c.id)).map(s=>s.chapter));
    const mentions=unique(scenes.filter(s=>s.mentionedIds.includes(c.id)&&!cast.includes(s.chapter)).map(s=>s.chapter));
    const links=(label,ns)=>ns.length?'<div class="chaplinks"><span>'+label+'</span>'+strip(ns,n=>'c'+n)+'</div>':'';
    const aliases=c.aliases.length?'<small>'+c.aliases.map(escape).join('、')+'</small>':'';
    const ref=profiles.has(c.id)?' · '+jump(c.id,'园中人物资料'):'';
    return '<details id="p-'+escape(c.id)+'"><summary>'+escape(c.name)+aliases+'</summary>'+
      '<p>'+escape(c.bio)+'</p><small>小传依据　'+chapterRef(c.chapter,c.paragraphIds)+ref+'</small>'+
      links('出场或发声',cast)+links('仅提及',mentions)+'<div class="back">'+jump('people','人物目录')+'</div></details>';
  }
  return '<section id="people"><h2>按人物找</h2>'+
    '<p class="note">按姓名拼音排列，可用浏览器的“在页面中查找”搜姓名、别称或旧名。人物小传和别称涉及后文。点回数返回对应回目，展开看选场。</p>'+
    '<nav class="alphabet" aria-label="姓名拼音">'+headings.map(([label],i)=>jump('letters'+i,label)).join('')+'</nav>'+
    groups.map((group,i)=>'<div class="batch" id="letters'+i+'"><h3>'+headings[i][0]+' · '+group.length+' 人'+jump('people','回目录')+
      '</h3><div class="roster">'+group.map(profile).join('')+'</div></div>').join('')+'</section>';
}

export function readingIndex(book,profiles) {
  const {people,chapters}=reviewed(book);
  return {
    chapters:chapterList(chapters,people),
    people:personList(people,book.scenes,new Set(profiles.map(p=>p.id))),
    counts:{chapters:chapters.length,scenes:book.scenes.length,beats:book.scenes.reduce((sum,s)=>sum+s.beats.length,0),people:people.size},
  };
}
