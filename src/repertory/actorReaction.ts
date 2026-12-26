import {MathUtils} from 'three';
import {needlePause} from './actorNeedle';
import type {Performance} from './stagePlan';
import type {Rig} from './rig';
import {between,ease} from './staging';

type Mood={smile:number;surprise:number;sorrow:number};
type Delivery={brow:number;blink:number};

// The same words land differently on the speaker and the listener. Eye
// movement leads the turn, then settles when the new object is in view.
// All cues are absolute. Pausing, scrubbing back, changing side or swapping
// in a detailed face needs no state from the preceding frame.
export function actorReaction(rig:Rig,p:Performance,id:string,t:number,still:boolean,mood:Mood,face:Delivery){
  const b=p.beat.id,daiyu=id==='daiyu',qingwen=id==='qingwen';
  let tilt=0,nod=0,yaw=0,down=0,across=0,blink=0,brow=0;
  // A scored blink lasts about 210 ms even across cuts of unequal length.
  const close=(at:number)=>{
    if(still)return 0;
    const seconds=(t-at)*p.beat.durationMs*.001;
    return ease(seconds,-.085,-.01)*(1-ease(seconds,.017,.128));
  };
  switch(p.scene.id){
    case 'original80.026.closed-door':{
      if(daiyu){
        if(b==='call-1'){
          const ring=between(t,.052,.659,.127);
          down=.227*ring-.052*between(t,.696,.942);
          nod=.173*between(t,.093,.734,.14);
          across=.135*between(t,.654,.899,.092);
          tilt=.066*ease(t,.661,.926);
          brow=.48*between(t,.639,.993,.135);
          blink=close(.683);
        }else if(b==='reply-2'){
          const lowered=ease(t,.355,.753);
          down=.192*lowered-.08*between(t,.032,.324);
          yaw=.083*between(t,.117,.487);
          tilt=-.078*lowered;
          blink=close(.421);
        }else if(b==='laughter'){
          const hear=between(t,.02,.442,.122);
          nod=-.092*hear;
          yaw=.161*hear;
          across=.163*between(t,0,.356,.08);
          down=.121*ease(t,.424,.685);
          mood.surprise=.303*hear;
          mood.sorrow=.215+.327*ease(t,.136,.451);
          blink=close(.311);
        }else if(b==='if-stay'){
          brow=.54*between(t,.275,.803);
          down=.151*(1-ease(t,.233,.397));
          nod=-.044*between(t,.508,.911);
          tilt=.077*ease(t,.356,.653);
          blink=close(.245);
        }else if(b==='if-face'){
          const relief=ease(t,.367,.837);
          down=.126*(1-relief);
          tilt=.073*relief;
          mood.sorrow=.44*(1-relief);
          mood.smile=.251*relief;
          blink=close(.535);
        }else if(b==='call-2'){
          across=.129*between(t,.124,.705);
          brow=.53*between(t,.222,.873);
        }
      }else if(qingwen){
        if(b==='call-2'){
          // Resist the second call. The look towards the door is brief.
          const listen=between(t,.072,.771,.18);
          across=-.178*between(t,.021,.636,.088);
          yaw=-.162*listen;
          nod=-.07*ease(t,.318,.713);
          down=.066*listen;
          mood.sorrow=.071+.136*listen;
          brow=.498*between(t,.134,.861,.147)+.281*ease(t,.764,.977);
          blink=close(.744);
        }else if(b==='if-voice'||b==='if-listen'){
          const hurry=b==='if-listen';
          const settle=ease(t,.44,.85);
          tilt=(hurry?-.082:.143)*settle;
          yaw=-.095*between(t,.091,.638,.189);
          down=hurry?.234*settle:.041*settle;
          nod=hurry?.158*settle:-.051*settle;
          brow=.543*between(t,.047,.953,.208);
          blink=close(.172);
        }else if(b==='if-own'){
          down=.241*ease(t,.321,.493);
          across=-.133*between(t,.19,.594);
          tilt=-.086*ease(t,.412,.798);
          blink=close(.383);
        }else if(b==='if-unbolt'){
          down=.22*between(t,0,.547,.086);
          mood.sorrow=.08;
          mood.smile=.157*ease(t,.529,.826);
          blink=close(.458);
        }else if(b==='if-face'){
          down=.146*ease(t,.318,.536);
          tilt=-.05*between(t,.107,.793);
          blink=close(.387);
        }
      }
      break;
    }
    case 'original80.027.farewell':{
      // Baoyu and Xiren watch their departing guest. Only Daiyu watches
      // the closing of the gate from outside.
      if(daiyu){
        down=.166*ease(t,.826,.949);
        nod=.139*ease(t,.866,1);
        yaw=.187*between(t,.4,.866);
        mood.sorrow=.21+.32*ease(t,.571,.911);
        blink=close(.846);
      }else if(id==='baoyu'||id==='xiren'){
        yaw=-.37*ease(t,.25,.787);
        across=-.167*ease(t,.207,.53);
        mood.smile=.212*(1-ease(t,.39,.787));
      }else return;
      break;
    }
    case 'original80.027.butterflies':
      if(id==='baochai'){
        if(b==='hear'){
          const heard=between(t,.112,.961,.241);
          across=.188*between(t,.062,.676,.086)-.084*ease(t,.658,.902);
          yaw=.142*heard;
          tilt=-.098*heard;
          nod=-.093*heard;
          brow=.346*between(t,.231,.886);
          mood.smile=.266*(1-ease(t,.068,.208));
          mood.surprise=.428*between(t,.077,.894,.153);
          blink=close(.678);
        }else if(b==='if-back'){
          down=.103*between(t,.102,.424);
          across=.181*between(t,.208,.554);
          brow=.613*between(t,.206,.583);
          blink=close(.245);
        }else if(b==='if-hail'){
          nod=.064*between(t,.174,.431);
          tilt=.073*between(t,.393,.858);
          mood.smile=.464*ease(t,.183,.434);
          blink=close(.312);
        }else if(b==='pretend'){
          across=-.133*between(t,.078,.465);
          brow=.319*between(t,.091,.617);
        }else return;
      }else if((id==='xiaohong'||id==='zhuier')&&(b==='if-wonder'||b==='if-pause'||b==='open')){
        const first=id==='xiaohong';
        across=(first?-.161:.171)*between(t,first?.097:.271,.874);
        brow=.421*between(t,first?.162:.304,.923);
        blink=close(first?.226:.356);
      }else return;
      break;
    case 'original80.034.railing':
      if(!qingwen)return;
      brow=.477*between(t,.211,.884);
      nod=.075*between(t,.523,.789);
      blink=close(.39);
      break;
    case 'original80.034.revisit':
      if(b==='deliver'){
        // Follow the two real corners with the existing gaze solver.
        // Let the realisation come after the grip has changed hands.
        if(daiyu){
          const understand=ease(t,.487,.828);
          mood.sorrow=.404-.238*understand;
          mood.smile=.347*understand;
          brow=.57*between(t,.103,.611);
          blink=close(.592);
        }else{
          mood.sorrow=.068;
          mood.surprise=.217*ease(t,.621,.912);
          brow=.568*between(t,.367,.997);
          blink=close(.775);
        }
      }else if(b==='inscribe'){
        const pause=close(4/11)+close(8/11);
        blink=Math.min(1,pause);
        mood.smile=.246*(1-ease(t,.06,.413));
        mood.sorrow=.121+.406*ease(t,.187,.826);
      }else if(b==='if-message-ask'||b==='if-message-care'||b==='if-message-last'){
        const hesitate=b==='if-message-care',leave=b==='if-message-last';
        if(daiyu){
          down=.181*(leave?ease(t,.295,.67):between(t,.214,.862,.226));
          tilt=-.06*between(t,.381,.828);
          blink=close(hesitate?.49:.376);
        }else{
          brow=(leave?.341:.519)*between(t,.094,.694);
          if(leave)nod=.084*between(t,.648,.928,.125);
          blink=close(leave?.604:.266);
        }
      }else if(b==='if-linen-pick'||b==='if-linen-new'||b==='if-linen-correct'){
        const asked=b==='if-linen-pick';
        brow=.477*between(t,asked===daiyu?.055:.287,.74);
        if(daiyu){
          down=.223*(1-ease(t,asked?.156:.321,asked?.353:.622));
          blink=close(asked?.214:.507);
        }
      }
      break;
    case 'original80.037.poetry-club':
      if(b==='transcribe'&&id==='baoyu'){
        down=.169*between(t,.163,.762);
        brow=.573*between(t,.189,.92);
        mood.smile=.093;
        blink=close(.578);
      }else if(b==='finish'&&daiyu){
        mood.smile=.433*(1-ease(t,.134,.394))+.267*ease(t,.781,.959);
        blink=close(.279);
      }else if(b.startsWith('if-rhyme-')||b.startsWith('if-quatrain')){
        const asking=b==='if-rhyme-loan'||b==='if-quatrain';
        const count=b==='if-rhyme-find'||b==='if-quatrain-pay';
        const speaker=p.visible[0].id===id;
        brow=(asking||!count?.437:.126)*between(t,speaker?.05:.348,.891);
        tilt=(id==='baoyu'?.046:-.073)*between(t,speaker?.114:.327,.874);
        down=count&&id==='baoyu'?.174*ease(t,.462,.714):0;
        blink=close(speaker?.261:.484);
      }else return;
      break;
    case 'original80.052.revisit':
      if(qingwen){
        if(b==='inspect'){
          mood.sorrow=.134+.176*between(t,.465,.883);
          brow=.541*between(t,.374,.793);
          blink=close(.592);
        }else if(b==='thread'){
          const dizzy=between(t,.173,.541,.144);
          mood.sorrow=.134+.358*dizzy;
          blink=.858*dizzy+.129*close(.365);
          brow=.421*ease(t,.548,.752);
        }else if(b==='stitch'){
          const pause=needlePause(t);
          mood.sorrow=.183+.138*pause+.163*ease(t,.421,.913);
          blink=Math.max(.643*pause,close(.371),close(.573));
          brow=.341*between(t,.107,.676,.172);
        }else if(b==='finish'){
          const weary=ease(t,.865,.994);
          mood.smile=.173*between(t,.719,.952,.1);
          mood.sorrow=.266+.214*weary;
          blink=Math.max(close(.622),.889*weary);
        }
      }else if(id==='baoyu'||id==='sheyue'){
        const worry=id==='baoyu';
        brow=.413*between(t,worry?.22:.387,.807);
        down=.107*between(t,.175,.806);
        blink=close(worry?.43:.637);
        if(b==='finish')mood.smile=(worry?.388:.249)*ease(t,.732,.931);
      }else return;
      break;
    case 'thread.074.witness':{
      const listening=p.beat.actors.find(a=>a.id===id)?.cue==='listen';
      const object=b==='box'||b==='cup'||b==='shoes',glance=between(t,.025,.952,.18);
      const relax=b.startsWith('promise-saw')?ease(t,.424,.941):0;
      // Both follow the object first, only then look up at each other.
      const side=b==='shoes'?-.94:b==='cup'?.83:.26;
      blink=close(qingwen?.524:.313);
      tilt=(qingwen?-.057:.061)*between(t,.39,.954,.18);
      across=object?.143*glance*side:qingwen?-.053:.045;
      yaw=object?.188*glance*side:0;
      down=object?.221*glance:.092*between(t,.278,.651);
      nod=object?.11*glance:listening?.081*between(t,.539,.935,.15):0;
      if(qingwen){
        brow=.352*between(t,.173,.802,.184);
        mood.sorrow=.267+(.157-.275*relax)*glance;
        mood.smile=.196*relax;
        if(b==='promise-guess-2')yaw+=.158*Math.sin(15*t)*between(t,.155,.619,.161);
      }
      break;
    }
    case 'original80.074.search-chest':
      if(!qingwen||b!=='empty')return;
      // Break eye contact with the falling clothes and hold the search
      // party's gaze. Less grief at the instant of the throw than after.
      mood.sorrow=.236+.247*ease(t,.641,.879);
      brow=.532*between(t,.169,.537,.081);
      blink=close(.539);
      tilt=-.082*between(t,.528,.814);
      yaw=.212*ease(t,.648,.856);
      down=-.132*ease(t,.588,.822);
      across=.156*ease(t,.577,.733);
      break;
    default:return;
  }
  face.brow=Math.max(face.brow,brow);
  face.blink=Math.max(face.blink,blink);
  if(!rig.head)return;
  rig.head.rotation.x+=nod;
  rig.head.rotation.y+=yaw;
  rig.head.rotation.z+=tilt;
  for(const eye of [rig.leftEye,rig.rightEye])if(eye){
    eye.rotation.x=MathUtils.clamp(eye.rotation.x+down,-.136,.287);
    eye.rotation.y=MathUtils.clamp(eye.rotation.y+across,-.205,.205);
  }
}
