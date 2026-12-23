import {cards} from './ensemble-cards.mjs';

export const eligible = cards.filter(c=>['contextual','restricted'].includes(c.eligibility));
export const cardFor = id=>eligible.find(c=>c.id===id);
export const ensembleStates = ['active','left','died'];
export const ensembleCues = ['none','turn','observe','talk','read','write'];
const leads = {baoyu:['宝玉','寶玉'],daiyu:['黛玉','林姑娘'],baochai:['宝钗','寶釵','宝姑娘'],wangxifeng:['凤姐','鳳姐','凤辣子','琏二奶奶','凤丫头','王熙凤','熙凤','二奶奶']};
const alias = {tanchun:['探春','三姑娘'],xichun:['惜春','四姑娘'],baoqin:['宝琴','琴姑娘'],xiangyun:['湘云','云妹妹','史姑娘'],jiamu:['老太太'],jiazheng:['政老爷']};

export function supportsEnsemble(edition,source){
 return edition==='original80'&&source?.through===80&&source.imported===false&&source.sha256==='reviewed-canon';
}
const string=(value,max,min=0)=>typeof value==='string'&&value.length<=max&&value.trim().length>=min;
const exact=(entry,keys)=>entry&&typeof entry==='object'&&!Array.isArray(entry)&&Object.keys(entry).length===keys.length&&keys.every(key=>Object.hasOwn(entry,key));
const validRecord=(r,sequence)=>exact(r,['id','number','state','quote','learned','intention'])&&
 !!cardFor(r.id)&&Number.isSafeInteger(r.number)&&r.number>0&&r.number<=sequence&&
 ensembleStates.includes(r.state)&&string(r.quote,160,4)&&named(r.id,r.quote)&&
 string(r.learned,80)&&string(r.intention,80)&&(r.state!=='died'||!r.intention&&!r.learned);

export function validLedger(ledger,sequence){
 if(!exact(ledger,['focus','people'])||!Array.isArray(ledger.people)||ledger.people.length>eligible.length)return false;
 const seen=new Set(),numbers=new Set();
 for(const r of ledger.people){
  if(!validRecord(r,sequence)||seen.has(r.id)||numbers.has(r.number))return false;
  numbers.add(r.number);
  seen.add(r.id);
 }
 return ledger.focus==='none'||!!cardFor(ledger.focus)&&!ledger.people.some(r=>r.id===ledger.focus&&r.state==='died');
}

export function validEnsembleInput(p){
 if(p.ensemble===undefined)return true;
 if(p.mode!=='creative'||!supportsEnsemble(p.edition?.id,p.source)||!Array.isArray(p.history))return false;
 const sequence=p.history.at(-1)?.number??0;
 return Number.isSafeInteger(sequence)&&sequence>=0&&validLedger(p.ensemble,sequence);
}

function names(id){
 const card=cardFor(id);
 return card?[card.name,...card.aliases,...(alias[id]??[])]:[];
}
function named(id,quote){return names(id).some(n=>quote.includes(n));}

// This deliberately accepts only direct, positive speech with a literal
// message after a named sender and recipient. A mere mention, a report or
// a planned conversation cannot invalidate the recipient's active plan.
function directSpeech({id,quote,to},places=[]){
 if(!string(quote,160,4)||!Object.hasOwn(leads,to))return;
 // Require a complete affirmative speech clause, with no intervening
 // subject. Keep the whole message, including any qualification or denial.
 const clause=lastClause(quote);
 const start=names(id).find(n=>clause.startsWith(n));
 if(!start)return;
 let words=clause.slice(start.length);
 const place=places.find(p=>p.name&&words.startsWith('在'+p.name));
 if(place)words=words.slice(place.name.length+1);
 words=words.replace(/^(?:只|才|当面|便|忙|轻声|悄悄|悄声|低声|郑重)/u,'');
 const verb=/^(?:告诉|告知|叮嘱|嘱咐|回禀|禀告|回明|告訴|叮囑|囑咐|回稟|稟告)/u;
 const addressed=/^(?:对|跟|向|同|与|對|與)/u;
 const said=/^(?:轻声|低声|悄声|当面)?(?:说道|說道|说|說|道|叮嘱|嘱咐|禀告|回禀)/u;
 const prefix=words.match(verb)??words.match(addressed);
 if(!prefix)return;
 words=words.slice(prefix[0].length);
 const lead=leads[to].find(n=>words.startsWith(n));
 if(!lead)return;
 words=words.slice(lead.length);
 if(addressed.test(prefix[0])){
  if(!said.test(words))return;
  words=words.replace(said,'');
 }
 if(!/^[，,：:“「『]/u.test(words))return;
 const fact=words.replace(/^[，,：:“「『 \t]+/u,'').trim();
 if(string(fact,160,4))return fact;
}

