import {titleStroke,titleShot} from './studyVisitsPen';
import {chestTipping} from './chestMotion';
export {chestTipping,toss} from './chestMotion';
import {altMood} from './alternateMoves';
import {seatDrop} from './indoorPose';
import {hurledStone,moonPoem,stonePickup,throwingHand} from './craneFlight';
import * as THREE from 'three';
import {actorMark, between, clamp, ease, mix, type Performance, type XYZ} from './director';
import {bedSeat, inSedan, lyingDown, tracing, writingAtDesk} from './blocking';
import {sceneCode} from './staging';
import {carryFolds,deliverShot,grip,layFolds,poemShot,railingShot} from './oldKerchiefs';
import {silkBrush} from './actorInscription';
import type {RepertoryActor} from './data';

const held = (f:number) => Math.sin(Math.PI*clamp(f));
export {seatDrop};

export function emotions(p:Performance,a:RepertoryActor,t:number){
  const imagined=altMood(p,a,t);
  if(imagined)return imagined;
  const b=p.beat.id,s=p.scene.id;
  const mood={smile:0,sorrow:0,surprise:0};
  if(s==='original80.076.miaoyu-arrives'){
    if(b==='voice')mood.surprise=.784*between(t,a.id==='daiyu'?.134:.069,.91,.136);
    else mood.smile=(a.id==='miaoyu'?.276:.193)*between(t,b==='appear'?.564:.116,.94,.187);
    return mood;
  }
  if(s==='garden.morning'){
    if(b==='listen'){
      mood.surprise=.39*between(t,.127,.55,.16);
      mood.smile=.355*ease(t,.574,.853);
    }
    if(b==='leaf')mood.smile=.226-.14*ease(t,.08,.45)+.391*ease(t,.61,.829)-.162*ease(t,.884,1);
    return mood;
  }
  if(s==='cheng120.113.entrust'){
    mood.sorrow=a.id==='wangxifeng'?.53:b==='answer'?.133:.371;
    if(b==='answer'&&a.id==='liulaolao')mood.smile=.21*ease(t,.216,.651);
  }else if(s==='cheng120.092.school-leave'){
    if(a.id==='baoyu'){
      mood.sorrow=b==='study'?.477:b==='ask'?.286:0;
      mood.surprise=b==='word'?.702*ease(t,.228,.619):0;
      mood.smile=b==='joy'?.892:b==='tease'?.496:0;
    }else if(a.id==='sheyue')mood.smile=b==='tease'?.785:.334;
    else if(b==='tease')mood.surprise=.586*ease(t,.376,.647);
  }else if(s==='original80.078.flower-spirit'){
    mood.sorrow=b==='point'?.316*(1-ease(t,.058,.381)):.409;
    if(b==='point')mood.smile=.64*ease(t,.212,.529);
  }else if(s==='original80.078.requiem'||s==='original80.078.revisit'){
    if(b==='moment')mood.surprise=.782*ease(t,.455,.741);
    mood.sorrow=b==='moment'?.481*(1-ease(t,.421,.728)):.54;
  }else if(s==='original80.079.revisit'){
    mood.smile=a.id==='daiyu'?.553:.332*ease(t,.41,.783);
    if(a.id==='baoyu'&&b==='reveal')mood.surprise=.746*(1-ease(t,.168,.564));
  }else if(p.id==='original80.001.revisit/no-news')mood.sorrow=.151+.478*ease(t,.176,.721);
  else if(s==='original80.006.into-town')mood.surprise=b==='dust'?.627*between(t,0,.25,.094):0;
  else if(s==='original80.079.match')mood.sorrow=a.id==='baoyu'?.48:.164;
  else if(s==='original80.066.revisit'){
    mood.surprise=b==='moment'?.729*between(t,.195,.568,.138):0;
    mood.sorrow=b==='dream'?.517:.226;
  }else if(s==='original80.023.moving-in'){
    if(b==='choose'&&a.id==='daiyu')mood.smile=.306+.22*held(t);
    if(b==='agree'&&a.id==='baoyu')mood.smile=.774*between(t,.14,.967,.134);
  }else if(s.endsWith('066.swords')&&a.id==='yousanjie')mood.smile=.55*ease(t,.612,.799);
  else if(s.endsWith('074.pouch')) {
    if(a.id==='wangfuren')mood.sorrow=.566;
    else mood.surprise=.76*ease(t,.686,.859);
  }else if(s.endsWith('035.revisit')||s.endsWith('025.lamp'))mood.surprise=.689*between(t,.38,.976,.124);
  else if(s.endsWith('009.revisit'))mood.surprise=.768*between(t,.253,.912,.123);
  else if(s.endsWith('012.revisit'))mood.surprise=.797*between(t,.181,.659,.173);
  else if(s.endsWith('045.revisit'))mood.smile=a.id==='baoyu'?.641*ease(t,.76,.921):.382*(1-ease(t,.117,.357));
  else if(s.endsWith('045.swallows')&&b==='confide'&&a.id==='daiyu')mood.sorrow=.378*between(t,.065,.976,.19);
  else if(s.endsWith('087.revisit')&&a.id==='miaoyu')mood.surprise=.768*between(t,.397,.856,.112);
  else if(s.endsWith('003.revisit')){
    if(b==='laughter'&&a.id==='daiyu')mood.surprise=.612*ease(t,.268,.653);
    if(b==='enter')mood.smile=a.id==='daiyu'?.15:.573;
    if(b==='tears')mood.sorrow=.551*ease(t,.43,.627);
    if(b==='smile'){
      const smile=ease(t,.138,.321);
      mood.smile=(a.id==='wangxifeng'?.873:.278)*smile;
      mood.sorrow=.47*(1-smile);
    }
  } else if(s.endsWith('003.first-meeting')){
    if(b==='familiar'||b==='return')mood.smile=a.id==='baoyu'?.647:.256;
    if(b==='crown'&&a.id==='daiyu')mood.surprise=.495*between(t,.211,.961);
    if(b==='throw-jade'){
      if(a.id==='baoyu')mood.sorrow=.52*ease(t,.036,.33);
      else mood.surprise=.73*ease(t,.27,.45);
    }
    if(b==='soothe')mood.sorrow=a.id==='baoyu'?.59-.317*ease(t):.16;
  } else if(s.endsWith('007.forgotten')){
    if(b==='compare'&&a.id==='xiangling')mood.smile=.504;
    if(b==='forget')mood.sorrow=.24+.176*ease(t);
  } else if(s.endsWith('019.revisit')){
    mood.smile=(a.id==='baoyu'?.36:.82)*ease(t,.217,.738);
  } else if(s.endsWith('030.revisit')||s.endsWith('036.revisit')){
    mood.sorrow=a.id==='lingguan'?.426:.177;
    if(b==='rain')mood.surprise=.737*between(t,.358,.871);
  } else if(s.endsWith('097.veil')){
    mood.surprise=a.id==='baoyu'&&b==='unveil'?.716*ease(t,.403,.759):0;
  } else if(s.endsWith('120.revisit')){
    mood.sorrow=a.id==='jiazheng'?.533*ease(t,.278,.677):.28;
    if(b==='recognize')mood.smile=a.id==='baoyu'?.204:0;
  } else if(lyingDown(p,a.id)||['052.revisit','069.revisit','077.revisit','082.revisit','097.revisit','098.revisit','113.revisit'].includes(sceneCode(p.scene))){
    mood.sorrow=.381+.136*held(t);
  } else if(s.endsWith('closed-door')){
    if(b==='if-voice'||b==='if-listen')mood.surprise=.56*between(t,.038,.729,.218);
    else if(b==='if-own'||b==='if-stay')mood.sorrow=.415*ease(t,.177,.647);
    else if(b==='if-face')mood.smile=(a.id==='qingwen'?.316:.207)*ease(t,.311,.716);
    else if(a.id==='qingwen')mood.sorrow=.31+.12*ease(t);
    else if(b==='reply-2'){mood.surprise=.73*between(t,0,.58);mood.sorrow=.74*ease(t,.47,.98)}
    else if(b==='laughter')mood.sorrow=.64+.26*ease(t,.11,.64);
    else mood.surprise=.25*ease(t,.55,.91);
  } else if (s.endsWith('granny-banquet')){
    if(b==='pause')mood.surprise=a.id==='liulaolao'?.09:.65*ease(t,.58,.98);
    else if(b==='laugh')mood.smile=(a.id==='wangxifeng'?.34:.97)*ease(t,.02,.24);
    else mood.smile=.39+.17*held(t);
  } else if (s.endsWith('butterflies')){
    if(b==='chase')mood.smile=.44;
    if(b==='pretend')mood.smile=a.id==='baochai'?.45:0;
    if(b==='hear'||b==='believe')mood.surprise=.67*ease(t,.03,.54);
  } else if (s.endsWith('learn-poetry') || s.endsWith('rhyme')){
    mood.smile=(b==='mishear'?.19:.30)+.15*held(t);
    if(b==='review'&&a.id==='xiangling')mood.surprise=.51*ease(t,.4,.87);
  } else if(s.endsWith('read-west')) {
    mood.smile=b==='tease'&&a.id==='daiyu'?.63*ease(t,.49,.87):.21;
  } else if (s.endsWith('burial')||s.endsWith('opera')||s.endsWith('tanchun-protest')) {
    mood.sorrow=.34+.22*ease(t,.22,.69);
  } else if (s.endsWith('search-chest')&&b==='empty'){
    if(a.id==='qingwen')mood.sorrow=.54;
    else mood.surprise=.78*ease(t,.36,.54);
  } else if(s.endsWith('031.revisit')){
    mood.smile=a.id==='sheyue'?.17:.38+.36*ease(t,.285,.69);
  } else if(s.endsWith('029.revisit')||s.endsWith('034.revisit')||s.endsWith('043.revisit')||s.endsWith('114.revisit')){
    mood.sorrow=.41+.16*held(t);
  } else if(s.endsWith('speak')||b==='slip'&&a.id==='liulaolao')mood.surprise=.73*between(t,.24,.79);
  else if(s.endsWith('057.revisit')&&a.id==='baoyu'){
    mood.smile=b==='test'?.44*(1-ease(t,.43,.68)):0;
    mood.surprise=b==='test'?.53*ease(t,.52,.81):.38;
  } else if (s.endsWith('poetry-club')||s.endsWith('moon-poem')) mood.smile=.25;
  switch(p.id){
    case 'original80.033.summons/moment':
      if(a.id==='baoyu')mood.surprise=.899*between(t,.376,.827,.113);
      break;
    case 'original80.058.revisit/moment':mood.sorrow=a.id==='ouguan'?.56:.226;break;
    case 'original80.065.revisit/moment':mood.smile=.478*ease(t,.208,.676);break;
    case 'original80.067.questioning/moment':
      if(a.id==='xinger')mood.surprise=.827*between(t,.217,.691,.106);
      break;
    case 'original80.074.search-ruhua/moment':
    case 'original80.074.confirmation/moment':mood.sorrow=a.id==='ruhua'?.253+.324*ease(t,.356,.783):.163;break;
    case 'cheng120.081.revisit/moment':
      if(a.id==='baoyu')mood.smile=.894;
      else mood.surprise=.815*between(t,.274,.672,.065);
      break;
    case 'cheng120.081.revisit/repay':mood.smile=a.id==='baoyu'?.841:.47;break;
    case 'cheng120.081.revisit/catch':mood.smile=.647*ease(t,.466,.883);break;
    case 'cheng120.089.revisit/moment':mood.sorrow=a.id==='baoyu'?.559*ease(t,.166,.37):0;break;
    case 'cheng120.096.revisit/moment':
      mood.surprise=a.id==='daiyu'?.816*between(t,.293,.723,.109):0;
      mood.sorrow=a.id==='daiyu'?.512*ease(t,.376,.665):.495;break;
    case 'cheng120.101.revisit/moment':mood.surprise=a.id==='wangxifeng'?.852*between(t,.069,.853,.122):.287;break;
    case 'cheng120.105.revisit/moment':mood.surprise=a.id==='xiping'?0:.64*ease(t,.217,.564);break;
    case 'cheng120.108.revisit/moment':mood.sorrow=a.id==='baoyu'?.191+.42*ease(t,.219,.585):.217;break;
    case 'cheng120.115.revisit/moment':mood.smile=a.id==='baoyu'?.476*(1-ease(t,.296,.568)):.179;break;
  }
  return mood;
}

