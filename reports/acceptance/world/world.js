'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const films = {
  garden: {
    title: '园中看戏', poster: 'lead',
    intro: '从省亲夜的满园灯火，到中秋的半席与一声笛。',
    edition: '原著选演', summary: '八处园景 · 十七镜',
    stops: [[0,'火树照园门'],[1,'门里没听清'],[3,'蝶影到窗前'],[5,'一炷香开社'],[7,'揭纱认画'],[9,'为五美题名'],[10,'击鼓传桂'],[12,'听笛与联诗']],
    cues: [[0,"十八回","大观园正门","元妃命宝玉引路。园门前，灯火如昼。"],
      [3.92,"二十六回","怡红院","黛玉来叫门。晴雯没听出是谁。"],
      [7.6,"二十六回","怡红院","隔墙一阵笑声，她只当宝玉恼了自己。"],
      [11.8,"二十七回","滴翠亭","宝钗追着一双蝴蝶，到了滴翠亭。"],
      [16.44,"二十七回","滴翠亭","窗里，两个丫鬟正说起一方手帕。"],
      [19.12,"三十七回","秋爽斋","探春发起诗社，众人相聚秋爽斋。"],
      [22.96,"三十七回","秋爽斋","只剩一寸香，宝钗已誊清，宝玉才得四句。"],
      [26.8,"四十八回","暖香坞","众人唤醒惜春，揭开纱罩，画才得三分。"],
      [31.6,"四十八回","暖香坞","香菱认出画里的宝钗和黛玉。"],
      [34.36,"六十四回","潇湘馆","黛玉咏史五首，宝玉提笔，题作《五美吟》。"],
      [38.92,"七十五回","凸碧山庄","又到中秋，一张圆桌只坐了半边。"],
      [42.32,"七十五回","凸碧山庄","鼓声渐紧，桂花从贾母手里传了出去。"],
      [49.4,"七十六回","凸碧山庄","月到中天，贾母只想听一管远笛。"],
      [57,"七十六回","凸碧山庄","笛声又起，这一遍更慢。"],
      [66,"七十六回","凹晶溪馆","黛玉望见水中暗影，湘云拾起一片石子。"],
      [69.76,"七十六回","凹晶溪馆","池中一响，白鹤惊起，向藕香榭飞去。"],
      [74.76,"七十六回","凹晶溪馆","寒塘渡鹤影，冷月葬花魂。"]]
  },
  morning: {
    title: '潇湘晨读', poster: 'morning',
    intro: '竹外一声鸟鸣。再翻一页，黄鸟落到了书上。',
    edition: '原创小景', summary: '潇湘馆 · 三镜',
    stops: [[0,'过月洞门'],[1,'竹间听鸟'],[2,'书房翻页']],
    cues: [[0,'第一镜','潇湘馆','石径上传来脚步声，黛玉捧书入院。'],
      [6.6,'第二镜','月洞门','竹间鸟鸣，黛玉停步，回头看向枝头的黄鸟。'],
      [12.4,'第三镜','书房','黛玉翻开书，书页上的黄鸟与窗外彼此呼应。']]
  }
};
let current = 'garden';
const video = $('video');
function clock(seconds){
  const n=Math.round(seconds);
  return [Math.floor(n/60),n%60].map(a=>String(a).padStart(2,'0')).join(':');
}
function tagged(tag, text){
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}
function highlight(group,key,active){
  for(const el of all(group+' button'))el.setAttribute('aria-pressed',String(el.dataset[key]===active));
}
function position(){
  const f=films[current];
  const i=f.stops.findLastIndex(([index])=>f.cues[index][0]<=video.currentTime+.005);
  all('#chapters button').forEach((b,k)=>{
    const active=String(k===i);
    if(b.getAttribute('aria-current')!==active)b.setAttribute('aria-current',active);
  });
}
async function play(index){
  const t=films[current].cues[index][0];
  video.currentTime=t;
  try{
    await video.play();
    // A source change may clear a pending seek until metadata arrives.
    if(t>0 && video.currentTime<t-.1)video.currentTime=t;
    position();
  }catch(error){
    if(error.name==='AbortError')return;
    $('.start').hidden=false;
    $('#soundNote').textContent='这个浏览器无法直接播放时，请使用旁边的链接打开短片。';
  }
}
function chooseFilm(key){
  const f=films[key];
  if(key!==current){
    video.pause();
    current=key;
    video.poster='gallery/'+f.poster+'.webp';
    video.src=key+'.mp4';
    video.load();
  }
  $('#filmTitle').textContent=f.title;
  video.setAttribute('aria-label',f.title);
  $('#intro').textContent=f.intro;
  $('#edition').textContent=f.edition;
  $('#summary').textContent=f.summary;
  $('.start').setAttribute('aria-label','播放'+f.title);
  $('.start').hidden=false;
  highlight('#films','film',key);
  $('#chapters').className=key;
  $('#chapters').replaceChildren(...f.stops.map(([index,title])=>{
    const [time,chapter,place]=f.cues[index];
    const button=tagged('button','');
    button.append(tagged('small',chapter),tagged('span',title),tagged('time',clock(time)));
    button.title=place+' · '+title;
    button.addEventListener('click',()=>play(index));
    return button;
  }));
  $('#script').replaceChildren(...f.cues.map(([time,chapter,place,text])=>{
    const row=tagged('li','');
    row.append(tagged('time',clock(time)),tagged('span',place+'　'+text));
    return row;
  }));
  position();
}
for(const button of all('#films button'))button.addEventListener('click',()=>{
  if(current!==button.dataset.film)chooseFilm(button.dataset.film);
});
$('.start').addEventListener('click',()=>play(0));
video.addEventListener('timeupdate',position);
video.addEventListener('play',()=>{$('.start').hidden=true});
video.addEventListener('ended',()=>{$('.start').hidden=false});
for(const button of all('[data-cut]'))button.addEventListener('click',()=>{
  if(current!=='garden')chooseFilm('garden');
  const i=Number(button.dataset.cut);
  play(i);
  video.focus({preventScroll:true});
  video.scrollIntoView({block:'center'});
});
chooseFilm('garden');

