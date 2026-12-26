import {between,ease} from './staging';

// Performance notes belong to the staged line, not the source edition.
// A reused camera angle can now hold a pause or a different response.
type Note='doubt'|'retort'|'apology'|'alarm'|'conceal'|'ask'|'soften'|'sorrow'|'grief'|'appeal'|'tease'|'avert';
const notes:Record<string,Note>={
  door:'retort',sleep:'retort',again:'alarm',identity:'doubt',answer:'conceal',refuse:'retort',
  'ask-name':'ask',lift:'alarm',outside:'doubt','outside-answer':'sorrow','outside-ask':'ask',
  own:'apology',light:'soften',threshold:'avert',shade:'sorrow',weigh:'grief',nod:'soften',
  message:'avert',delivered:'apology',farewell:'soften',flutter:'tease',found:'doubt',heard:'alarm',
  'voice-test':'doubt',warn:'alarm',window:'conceal',feint:'conceal','ask-girls':'ask','give-name':'soften',
  gift:'tease',vow:'ask','window-sound':'alarm',see:'doubt',fear:'alarm',turned:'retort',
  knows:'conceal',step:'doubt',sign:'avert','guess-step':'conceal',lost:'sorrow',passed:'doubt',
  peace:'ask',listen:'alarm',who:'doubt','verse-first':'sorrow',bundle:'sorrow',hillside:'grief',
  last:'grief',reply:'appeal','who-else':'doubt','answer-hill':'sorrow','found-hill':'soften',
  'gift-hill':'appeal',away:'avert',pledge:'appeal',one:'retort',two:'ask',hurt:'sorrow',explain:'appeal',
  yesterday:'ask',vex:'alarm',smile:'soften',tease:'tease',retell:'sorrow','not-name':'retort',
  forgive:'soften',tell:'apology',short:'tease',both:'soften',later:'soften',return:'soften',
  'again-shut':'doubt','again-ask':'apology','again-open':'soften','reply-shut':'ask',
  'reply-ask':'apology','reply-open':'tease','reply-daiyu':'soften','return-name':'doubt',
  'return-hail':'soften','reply-hail':'tease','return-wait':'avert','return-speak':'soften',
};

export function lineActing(key:string|undefined,id:string,speaker:string|null|undefined,t:number){
  let note=key?notes[key]:undefined;
  // Reactions lag the speaker. When a girl challenges her companion,
  // the companion's expression should be distinct from her own.
  const other=!!speaker&&speaker!==id;
  if(other&&note)note=note==='ask'||note==='alarm'?'doubt':note==='apology'||note==='appeal'?'soften':
    note==='tease'?'avert':note==='retort'?'alarm':note==='avert'?'sorrow':note;
  if(key==='tease'&&id==='baoyu')note='doubt';
  if(key==='hurt'&&id==='daiyu')note='avert';
  const u=other?Math.max(0,(t-.142)/.858):t;
  const accent=between(u,.075,.861,.233);
  const enter=ease(u,.138,.763);
  const nod=between(u,.223,.627,.141)-.49*between(u,.628,.91,.124);
  const sign=id==='daiyu'||id==='xiaohong'||id==='baochai'?1:-1;
  let smile=0,sorrow=0,surprise=0,brow=0,blink=0;
  let turn=0,tilt=0,pitch=0,down=0,glance=0,accentScale=1;
  switch(note){
    case 'doubt':
      brow=.417*accent;tilt=.067*accent;down=.041*nod;
      glance=.091*between(u,.059,.395,.11);accentScale=.53;
      break;
    case 'retort':
      brow=.271*accent;pitch=-.069*accent+.051*nod;turn=.088*enter;
      smile=.048*accent;accentScale=.59;
      break;
    case 'apology':
      sorrow=.292*accent;pitch=.114*nod+.062*enter;down=.096*accent;
      tilt=-.037*enter;accentScale=.41;
      break;
    case 'alarm':
      surprise=.638*between(u,.019,.693,.172);brow=.21*accent;
      pitch=-.077*accent;turn=-.095*nod;glance=-.108*between(u,.01,.462,.092);
      break;
    case 'conceal':
      glance=.111*between(u,.023,.36,.075)-.097*between(u,.37,.72,.105);
      turn=-.151*between(u,.296,.882,.22);down=.074*enter;
      tilt=.031*accent;accentScale=.28;
      break;
    case 'ask':
      brow=.496*accent;tilt=.058*accent;pitch=-.05*nod;
      surprise=.264*accent;accentScale=.82;
      break;
    case 'soften':
      smile=(other?.405:.654)*ease(u,.117,.677);
      pitch=.049*nod;tilt=-.042*enter;down=.085*between(u,.259,.747,.162);
      accentScale=.36;
      break;
    case 'sorrow':
      sorrow=.241+.386*enter;down=.116*enter;pitch=.094*enter;
      turn=-.128*enter;accentScale=.246;
      break;
    case 'grief':
      sorrow=.519+.298*enter;blink=.691*between(u,.583,1.146,.204);
      down=.121*enter;pitch=.144*enter;tilt=.063*accent;accentScale=.185;
      break;
    case 'appeal':
      sorrow=.357*accent;pitch=.083*nod;tilt=.036*accent;
      brow=.182*accent;accentScale=1.21;
      break;
    case 'tease':
      smile=.45*accent+.39*enter;tilt=.075*nod;brow=.316*accent;
      turn=.16*between(u,.218,.902,.226);glance=-.095*accent;accentScale=.48;
      break;
    case 'avert':
      turn=-.223*enter;down=.123*enter;glance=-.103*between(u,.047,.563,.119);
      pitch=.084*enter;tilt=-.037*accent;accentScale=.159;
  }
  return {smile,sorrow,surprise,brow,blink,turn:sign*turn,tilt:sign*tilt,pitch,down,glance:sign*glance,accentScale};
}

export function listenAtLatch(line:string|undefined){
  return line!=='identity'&&line!=='answer';
}