/** Fold a copy of the skirt/leg geometry about the knee. The loaded glTF
 * remains pristine for a later standing shot. Ankles stay on the floor and
 * the waist follows the seated pelvis, with a continuous front drape. */
export function drapeSeated(model: THREE.Object3D,id:string,drop=seatDrop){
  model.updateMatrixWorld(true);
  const copies: THREE.BufferGeometry[]=[];
  const local=new THREE.Vector3(),world=new THREE.Vector3();
  const seated=drop===seatDrop;
  const fitted=seated&&!!model.getObjectByName(id+'_ming_11_front');
  const scale=model.getObjectByName(id+'_body')?.getWorldScale(world).y??1;
  const bend=Math.max(.501,.536*scale);
  // The two satin bands occupy separate UV islands in the standing
  // garment. Some of their mobile edges span the entire bend of the knee.
  // Split only those long edges and share the midpoint on both sides.
  // Other panels, the source GLB and the material count stay unchanged.
  function divideBands(g:THREE.BufferGeometry,band:(i:number)=>boolean){
    const index=g.index;
    if(!index)return;
    const position=g.getAttribute('position');
    const split:Array<[number,number]>=[],middle=new Map<number,number>(),triangles:number[]=[];
    const height=Array.from({length:position.count},(_,i)=>position.getY(i));
    function add(a:number,b:number,c:number){
      const d=Math.abs(height[a]-height[b]),e=Math.abs(height[b]-height[c]),f=Math.abs(height[c]-height[a]);
      if(Math.max(d,e,f)<.065||Math.max(height[a],height[b],height[c])<.30){
        triangles.push(a,b,c);return;
      }
      if(e>d&&e>=f)[a,b,c]=[b,c,a];
      else if(f>d)[a,b,c]=[c,a,b];
      const key=Math.min(a,b)*0x100000000+Math.max(a,b);
      let mid=middle.get(key);
      if(mid===undefined){
        mid=height.length;middle.set(key,mid);
        height.push((height[a]+height[b])*.5);split.push([a,b]);
      }
      add(a,mid,c);add(mid,b,c);
    }
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
      if(band(a))add(a,b,c);
      else triangles.push(a,b,c);
    }
    if(!split.length)return;
    for(const [name,attr] of Object.entries(g.attributes)){
      const n=attr.itemSize;
      const src=new Float32Array(height.length*n);
      src.set(attr.array);
      let out=attr.count*n;
      for(const [a,b] of split)for(let k=0;k<n;k++)src[out++]=(src[a*n+k]+src[b*n+k])*.5;
      g.setAttribute(name,new THREE.BufferAttribute(src,n));
    }
    g.setIndex(triangles);
  }
  model.traverse(o=>{
    if(!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || o.morphTargetInfluences) return;
    let parent:THREE.Object3D|null=o;
    // The fitted lining shares its draw with the upper jacket. It must
    // bend with the skirt or its bottom stays 24 cm below the floor.
    let lower=fitted&&o.name===id+'_body_Woven_silk';
    while(parent&&parent!==model){
      if(['skirt','leftLeg','rightLeg'].some(part=>parent!.name===id+'_'+part)||parent.name.startsWith(id+'_ming_')){lower=true;break}
      parent=parent.parent;
    }
    if(!lower)return;
    const g:THREE.BufferGeometry=o.geometry.clone();
    let uv=g.getAttribute('uv');
    const ribbonMesh=o.name===id+'_ming_11_front';
    const mixedMesh=o.name===id+'_ming_11_front1'&&!!uv;
    const band=(i:number)=>ribbonMesh||(mixedMesh&&uv.getX(i)<.18&&uv.getY(i)<.02);
    if(seated&&(ribbonMesh||mixedMesh)){
      divideBands(g,band);
      uv=g.getAttribute('uv');
    }
    const points=g.getAttribute('position');
    const feet=o.parent?.name===id+'_leftLeg'||o.parent?.name===id+'_rightLeg';
    const inverse=o.matrixWorld.clone().invert();
    for(let i=0;i<points.count;i++){
      local.fromBufferAttribute(points,i);
      world.copy(local).applyMatrix4(o.matrixWorld);
      if(!seated){
        const k=1-ease(world.y,.392,.88);
        const front=ease(world.z,-.16,.057);
        world.y+=drop*k;
        world.z+=(drop/seatDrop)*k*(.136+.196*front);
      }else if(feet){
        // Translate the shoe as a rigid object. The old front-to-back
        // weighting stretched the heel and sole by up to 10 cm.
        world.y+=drop;
        world.z+=.317*scale;
      }else{
        // The slope of the drape follows the derivative of smoothstep.
        // Turn the thickness of the pleats and satin along its normal:
        // vertical on the lap, forward on the hanging panel.
        const h=world.y,z=world.z;
        const u=clamp(1+(h-.891*scale)/bend),k=1-ease(u);
        const dz=(.108+.204*ease(z/scale,-.163,.03))*scale;
        const q=6*u*(1-u)/bend;
        const tangent=1-drop*q,slope=dz*q;
        const inv=1/Math.hypot(tangent,slope);
        const dy=slope*inv,nz=tangent*inv;
        const spread=ease(z/scale,.030,.095)*Math.max(-.036,Math.min(.049,z-.108*scale));
        const lift=band(i)?(1-ease(h/scale,.724,.828))*(.004+.003*dy):0;
        world.y+=drop*k+dy*(spread+lift);
        world.z+=dz*k+(nz-1)*spread+nz*lift;
      }
      local.copy(world).applyMatrix4(inverse);
      points.setXYZ(i,local.x,local.y,local.z);
    }
    points.needsUpdate=true;
    if(!seated||!feet)g.computeVertexNormals();
    g.computeBoundingSphere();g.computeBoundingBox();
    copies.push(g);o.geometry=g;
  });
  return ()=>copies.forEach(g=>g.dispose());
}