export function directMessage(beat,fact,places){
 return string(fact,160,4)&&directSpeech(beat,places)===fact.trim().replace(/[。！？!?”」』]+$/u,'');
}

// One quoted action at most for the selected person. This is read-only
// staging. No new participant is silently installed at a garden waypoint.
const gesture={
 talk:/说|說|道[，：“]|告诉|告知|问|答|喊|唤|轻声|低声|禀|嘱/,
 read:/读|讀|翻[看阅]?|阅|看[^。！？\n]{0,8}[书信纸单账帖册]/,
 write:/写|寫|题|提笔|下笔|挥毫|誊|抄|拟稿/,
 turn:/转|回[头身首眸]|转身|侧[身首]/,
 observe:/望|看|瞧|观|见|端详|打量|凝[视神]|注视/,
};
// These are necessary text anchors, not a substitute for the story review.
// In particular, neither a name alone nor the existence of an old room
// can put a guest back in the garden.
const visiting=/来访|來訪|应邀|應邀|赴约|赴約|随行|隨行|随同|跟随|同行|来[了到瞧看问住请]|續住|续住|小住|暂住|留宿|仍住|住下|进[了府园門门]|入[府园園门]|登门|过来|回[到来府园]|归[来府家]|返[回府家京]|探[病望]|相邀|接来|请来|奉命|陪同|陪着|带来|前来/;
const returned=/回来|回來|回到|回[府园家京城門门]|归[来家府京]|歸來|返[家府京回城]|重[来返回入]|又[到来至]|再[到来入访]/;
const illness=/病|体弱|身子|身上|身體|身体|康复|痊愈|痊癒|大安|无恙|起色|卧床|臥床|调养|调理|服药|吃药|用药|痊可|好转|不适|欠安/;
const meeting=/来寻|相[见会]|见[了着面她]|探视|看望|陪她|商量|看她|照应|前往|赴[席宴]|请安|同[她他]|会面/;
const approach=/^(?:便|又|才|仍|还|正|已|刚|应邀|随即|随后|此时|病已大安|病中|独自|悄悄|缓步|轻轻|快步|忙|早已|却|[，,])*(?:在|到|入|至|进|进了|走进|走入|来到|到了|走到|步入|回到|进到|坐在|立在|站在|留在|住在|行至)$/u;
function posedBy(id,place,cue,quote,knownPlaces){
 const signal=gesture[cue];
 if(!signal||!place?.name)return false;
 // Require the subject and action in the same sentence. Reject a visible
 // subject change before the cue as well as simple negation and intentions.
 for(const sentence of quote.split(/[。！？；\n]/u)){
  if(!sentence.includes(place.name))continue;
  const ordered=names(id).map(n=>[n,sentence.indexOf(n)]).filter(([,at])=>at>=0).sort((a,b)=>a[1]-b[1]);
  if(!ordered.length)continue;
  const [who,at]=ordered[0];
  const follows=sentence.slice(at+who.length);
  const action=follows.search(signal);
  if(action===-1)continue;
  const before=follows.slice(0,action);
  if(knownPlaces){
   // The place must already be established when the action occurs. A letter
   // sent to a room, a picture of a mandarin duck or someone else's book
   // cannot put a performer in that room.
   if(!subject(id,sentence,place.name)||uncertain.test(before)||negated.test(before))continue;
   const where=before.indexOf(place.name);
   const arrived=where>=0&&approach.test(before.slice(0,where));
   if(!arrived&&!sentence.slice(0,at).trim().startsWith(place.name))continue;
   if(knownPlaces.some(p=>p.id!==place.id&&before.includes(p.name)))continue;
   // A new clause can introduce an entirely different subject, including
   // someone outside the set of available actors. Permit only a direct
   // continuation of the same movement across that boundary.
   const intervening=where>=0?before.slice(where+place.name.length):before;
   if(/[，,]/.test(intervening)&&!/^(?:便|就|又|才|随即|于是|遂|忙|低头|轻轻|悄悄|转身|顺手|独自|静静|俯身|抬手|抬头|缓缓)*$/u.test(intervening.split(/[，,]/).at(-1).trim()))continue;
   if(/的[\u3400-\u9fff]{1,8}$|吩咐|叫|见她|让|请|嘱|命|听[说见]|看[着见]|有人|旁人|丫[头鬟]/u.test(before))continue;
  }
  if(/(?:不|并未|未曾|没有|无意|未|没|别|莫|不要|打算|原想|想要|准备|将要)(?:再|曾|能|肯|敢|想|去|动手|继续|亲自|把书)?$/u.test(before))continue;
  if(eligible.some(c=>c.id!==id&&named(c.id,before))||Object.values(leads).some(group=>group.some(n=>before.includes(n))))continue;
  return true;
 }
 return false;
}
function permitsEntry(card,entry){
 if(entry.trim().length<4)return false;
 if(card.id==='xiangling'||card.id==='liwan'){
  return illness.test(entry)&&(visiting.test(entry)||meeting.test(entry));
 }
 return visiting.test(entry);
}
// Keep the original structural contract for archived ledgers. Tightening new
// writing must not invalidate a whole journal (including unrelated branches).
export function checkRecordedAction(beat,narrative,places){
 const card=cardFor(beat?.id);
 if(!card||typeof narrative!=='string'||!string(beat.quote,160,4)||!narrative.includes(beat.quote)||!named(card.id,beat.quote))
  return 'quote must be a literal passage of the final narrative naming the selected person';
 if(!ensembleStates.includes(beat.state)||!ensembleCues.includes(beat.cue)||!string(beat.learned,80)||!string(beat.intention,80))
  return 'unknown action or invalid personal record';
 if(beat.state==='died'&&(beat.learned||beat.intention||beat.to!=='none'))return 'a deceased person cannot receive new knowledge, send a message or leave an intention';
 if(!string(beat.entry,100)||beat.entry&&(!narrative.includes(beat.entry)||!named(card.id,beat.entry)))
  return 'entry must name the person and occur in the narrative';
 if(card.eligibility==='restricted'&&!permitsEntry(card,beat.entry))return 'include a literal passage establishing the visit, and for 香菱 or 李纨 the current health and reason for meeting';
 if(beat.to!=='none'){
  const start=narrative.indexOf(beat.quote),end=start+beat.quote.length;
  if(!directSpeech(beat,places)||start!==narrative.lastIndexOf(beat.quote)||
    start>0&&!/[。！？；”」』\n]/u.test(narrative[start-1])||
    end<narrative.length&&!/[。！？；”」』\n]/u.test(beat.quote.at(-1))&&!/[。！？；”」』\n]/u.test(narrative[end]))
   return 'use one complete, unambiguous direct statement naming sender and recipient, or none';
 }
 if((beat.cue==='none')!==(beat.place==='none'))return 'the location and staged cue must be given together';
 if(beat.place!=='none'){
  const place=places.find(p=>p.id===beat.place);
  if(beat.state!=='active'||!posedBy(card.id,place,beat.cue,beat.quote)&&!addressedHere(beat,place,places))
    return 'a replay needs a living actor and the garden name and action in the quoted passage';
 }
}