const people=[["daiyu","林黛玉"],
  ["baoyu","贾宝玉"],
  ["baochai","薛宝钗"],
  ["wangxifeng","王熙凤"],
  ["jiamu","贾母"],
  ["xiangyun","史湘云"],
  ["qingwen","晴雯"],
  ["xiangling","香菱"],
  ["liulaolao","刘姥姥"],
  ["jiazheng","贾政"]];
const modes={front:'正面',blue:'侧转',robe:'衣饰',whole:'全身'};
const dialog=$('#full');
let selection=[],cursor=0;
function showImage(i){
  cursor=(i+selection.length)%selection.length;
  const img=selection[cursor];
  $('#large').src=img.src;
  $('#large').alt=img.alt;
  $('#full-label').textContent=img.alt;
  $('#count').textContent=(cursor+1)+' / '+selection.length;
}
function openImages(group,i){
  selection=all(group+' img');
  showImage(i);
  dialog.showModal();
}
$('#close').onclick=()=>dialog.close();
$('#prev').onclick=()=>showImage(cursor-1);
$('#next').onclick=()=>showImage(cursor+1);
dialog.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    showImage(cursor+(e.key==='ArrowRight'?1:-1));
  }
});
dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const b=dialog.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
});
for(const [i,[,name]] of people.entries()){
  const b=tagged('button','');
  const image=new Image();
  image.loading='lazy';
  b.append(image,tagged('span',name));
  b.addEventListener('click',()=>openImages('#portraits',i));
  $('#portraits').append(b);
}
function showMode(mode){
  highlight('#dress','mode',mode);
  all('#portraits img').forEach((img,i)=>{
    const [id,name]=people[i];
    img.src='gallery/'+id+'-'+mode+'.webp';
    img.alt=name+' · '+modes[mode];
    img.parentElement.setAttribute('aria-label','放大'+img.alt);
  });
}
for(const button of all('#dress button'))button.addEventListener('click',()=>showMode(button.dataset.mode));
showMode('front');

const pairs=[
  ['daiyu','林黛玉','留意鬓边散发、上眼睑、唇色与云肩。'],
  ['baoyu','贾宝玉','金冠、眉眼、额发及颈侧的衣缘一起比较。'],
  ['garden','大观楼','观察瓦垄的明暗、朱墙石基和台阶落影。'],
  ['xiao','潇湘馆','观察院内竹径的疏密、树冠层次与墙面阴影。'],
  ['study','书房','留意案面的书与砚、门窗和地砖的明暗变化。'],
  ['yi','怡红院','留意院门、屋脊线与树木的远近关系。']
];
function compare(id,name,detail){
  const face=id==='daiyu'||id==='baoyu';
  highlight('#choosePair','id',id);
  $('#pair').className='pair '+id+(face?' face':'');
  $('#before').src='gallery/'+id+'-before.webp';
  $('#after').src='gallery/'+id+(face?'-front':'-after')+'.webp';
  $('#before').alt=name+' · 改造前';
  $('#after').alt=name+' · 改造后';
  $('#pairCaption').textContent=detail;
  $('#method').textContent=face?
    '旧版人物测试与新版人物谱分别取景，镜头和灯光有差异。此处裁切便于看脸，放大可看原始构图。':
    '均取自 1470 × 753 的浏览器窗口。路线和视角以方便对照为准，两次拍摄的取景可能有偏移。点图可放大。';
}
for(const pair of pairs){
  const b=tagged('button',pair[1]);
  b.dataset.id=pair[0];
  b.addEventListener('click',()=>compare(...pair));
  $('#choosePair').append(b);
}
all('.compareImage').forEach((b,i)=>b.addEventListener('click',()=>openImages('#pair',i)));
compare(...pairs[0]);