export function crease(t:number){
  // A single handkerchief is carried from one wrist to the other.
  const out=ease(t,.12,.43),away=ease(t,.62,.90);
  return {owner:t<.53?'jiayun':'zhuier',
    position:[-.36*(1-out)+.35*away, .87+.134*(out-away),.103+.104*(out-away)] as XYZ,
    giver:between(t,.02,.76,.16), receiver:between(t,.29,.995,.153)};
}

export function brushTip(p:Performance,t:number):XYZ {
  if(p.id===poemShot)return silkBrush(t).tip;
  if(p.id===titleShot)return titleStroke(p,t);
  const z=p.set==='snow'?.92:p.set==='bridge'?.84:.748;
  const handwriting=t*11;
  return [.197-.018*Math.floor(handwriting/4)+.008*Math.sin(t*168),.782+.006*Math.max(0,Math.sin(t*112)),
    z-.076+.043*(handwriting%4)+.005*Math.cos(t*171)];
}

export function brushHold(p:Performance,t:number):XYZ {
  if(p.id===poemShot)return silkBrush(t).hold;
  const [x,y,z]=brushTip(p,t);
  const d=.11;
  return [x+d*Math.sin(.176),y+d*Math.cos(.176)*Math.cos(.036),z+d*Math.cos(.176)*Math.sin(.036)];
}