const uncertain=/听说|据说|听闻|传言|传话|传闻|谣传|转述|转告|梦|想象|假如|假使|要是|倘|仿佛|好像|打算|回想|想起|忆起|回忆|原想|本想|若是|准备|将要|想要|无意|信上|信中|书中|写道|念道|说书|谣言|捏造|编的/;
const negated=/没|未|不|莫|别|岂|并非|无从/;
const boundary=/[。！？；\n]/u;
const lastClause=quote=>quote.trim().replace(/[。！？!?”」』]+$/u,'').split(boundary).at(-1).trim();
function subject(id,line,place=''){
 const sentence=line.trim();
 for(const name of names(id)){
  const at=sentence.indexOf(name);
  if(at===-1)continue;
  const lead=sentence.slice(0,at);
  if(!lead||/^(?:此时|这时|当下|只见|随后|原来|忽见|翌日|次日|次年|是日|转眼|一早|清早|傍晚|新春|暮秋|入冬|[，,])+$/u.test(lead)||
    place&&lead.startsWith(place)&&/^(?:里|内|中|外|门前|门口|廊下)?[，,\s]*$/u.test(lead.slice(place.length)))
   return sentence.slice(at+name.length);
 }
}

// "对黛玉说" names the object before the speech verb. Only the complete
// direct-address grammar can override the old subject-change check above.
function addressedHere(a,place,places){
 if(a.cue!=='talk'||!place||!directSpeech(a,places))return false;
 return subject(a.id,lastClause(a.quote))?.startsWith('在'+place.name);
}

