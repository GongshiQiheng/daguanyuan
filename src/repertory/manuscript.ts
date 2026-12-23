import type {Performance} from './director';
import type {Contact} from './movement';
import {between,clamp,compose,ease,forward,mix,type XYZ} from './staging';

const blend=(a:XYZ,b:XYZ,t:number):XYZ=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const offset=([x,y,z]:XYZ,dx:number):XYZ=>[x+dx,y,z];
export const pagesRest:XYZ=[.169,.687,.146];
const held:XYZ=[.02,.845,.276];

// The discarded plain cloth is never carried into the flames. Keep it
// on the box ledge across cuts. The written cloth has a separate path.
export function oldClothAt(t:number){
  const lift=ease(t,.09,.177),lay=ease(t,.19,.289);
  const send=ease(t,.347,.587),receive=ease(t,.587,.734);
  const tremble=between(t,.702,.99,.077);
  const blank:XYZ=[.942-.094*lift+.28*lay,.94+.171*lift-.247*lay,.373-.025*lift+.044*lay];
  const point=blend(blend([.773,.934,.375],[.186,.938,.271],send),held,receive);
  point[1]+=.121*Math.sin(Math.PI*send)+.014*tremble*Math.sin(t*93);
  point[0]+=.012*tremble*Math.sin(t*109);
  const lid=ease(t,.011,.124);
  const corner:XYZ=[.772,.957+.219*Math.sin(lid*2.836),.496-.219*Math.cos(lid*2.836)];
  return {point,blank,corner,lid,strain:tremble*(.58+.41*Math.sin(t*51))};
}

export function burning(p:Performance,t:number){
  const b=p.beat.id;
  const releasing=b==='burn-cloth'||b==='burn-pages';
  const pages=b==='burn-pages'||b==='remains';
  if(b==='old-cloth')return {point:oldClothAt(t).point,releasing,pages,fall:0,ash:0};
  const fall=releasing?clamp((t-.379)/.173):0;
  const ash=b==='remains'?1:releasing?ease(t,.564,.93):0;
  const raised=pages?between(t,.011,.234,.086):0;
  const start=pages?blend(pagesRest,[.115,.995,.331],raised):held;
  const move=pages?ease(t,.239,.379):ease(t,.085,.379);
  const point=blend(start,[.321,.976,.361],move);
  point[0]+=.176*fall;
  point[1]+=.097*Math.sin(Math.PI*move)-.553*fall*fall;
  point[2]+=.285*fall;
  return {point,releasing,pages,fall,ash};
}
// Only a burnt fragment survives. It stays in the coals until the hand
// reaches it. Release into the air before the shoe meets it twice.
export function rescueAt(t:number){
  const lift=ease(t,.325,.488),toss=ease(t,.447,.574);
  const fall=clamp((t-.574)/.134);
  const point:XYZ=[.56+.071*lift+.082*toss+.152*fall,
    .431+.325*lift-.028*toss-.715*fall*fall,.649+.045*lift+.152*toss+.231*fall];
  const tableFall=clamp((t-.103)/.14);
  const table:XYZ=[1.526+.32*(1-ease(t,0,.103)),.936-.11*ease(t,0,.103)-.497*tableFall**2,1.054];
  const grip:XYZ=[table[0]-.225,table[1],table[2]-.141];
  const stamp=between(t,.721,.812,.043)+between(t,.818,.916,.049);
  return {point,table,grip,fall,stamp,lift,
    grasp:ease(t,.14,.305)*(1-ease(t,.574,.689)),
    out:ease(t,.812,.927)};
}


export function manuscriptMark(p:Performance,id:string,t:number){
  const b=p.beat.id;
  if(id==='zijuan'){
    const close=b==='old-cloth'?ease(t,.524,.935):1;
    return forward(-.816+.267*close,.162,1.828,0,-.31,.201);
  }
  if(id==='daiyu'){
    const turn=b==='old-cloth'?1-ease(t,.38,.689):b==='remains'?0:between(t,.181,.959,.211);
    return forward(-.103,-.046,.014,0,.143+.383*turn,.246+.16*ease(t,.354,.61));
  }
  if(id==='xueyan'&&b==='old-cloth'){
    const offer=ease(t,.305,.555),exit=ease(t,.741,.991);
    // Step around the back of the linen box on the way to fetch the table.
    return forward(.801-.386*offer+.964*exit,.134+.063*offer+.023*exit-.17*ease(t,.741,.818),
      .211-1.432*offer+2.381*exit,.428*between(t,.317,.534,.076)+.756*between(t,.741,1),-.06,.181);
  }
  if(id==='xueyan'&&b==='remains'){
    const advance=ease(t,.548,.791),enter=1-ease(t,0,.195);
    return forward(.941+.732*enter+.023*advance,.647+.328*advance,-1.42+.478*advance,
      .922*between(t,-.084,.18,.075)+.409*between(t,.528,.753,.066),.041,.276+.274*advance);
  }
}