export function chestLid(t:number) {
  // Lift the loose cover with both hands, then set its far end down first.
  const shift=ease(t,.33,.685),lift=ease(t,.139,.324);
  const lower=ease(t,.623,.865),flat=ease(t,.865,.967);
  return {x:-1.181*shift,y:.609+.226*lift-.607*lower-.166*flat,
    z:.712+.034*lift+.046*shift,tilt:.30*ease(t,.51,.825)*(1-flat)};
}
// Chapter 74 has Qingwen seize the bottom with both hands. The cedar
// plinth runs from .012 to .228 m, with its nearest face at z=.417.
export function chestBase(x:number,t:number):XYZ{
  const {angle,lift,depth}=chestTipping(t);
  // These are palm centres. Leave room for the closing fingertips, then
  // roll the wrists around the lower corner as the plinth turns upright.
  const roll=ease(t,.286,.436);
  const y=-.302-.055*roll;
  const z=-.353+.024*roll-.017*roll*(1-roll)+(x<0?.004:0)*ease(t,.396,.444);
  return [x,.37+lift+y*Math.cos(angle)-z*Math.sin(angle),.712+depth+y*Math.sin(angle)+z*Math.cos(angle)];
}
export function eggAt(t:number):XYZ{
  const drop=clamp((t-.512)/.239);
  const z= .72-.031*Math.sin(t*7)+.60*ease(t,.22,.60)+.11*drop;
  return [.18+.22*ease(t,.41,.68),.92+.16*ease(t,.18,.46)-1.05*drop*drop+
    .071*between(t,.751,.9,.071),z];
}