export function recordedCue(a,narrative,places){
 const place=places.find(p=>p.id===a.place);
 if(!place||a.state!=='active'||narrative.indexOf(a.quote)===-1||narrative.indexOf(a.quote)!==narrative.lastIndexOf(a.quote))return false;
 const prefix=narrative.slice(0,narrative.indexOf(a.quote)).split(boundary).at(-1).trim();
 if(prefix&&!/[，,：:]$/u.test(prefix))return false;
 return !!(addressedHere(a,place,places)||posedBy(a.id,place,a.cue,a.quote,places));
}

export function inQuotation(before){
 let depth=0,ascii=false;
 for(const c of before){
  if('“「『‘'.includes(c))depth++;
  if('”」』’'.includes(c))depth--;
  if(c==='"')ascii=!ascii;
  if(depth<0)return true;
 }
 return ascii||depth!==0;
}

// A direct quote from the generated passage can itself be part of a
// reported story. A name and a message alone never override explicit
// absence, a failed delivery or a later clarification that it went unheard.
function contextIssue(a,narrative,places){
 const start=narrative.indexOf(a.quote);
 const end=start+a.quote.length;
 // A longer excerpt may start before the opening quotation mark.
 const offset=a.to==='none'?0:a.quote.lastIndexOf(lastClause(a.quote));
 const before=narrative.slice(0,start+offset),after=narrative.slice(end);
 const preceding=before.trimEnd().replace(/[。！？；”」』]+$/u,'').split(boundary).at(-1);
 const following=after.replace(/^[。！？；”」』\s]+/u,'').split(boundary,1)[0];
 if(start!==narrative.lastIndexOf(a.quote)||inQuotation(before)||/[：:]\s*$/u.test(before)||
    uncertain.test(preceding+following)||/昨日|从前|曾经|当年|恍惚/.test(preceding))return true;
 if(a.state!=='active'&&(
   start>0&&!boundary.test(narrative[start-1])||
   after&&!boundary.test(a.quote.at(-1))&&!boundary.test(after[0])||
   /[？?]/.test(a.quote)||/不实|误传|弄错|误会|并非|是假/.test(following)
 ))return true;
 if(a.state==='died'&&after.split(boundary).some(line=>named(a.id,line)&&/还活|仍然活|健在|尚在世|(?:未|不曾|没有)(?:死|去世|亡故|病逝)/.test(line)))return true;
 if(a.to==='none')return false;
 const namedLead=line=>leads[a.to].some(n=>line.includes(n));
 const denied=/(?:没|未|不|无|莫|难|哪|何|未曾|没有|不曾)(?:能|曾|肯|曾经)?(?:听|聞|闻|在场|在这|在此|在屋|说过|告诉)|听不|没能|不在|不曾|并非|只是猜|只是想|不见人|耳聋|聋了|睡着|睡熟|昏迷|隔门|隔帘|隔着|已走|离开|走了|出了门|醒来/;
 for(const nearby of [preceding,following]){
  if(denied.test(nearby)||namedLead(nearby)&&places.some(p=>p.id!==a.place&&a.place!=='none'&&nearby.includes(p.name)))return true;
 }
 return after.split(boundary).some(line=>namedLead(line)&&/(?:没|未|不|无|难)(?:有|曾|能|肯|法)?[听聞闻]|听不|听漏|听错|一无所知|毫不知情|全然不知/.test(line));
}

