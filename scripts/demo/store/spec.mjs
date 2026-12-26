// Steamworks store and library artwork, one Simplified Chinese edition.
// Paths below are destinations, never products inside the game depot.
export const panels={
  header:['store/header.png',920,430],
  main:['store/main.png',1232,706],
  small:['store/small.png',462,174],
  vertical:['store/vertical.png',748,896],
  page:['store/background.png',1438,810],
  library:['library/capsule.png',600,900],
  strip:['library/header.png',920,430],
  hero:['library/hero.png',3840,1240],
  logo:['library/logo.png',1280,660],
  shortcut:['icons/shortcut.png',256,256],
  community:['icons/community.jpg',184,184],
};
// Each entry maps an unmodified game capture to a numbered store file.
// Captions are for the local preview only. They are never burned into the images.
export const gallery=[
  ['01-door','voice-127','一刻两面 · 门里门外','黛玉说“是我”，晴雯究竟听清了什么？'],
  ['02-choose','answer-hud','晴雯 · 门边','回绝、问清姓名，还是把门闩抬起来？'],
  ['03-handle','slide-act','另拟 · 开门','两只手托住门闩，试着往上抬。'],
  ['04-paths','which-151','两路推演 · 门开与不开','只改一句答话，看看两条路从哪里分开。'],
  ['05-wing','chase-56','宝钗 · 追蝶','扇子只差一点就碰着了。'],
  ['06-heard','silk-114','一刻两面 · 窗下递帕','窗外听到了一句称呼，窗里却是在说一件信物。'],
  ['07-cloth','exchange-pin0','小红与坠儿 · 帕子','看针脚，也看看伸过来的那只手。'],
  ['08-window','shutter-109','滴翠亭 · 支窗','抬起窗子，眼前的景象和方才听到的能对上吗？'],
  ['09-petals','carry-83','宝玉 · 拾花','捡起零落的花瓣，用衣襟兜住。'],
  ['10-hill','hill-142','一刻两面 · 隔山闻吟','同一阵风，把哭声和花瓣送过山坡。'],
  ['11-home','return-63','归路 · 月洞门','穿过月洞门，沿着垂柳回去。'],
  ['12-walk','where-pavilion-233','园中拾景 · 曲桥','合卷后，沿桥走一走，为自己的画册留个角度。'],
  ['13-night','night-33','园中拾景 · 花影','站到花枝下，看灯光落到白墙上。'],
  ['14-folio','folio','原著对读 · 葬花吟','一手兜着花，另一边翻到书里这句诗。'],
  ['15-knock','outside-43','黛玉 · 门外','若再回到这个夜晚，门里的人会怎么回答？'],
];
export const pictures=gallery.map(([id])=>id);
export const movie='video/Daguanyuan-Demo-zh-Hans.mp4';
export const destination='.deploy/steam/store-zh-Hans';