export function incenseLeft(score:Performance,t:number) {
  const index=['timer','transcribe','first-drafts','finish','judge'].indexOf(score.beat.id);
  if(index<0)return 1;
  const remaining=[1,.38,.25,.13,.025,.025];
  return mix(remaining[index],remaining[index+1],ease(t));
}

export type Part='left'|'right';
export type Contact={side:Part;point:XYZ;weight:number;curl?:number};
export const readOnStone=(p:Performance,a:RepertoryActor)=>a.id==='baoyu'&&p.scene.id.endsWith('read-west')&&p.beat.id==='read';
export const sits=(p:Performance,a:RepertoryActor)=>!lyingDown(p,a.id)&&(bedSeat(p,a.id)||p.scene.id==='cheng120.113.entrust'&&a.id==='liulaolao'||p.id==='original80.039.revisit/story'||a.cue==='sit'||sceneCode(p.scene)==='103.revisit'&&a.id==='zhenshiyin'||sceneCode(p.scene)==='087.revisit'&&a.id==='baoyu'||readOnStone(p,a)||
  p.id==='garden.morning/leaf'||a.id==='jiamu'&&p.scene.chapter===3&&!['throw-jade','soothe'].includes(p.beat.id));
export function foldedLegs(p:Performance,a:RepertoryActor){
  if(inSedan(p))return .138;
  if(lyingDown(p,a.id))return 0;
  if(tracing(p)&&a.id==='lingguan')return .475;
  if(sits(p,a))return seatDrop;
  if(a.cue==='write'&&writingAtDesk(p)){
    if(a.id==='jiazheng'||a.id==='jiayucun')return .088;
    return .041;
  }
  return 0;
}