const status={
 died:/^(?:已|已然|竟|终于|终究|不幸|因病|于当夜|当夜|随后|次日|翌日|不久|安然)*(?:病逝|去世|辞世|过世|病故|离世|身故|死去|死了|亡故|咽了气|撒手人寰)$/u,
 left:/^(?:便|已|随即|随后|就|遂|终于|当日|起身|告辞|辞别|动身|悄悄)*(?:离府|离园|离京|离开(?:了)?(?:贾府|大观园|京城)?|出府|回家|返乡|辞行|告辞|远嫁|走了)$/u,
};
function witnessedEntry(a,narrative,returning){
 const start=narrative.indexOf(a.entry);
 if(!a.entry||start<0||start!==narrative.lastIndexOf(a.entry)||inQuotation(narrative.slice(0,start)))return false;
 const prefix=narrative.slice(0,start).split(boundary).at(-1).trim();
 if(prefix&&(!/[，,]$/.test(prefix)||uncertain.test(prefix)))return false;
 return a.entry.split(boundary).some(line=>{
  const tail=subject(a.id,line);
  if(!tail||uncertain.test(tail)||negated.test(tail))return false;
  const visit=returning?returned:visiting;
  const verb=tail.search(!returning&&!visit.test(tail)&&illness.test(tail)?meeting:visit);
  if(verb<0)return false;
  const before=tail.slice(0,verb);
  return !/命|叫|请|等|盼|说|劝|问|听|想|见|让|要|会|托|嘱/.test(before)&&
    !eligible.some(c=>c.id!==a.id&&named(c.id,before))&&!Object.values(leads).flat().some(n=>before.includes(n));
 });
}

export function checkAction(a,narrative,places){
 const structural=checkRecordedAction(a,narrative,places);
 if(structural)return structural;
 if(contextIssue(a,narrative,places))return 'use a unique, present action and an uncontradicted delivery, never reported or unheard speech';
 if(a.state!=='active'){
  const tail=subject(a.id,a.quote.replace(/[。！？；\s]+$/u,''));
  if(!tail||!status[a.state].test(tail))return 'use a short direct affirmative statement naming the person and their death or departure';
 }
 if(cardFor(a.id).eligibility==='restricted'&&!witnessedEntry(a,narrative,false))return 'the named guest must actually arrive or stay';
 if(a.cue==='none'&&a.to==='none'&&!a.quote.split(boundary).some(line=>subject(a.id,line)))
  return 'use the selected person as the subject of the quoted action';
 if(a.cue!=='none'&&!recordedCue(a,narrative,places))return 'begin the sentence with the actor, establish their current location before the gesture, or omit the shot';
}

