import type {EnsembleAction} from '../src/simulation/continuationTypes';
import {approvedReview} from './review-fixture';

// Offline fixtures only. These passages are original tests of story state,
// never included in the literary catalogue, server output or shipping assets.
export function courtyards(second=false){
 const first='探春在秋爽斋提笔写了两行。探春只告诉凤姐，旧账上少了一张回单。';
 const again='平儿走到怡红院，见廊下无人，便翻开带来的旧册，查那匹布的来处。';
 const action:EnsembleAction=second?
  {id:'pinger',state:'active',quote:again,entry:'',learned:'册中记有四月送来的青布。',intention:'去问当日收货的人。',to:'none',place:'yihongyuan',cue:'read'}:
  {id:'tanchun',state:'active',quote:first,entry:'',learned:'旧账少了一张回单。',intention:'明早查一查收货的底簿。',to:'wangxifeng',place:'qiushuangzhai',cue:'write'};
 const story=second?
  '次日一早，凤姐见窗外雨收了，叫平儿从衣箱里取那本领物的小册子来。她只说要找四月里领青布的那一笔。\n'+again+'上头一个人名也没有，只记了日子。她把前后两页连在一起看，才知那天府中一共收了三匹青布。\n一阵风过，几张旧纸从里头滑了出来。平儿拾起一看，是几张写衣裳尺寸的单子，没有她要找的回据。她把各页仍照原样放好，用一条细绳扎起，想起门房里还有收货的簿子，若能遇见那日经手的人，或可问个明白。'+
  '抬头见小丫头端茶过来，她便把册子收在袖内。':
  '窗前的雨停了一会，竹叶上的水才落尽。探春正把一摞旧簿子理好，听见廊下脚步，忙起身让凤姐进来。\n'+first+'凤姐不作声，把那一页翻过来，又翻了回去。两行小字，写的都是四月里领布的日子。\n“单子若留在针线上头，今日催她们，少不得又是一场忙乱。”探春把笔放下，将簿子合拢。凤姐笑着点点头，也没再问。\n说话间天色渐晚，两人另说了几句家常，等凤姐走后，探春把那张纸夹进簿子里，留待明早查一查收货的底簿。院里听得见水声，雨又落下来了。';
 return {
  title:second?'廊下翻书':'雨后清账',narrative:story,causality:second?'先查领布的日子，再寻经手人。':'探春发现回单缺失，告知凤姐后准备查底簿。',
  memory:second?'探春待查回单，平儿查过领布旧册。':'探春约明早查底簿。',threads:['领布回单何在'],
  characterStates:['baoyu','daiyu','baochai','wangxifeng'].map(agent=>({agent,alive:true})),
  consequences:second?[]:[{agent:'wangxifeng',fact:'旧账上少了一张回单。'}],
  staging:[],ensembleActions:[action],review:approvedReview(),
 };
}