export function holdsVolume(p:Performance,a:RepertoryActor){
  if(p.scene.id==='original80.014.revisit')return false;
  if(['pass','sing','share','teach'].includes(p.beat.id))return false;
  return a.cue==='read'||(p.beat.id==='return'&&a.id==='xiangling');
}

/** One physical object crosses between actors. The two contact intervals
 * overlap while the receiver takes its weight. The mesh is never duplicated. */
export function handover(p:Performance,t:number){
  const b=p.beat.id;
  if(!['share','teach','deliver','pass'].includes(b))return null;
  const book=b==='share'||b==='teach';
  const giver=b==='share'?'baoyu':b==='teach'?'zijuan':b==='pass'?'miaoyu':'qingwen';
  const receiver=b==='teach'?'xiangling':'daiyu';
  const handed=b==='pass'?-1:1;
  const from=p.visible.find(a=>a.id===giver),to=p.visible.find(a=>a.id===receiver);
  if(!from||!to)return null;
  const send=actorMark(p,from,t),accept=actorMark(p,to,t);
  if(p.id===deliverShot){
    const folds=layFolds(send,t);
    return {...folds,book,handed,giver,receiver,owner:t<.46?giver:receiver,
      sending:1-ease(t,.668,.802),taking:ease(t,.138,.346)};
  }
  // Keep the volume relative to Zijuan during the approach. Both hands
  // support the same edge at different depths, so the arms do not cross.
  const u=ease(t,b==='teach'?.212:.08,.428),v=ease(t,.543,.811);
  const center=b==='teach'?.462:b==='pass'?-.449:0;
  const approach=book?.351:.299;
  const x=mix(mix(send.x+approach*Math.sin(send.yaw),center,u),accept.x+approach*Math.sin(accept.yaw),v);
  const y=(book?1.058:1.031)+.049*(u-v)+.008*Math.sin(t*13);
  const z=mix(mix(send.z+approach*Math.cos(send.yaw),.206,u),accept.z+approach*Math.cos(accept.yaw),v);
  return {book,handed,giver,receiver,owner:t<.46?giver:receiver,
    position:[x,y,z] as XYZ,tilt:book?-.11-.205*v:.14,
    sending:1-ease(t,.528,.681),taking:ease(t,.138,.346)};
}
export function fanTear(p:Performance,t:number){
  const second=p.beat.id==='another';
  const start=second?.52:.34;
  const send=.53*ease(t,.008,start-.172)+.47*ease(t,start-.131,start-.017);
  const grip=ease(t,start-.205,start-.021);
  const rip=ease(t,start,start+.158);
  const sag=ease(t,start+.125,start+.255);
  const x=-.261+.518*send+.061*grip;
  const y=1.062+.051*grip-.041*sag;
  const z=.178+.121*grip;
  return {start,send,grip,rip,sag,x,y,z};
}
/** The palm and paper use the same sector pivot after the pleats separate. */
export function fanSector(fan:ReturnType<typeof fanTear>,t:number,index:number){
  const {start,x,y,z,rip,sag}=fan;
  const drop=clamp((t-start-.153)/.158);
  if(!index)return {position:[x,mix(y,.026,drop*drop),z+.403*drop] as XYZ,
    rotation:[-1.51*drop,drop*3.1,0] as XYZ};
  return {position:[x+index*rip*.067,y+.028*rip-.019*sag,z] as XYZ,
    rotation:[-.16*rip,-.054*index*rip,-index*.47*rip] as XYZ};
}
function fanGrip(fan:ReturnType<typeof fanTear>,t:number,index:number,angle:number,radius:number):XYZ{
  const {position,rotation}=fanSector(fan,t,index);
  return new THREE.Vector3(radius*Math.sin(angle),radius*Math.cos(angle)-.075,.004)
    .applyEuler(new THREE.Euler(...rotation)).add(new THREE.Vector3(...position)).toArray();
}
export function jadeKnot(t:number){
  const take=ease(t,.01,.24),cut=ease(t,.404,.577),drop=clamp((t-.565)/.255);
  const jewel:XYZ=[-.407+.292*take,1.163-.098*take,.247+.093*take];
  const tassel:XYZ=[jewel[0]-.16*drop,.885-.801*drop*drop,jewel[2]+.16*drop];
  return {jewel,cut,tassel,drop,take,scissors:.052+.255*(1-clamp(Math.sin((t-.345)*Math.PI*12.9)))};
}
export function flowerLot(p:Performance,t:number){
  const drawing=p.beat.id==='draw',moving=p.beat.id==='return';
  const take=ease(t,.14,.57), toss=ease(t,.391,.714);
  const x=drawing?-.291-.114*take:moving?.355-.881*toss:.392;
  const y=drawing?.916+.273*take:moving?1.066+.203*held(toss):1.135;
  return {point:[x,y,drawing?.405-.117*take:.32] as XYZ, yaw:drawing?-.29:moving?.36-1.36*toss:.46, turn:moving?-1.46*toss:-.16};
}
export {hurledStone};