export function ensembleIssues(result,payload){
 const focus=payload.ensemble?.focus;
 if(!focus||focus==='none'||!Array.isArray(result.ensembleActions))return [];
 const errors=[];
 for(const beat of result.ensembleActions.slice(0,1)){
  if(beat?.id!==focus){errors.push('must match the selected identity');continue;}
  const reason=checkAction(beat,result.narrative,payload.places);
  if(reason){errors.push(reason);continue;}
  const prior=payload.ensemble.people.find(r=>r.id===focus);
  if(prior?.state==='died')errors.push('deceased characters cannot return');
  if(prior?.state==='left'&&!witnessedEntry(beat,result.narrative,true))errors.push('a previous departure needs a new, explicit arrival');
  if(beat.to!=='none'&&(!Array.isArray(result.characterStates)||!result.characterStates.some(s=>s?.agent===beat.to&&s.alive)
    ||!Array.isArray(result.consequences)||!result.consequences.some(c=>c?.agent===beat.to&&directMessage(beat,c.fact,payload.places))))
   errors.push('quote the explicit direct handoff to a living lead and copy the exact message after their name into consequences.fact, or use none');
  if(beat.to!=='none'&&Array.isArray(result.consequences)){
   const message=directSpeech(beat,payload.places);
   if(message&&result.consequences.some(c=>c?.agent!==beat.to&&typeof c?.fact==='string'&&c.fact.includes(message)))
    errors.push('the same private message cannot be copied to other characters');
  }
  if(beat.to==='none'&&Array.isArray(result.consequences)){
   // A retry must not turn off the handoff while retaining a verbatim
   // consequence from that same unverified exchange.
   for(const to of Object.keys(leads)){
    const message=directSpeech({...beat,to},payload.places);
    if(message&&result.consequences.some(c=>typeof c?.fact==='string'&&c.fact.includes(message)))
     errors.push('an undeclared delivery cannot supply a personal consequence');
   }
  }
 }
 return errors.map(error=>'$.ensembleActions: '+error);
}

export function ensembleBrief(payload){
 const focus=payload.ensemble?.focus;
 if(!focus)return '';
 if(focus==='none')return 'ensemble.people 是本分支已经发生的个人经历，供剧情衔接。人物不知道别人的私事，去世者不能复活。';
 const card=cardFor(focus);
 if(!card)return '';
 return [
  '本段关注'+card.name+'。仅当符合前情时，给此人一次有动机、有后果的选择。第80回末资料仅为过去的依据，不能推定其当前所在、已知或来访。已演故事、记忆、分支变化优先。人物不得知道他人私聊、传闻真伪或未亲历的事。',
  '人物依据 '+JSON.stringify(card),
  'ensemble.people 是已发生的个人经历。只给当下真实发生的行动填 ensembleActions，缺少依据用空数组。最多一项，id 必须等于 focus。本人在场且存活用 active，离场用 left，已故用 died 并清空 learned、intention，死者不再行动。梦、回忆、他人代说不算本人到场。',
  'quote 必须连续照抄本段 narrative 的短句，包含人物姓名及本人的行动。entry 是交代来访、病况或归来的本段原句，须含姓名。此前离场须明确写归来。restricted 的湘云、宝琴须说明应邀、续住或同行，李纨、香菱须写当前病况及来访或相见缘由，缺依据不用此人。其他人可用空串。learned 写本人有依据的知情，intention 写本人尚未办的事，均可留空，承接此前仍有效的内容。',
  '仅当 quote 中连续写明本人告诉某位主角时填 to。传话必须是 quote 的最后一个完整句子，句首直接用“某人告诉凤姐，……”或“某人对宝玉说，……”。收件人的 consequences.fact 必须是逐字照抄的整条消息，至少四字。未说出口、假设或转述一律用 none。不能把同一消息分发给无关者。只有 quote 中同一句以本人为主语、写明园内地点全名且动作可见时，才填 place 和 cue 作回放，其他情况两项均写 none。此人的行动不能填入四人专用的 staging 或 characterStates。',
  '短引选正文中唯一、完整的叙述句，以姓名开头。镜头须先交代人在何处再作动作。离场、离世须由叙述者用简短的一句话明确交代谁离开或去世，不能依据传言或揣测。传话须当面说出且收件人听到，未听到的消息不得写入个人记忆。',
  '复核必须对照最终正文和前情检查进场、传话、动机与镜头。每个短引须在最终正文中逐字可查。剧情不支持时保留空数组，不能补造情节迁就镜头。'
 ].join('\n');
}