export function manuscriptContacts(p:Performance,id:string,t:number):Contact[]{
  const result:Contact[]=[];
  const hold=(side:Contact['side'],point:XYZ,weight=1,curl=.58)=>{
    if(weight>0)result.push({side,point,weight,curl});
  };
  const b=p.beat.id;
  if(id==='xueyan'&&b==='old-cloth'){
    const {blank,point,corner}=oldClothAt(t);
    hold('left',corner,1-ease(t,.066,.135),.449);
    hold('right',offset(blank,.026),between(t,.019,.377,.067));
    const withdraw=ease(t,.591,.675);
    hold('left',blend(offset(point,.066),[.342,.819,.272],withdraw),
      between(t,.26,.822,.084),mix(.58,.218,withdraw));
  }
  if(id==='daiyu'){
    // Take the palm from its resting place to the cloth and back above
    // the stand. Each instant has just one target per hand.
    const rest:XYZ=[.026,.869,.185];
    const offer=(target:XYZ,k:number)=>hold('right',blend(rest,target,k),1,mix(.183,.58,k));
    const {point}=burning(p,b==='old-cloth'?t:Math.min(t,.379));
    if(b==='old-cloth'){
      const {strain}=oldClothAt(t);
      offer(offset(point,-.044+.128*ease(t,.558,.695)+.016*strain),ease(t,.393,.577));
      hold('left',offset(point,-.087-.018*strain),ease(t,.587,.714));
    }else if(b==='remains'){
      hold('right',rest,1,.183);
    }else{
      const shift=b==='burn-cloth'?1-ease(t,.079,.289):0;
      const grasp=offset(point,.084*shift);
      if(b==='burn-pages')grasp[1]+=.023*(1-ease(grasp[1],.688,.757));
      offer(grasp,1-ease(t,.379,.558));
      if(b==='burn-cloth')hold('left',offset(point,-.087),1-ease(t,.113,.218));
    }
  }
  if(id==='zijuan'){
    const attend=b==='old-cloth'?ease(t,.652,.954):1;
    const reach=b==='burn-pages'?between(t,.236,.784,.151):0;
    hold('right',[-.239,.934,-.081],attend,.316);
    hold('left',[-.312+.202*reach,.833+.112*reach,.062+.208*reach],attend,.274);
  }
  if(id==='xueyan'&&b==='remains'){
    const r=rescueAt(t);
    // Clear the rim before dipping to the fragment. The free hand draws
    // back towards her own sleeve as soon as she lets the table go.
    const over=between(t,.138,.305,.071);
    const target:XYZ=[r.point[0]+.025*over,r.point[1]+.145*over,r.point[2]];
    hold('left',t>.574?rescueAt(.574).point:target,r.grasp,.847);
    hold('right',t>.103?rescueAt(.103).grip:r.grip,1-ease(t,.103,.187),.73);
    hold('right',[.83,.526,.884],between(t,.14,.583,.085),.231);
  }
  return result;
}

export function manuscriptFrame(b:string,t:number,wide:boolean){
  if(wide)return compose([.456,1.452,4.293],[.313,.781,.445],34);
  if(b==='remains'){
    const near=ease(t,.073,.297),follow=ease(t,.548,.772);
    return compose([.262+.561*near-.488*follow,1.32-.289*follow,3.976-1.607*near-.076*follow],
      [.786-.166*near+.21*follow,.886-.29*near-.41*follow,.527+.116*near+.371*follow],32);
  }
  if(b==='old-cloth'){
    const take=ease(t,.276,.702),close=between(t,.586,.994,.165);
    return compose([.927-.612*take,1.418-.126*take,2.534+.52*take-1.767*close],
      [.637-.539*take,.971-.071*close,.199+.054*close],32);
  }
  const paper=between(t,.058,.989,.225);
  const follow=between(t,.331,.941,.209);
  return compose([.369+.249*paper,1.397+.084*paper,3.69-1.513*paper],
    [-.143+.222*paper+.337*follow,.888+.048*paper-.511*follow,.152+.122*paper+.333*follow],33);
}