export function skirtPosition(t:number){
  const k=ease(t,.22,.615);
  return {x:mix(-.385,.383,k),y:1.037+.066*Math.sin(k*Math.PI),z:.265+.051*k};
}

export function contacts(p:Performance,id:string,t:number,waterY?:number){
  const contacts:Contact[]=[];
  const hold=(side:Part,point:XYZ,weight=1,curl=.68)=>{if(weight>0)contacts.push({side,point,weight,curl})};
  const b=p.beat.id;
  if(p.id===railingShot&&id==='qingwen'){
    const parcel=carryFolds(actorMark(p,p.visible.find(a=>a.id===id)!,t),t);
    hold('right',grip(parcel,1,.0098),1,.52);
    hold('left',grip(parcel,-1,-.001+.002*ease(t,.411,.555)),1,.47);
  }
  if(p.scene.id.endsWith('062.skirt')){
    const k=ease(t,.22,.615),{x,y,z}=skirtPosition(t);
    if(id==='xiren')hold('right',[x-.12,y-.006,z],1-ease(k,.58,.871),.58);
    if(id==='xiangling')hold('left',[x+.129,y-.006,z],ease(k,.071,.415),.58);
  }
  if(p.scene.id.endsWith('search-chest')){
    if(b==='open'&&id==='xiren'){
      const {x,y,z,tilt}=chestLid(t);
      for(const s of [-1,1])hold(s===1?'right':'left',
        [x+s*.365*Math.cos(tilt),y+.036+s*.365*Math.sin(tilt),z-.262],between(t,.0,.812,.124),.78);
    }
    if(b==='empty'&&id==='qingwen')for(const s of [-1,1]){
      const point=chestBase(.35*s,t),release=ease(t,.495,.57);
      point[1]+=.366*(1-ease(t,.006,.055))+.046*release;
      point[2]-=.235*release;
      hold(s===1?'right':'left',point,ease(t,0,.055)*(1-ease(t,.538,.624)),.82-.71*release);
    }
  }
  const transfer=handover(p,t);
  if(transfer&&'lower' in transfer){
    if(id===transfer.giver){
      hold('right',grip(transfer,-1,.003-.014*ease(t,.6,.702)),transfer.sending,.54-.32*ease(t,.592,.76));
      hold('left',grip(transfer,.38,.0283-.016*ease(t,.07,.136)),1-ease(t,.07,.27),.39);
    }else if(id===transfer.receiver){
      hold('left',grip(transfer,1,-.026*(1-ease(t,.318,.346))-.017*ease(t,.612,.711)),transfer.taking,.54-.28*ease(t,.61,.785));
    }
    return contacts;
  }
  if(transfer&&(id===transfer.giver||id===transfer.receiver)){
    const [x,y,z]=transfer.position;
    const h=transfer.handed;
    const size=transfer.book?.139:.099;
    const sender=id===transfer.giver;
    const active=sender?transfer.sending:transfer.taking;
    const side:Part=h*(sender?1:-1)>0?'right':'left';
    const sign=sender?-h:h;
    const grip=(end:number):XYZ=>{
      // Use the tilted underside of the same volume or folded paper at
      // both ends. A fixed world height leaves the nearer wrist in midair.
      const height=transfer.book?-.01:sign*.006-.004;
      const depth=end*(transfer.book?.084:.047);
      const c=Math.cos(transfer.tilt),s=Math.sin(transfer.tilt);
      return [x+sign*size,y+height*c-depth*s,z+height*s+depth*c];
    };
    hold(side,grip(-1),active);
    // The supporting hand lets go before the receiver reaches across.
    const weight=sender?1-ease(t,.07,.27):ease(t,.512,.694);
    hold(side==='right'?'left':'right',grip(1),weight);
  }
  if(p.scene.id.endsWith('031.revisit')&&(b==='tear'||b==='another')){
    const fan=fanTear(p,t),{start,grip}=fan;
    if(id==='baoyu')hold('right',fanGrip(fan,t,-1,-1.02,.162),1-ease(t,start-.137,start-.061));
    if(id==='qingwen'){
      hold('left',fanGrip(fan,t,-1,-.471-.301*grip,.135),ease(t,.014,start-.145),.93);
      hold('right',fanGrip(fan,t,1,.785,.145),grip,.94);
    }
  }
  if(p.scene.id.endsWith('029.revisit')&&b==='cut'){
    const {jewel,take}=jadeKnot(t);
    if(id==='xiren')hold('right',[jewel[0]-.036,jewel[1],jewel[2]],1-take);
    if(id==='daiyu'){
      hold('left',[jewel[0],jewel[1]+.036,jewel[2]],ease(t,.018,.144),.92);
      hold('right',[.085,.994,.393],between(t,.145,.899,.191),.78);
    }
  }
  if(p.scene.id.endsWith('flower-lots')){
    const {point,yaw,turn}=flowerLot(p,t);
    if(id==='baochai'&&b==='draw'){
      const reach=ease(t,.011,.184);
      // Unfold the wrist outwards before reaching down past the other hand.
      hold('right',[point[0],point[1],point[2]+.065*Math.sin(Math.PI*reach)],reach);
    }
    if(id==='baoyu'&&b==='sing')hold('left',point);
    if(b==='return'){
      if(id==='baoyu')hold('left',point,1-ease(t,.18,.296));
      if(id==='xiangyun'){
        // Sweep around Baoyu's hand before grasping the upper half of
        // the slip. Keep the fingers below the painted peony.
        const grip=new THREE.Vector3(0,.086,0).applyEuler(new THREE.Euler(.08,yaw,turn));
        grip.x-=.169*Math.sin(Math.PI*ease(t,0,.10));
        hold('right',grip.add(new THREE.Vector3(...point)).toArray(),between(t,0,.483,.10));
      }
      if(id==='baochai')hold('right',point,ease(t,.54,.718));
    }
  }
  if(p.scene.id===moonPoem&&b==='water'&&id==='xiangyun'){
    const point=throwingHand(t,waterY);
    point[1]+=.269*(1-ease(t,.133,stonePickup));
    hold('right',point,ease(t,.113,stonePickup)*(1-ease(t,.533,.657)),.95);
  }
  if(b==='protest'&&id==='tanchun'){
    const swing=ease(t,.55,.665);
    hold('right',[.212+.175*swing,1.207+.213*swing,.362-.206*swing],between(t,.399,.803,.142),.0);
  }
  return contacts;
}
