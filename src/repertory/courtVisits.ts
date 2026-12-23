import {Vector3,type Group} from 'three';
import type {RepertoryActor} from './data';
import type {Performance} from './director';
import {morph,reach,type Rig} from './rig';
import {between,compose,ease,forward,type Frame,type Lens,type PoseMark} from './staging';
import {fishingAct,fishingFrame,fishingMark} from './fishing';

// Wall, window and eaves are reused sets. The position of an actor in
// one of these shots makes no claim about the location on the garden map.
// The two groups only become visible on the reaction cut, including
// when scrubbing back and forth across the same fraction of the shot.
export const afterTrip=.486,afterTears=.594;
export const knocks=[.335,.408,.489];
export const tapAt=(t:number)=>Math.max(...knocks.map(at=>between(t,at-.039,at+.027,.024)));

export function visitMark(p:Performance,a:RepertoryActor,t:number):PoseMark|undefined{
  const id=a.id;
  switch(p.id){
    case 'original80.016.revisit/moment':{
      const bow=between(t,.457,.98,.151);
      if(id==='xiashouzhong')return forward(-.123,-.272,-.531+.953*ease(t,.512,.86),0,-.263*between(t,.176,.54),.063);
      const left=id==='jiazheng';
      return forward(left?-.973:.873,.227,left?1.537:-1.591,0,left?.29:-.227,.024+bow*(left?.307:.179));
    }
    case 'original80.033.summons/moment':{
      const caught=ease(t,.372,.517),answer=ease(t,.69,.82);
      if(id==='changshi')return forward(-.973,.168,1.081+.24*caught,0,.217*between(t,.117,.804),.152*between(t,.28,.491,.088));
      if(id==='jiazheng')return forward(.078,-.602,-.327+.636*caught,0,-.401+.786*caught,-.056+.161*caught);
      return forward(.849+.098*caught,.209,-1.178+.601*caught-.489*answer,0,
        -.24+.098*caught,.128-.218*caught+.321*ease(t,.533,.724)-.155*answer);
    }
    case 'original80.034.railing/moment':{
      const seen=ease(t,.148,.386);
      if(id==='chunxian')return forward(-.557,.727,2.874-1.736*seen,0,-.213+.325*seen,
        .291*(1-seen)+.106*between(t,.592,.911));
      const arrive=ease(t,.031,.547);
      return forward(1.353-.798*arrive,1.152-.133*arrive,-1.666+.373*arrive-.686*ease(t,.704,.9),
        between(t,.031,.547),-.14,.061+.158*between(t,.654,.924,.127));
    }
    case 'original80.055.revisit/moment':
      if(id==='tanchun')return forward(.032,.041,-.132-.45*ease(t,.406,.658),0,-.073);
      if(id==='liwan')return forward(-.744,.086,1.128,0,.147,.084+.237*ease(t,.441,.689));
      return forward(.94,-.037,-.965,0,-.238,.176);
    case 'original80.064.offer/moment':
      return id==='youlaoniang'?forward(-.524,.103,.976,0,.323,.095*between(t,.328,.751)):
        forward(.551,.104,-1.025,0,-.223,.107+.224*between(t,.577,.874,.133));
    case 'original80.065.revisit/moment':{
      const other=ease(t,.392,.667);
      if(id==='xinger')return forward(.02,-.453,-.494+.956*other,0,-.338+.576*other,.08);
      return id==='youerjie'?forward(-.874,.009,1.173,0,.364,.127*(1-other)):
        forward(.871,.044,-1.217,0,-.302,-.058+.08*other);
    }
    case 'original80.067.questioning/moment':{
      const turn=ease(t,.097,.321),drop=ease(t,.374,.551);
      if(id==='wangxifeng')return forward(-.317,-.082,-.468+1.363*turn,0,-.262+.478*turn,.09+.411*drop);
      if(id==='wangr')return forward(-1.231,-.44,.837,0,.291,.162+.132*drop);
      return forward(.941,.313,-1.626,0,-.152,.102+.079*turn+.09*drop);
    }
    case 'original80.074.search-ruhua/moment':
      if(id==='ruhua')return forward(-.864,.057,.864,0,.138,.284-.103*between(t,.174,.663));
      if(id==='xichun')return forward(-.066,-.372,-.459,0,-.367+.754*ease(t,.581,.798),.135);
      return forward(.916,.096,-1.106,0,-.234,.186-.137*ease(t,.295,.538));
    case 'original80.074.confirmation/moment':{
      const deny=ease(t,.401,.619),entreat=ease(t,.628,.798);
      if(id==='xichun')return forward(-.837,-.129,1.162-.779*deny,0,.177-.676*deny,.085+.209*entreat);
      if(id==='youshi')return forward(.976,-.372,-1.021,0,-.31+.327*entreat,.093+.321*entreat);
      return forward(.205,.449,-1.724-.289*entreat,0,-.198,-.087-.135*entreat);
    }
    case 'cheng120.096.revisit/moment':{
      const shock=ease(t,.293,.392),turn=ease(t,.503,.738);
      if(id==='daiyu')return forward(-.437-.858*turn,.113+.472*turn,1.152-2.243*turn,
        between(t,.543,.753,.072),.155-.337*shock+.838*ease(t,.736,.911),.162-.248*shock+.219*turn);
      const follow=ease(t,.604,.826);
      return forward(.588-.947*follow,.042+.137*follow,-.751-.524*follow,
        between(t,.587,.842,.092),-.284,.272-.13*ease(t,.109,.427));
    }
    case 'cheng120.101.revisit/moment':{
      // The apparition has no actor. The maids only enter her sight after the stumble.
      const help=ease(t,.538,.833);
      if(id==='wangxifeng')return forward(-.029,.099,-1.326+1.881*ease(t,.158,.338)-1.026*ease(t,.556,.779),
        0,-.281+.539*between(t,.304,.626),.008+.274*ease(t,.29,.43)-.183*help);
      if(id==='xiaohong')return forward(-1.266+.633*help,.697-.435*help,1.815-.743*help,
        between(t,.523,.836,.094),.214,.32-.149*help);
      const step=ease(t,.587,.934);
      return forward(1.239-.468*step,.71-.594*step,-1.873+.748*step,between(t,.582,.946),-.197,.311-.162*step);
    }
    case 'cheng120.105.revisit/moment':{
      const order=ease(t,.122,.443),shock=ease(t,.344,.63);
      if(id==='xiping')return forward(.077,-.289,-.816+1.427*order,0,-.117+.275*order,.018);
      return forward(id==='jiashe'?-1.007:1.006,.035,id==='jiashe'?1.172:-1.112,0,id==='jiashe'?.258:-.239,.076+.184*shock);
    }
    case 'cheng120.108.revisit/moment':{
      const turn=ease(t,.151,.422),weep=ease(t,.521,.746);
      if(id==='baoyu')return forward(-.693,1.185,2.838-1.812*turn-.549*weep,0,-.214+.297*turn,
        .063-.139*turn+.497*weep);
      if(id==='xiren'){
        const see=ease(t,.697,.948);
        return forward(.222,1.182,-1.119+.766*see,0,-.298+.937*see,.018+.126*weep);
      }
      const here=ease(t,.607,.921);
      return forward(1.533-.465*here,1.423-.518*here,-1.712+.535*here,between(t,.59,.946),-.216,.092);
    }
    case 'cheng120.111.revisit/moment':{
      const warn=ease(t,.094,.317);
      if(id==='baoyong')return forward(-.873,.854,.858+.366*warn,0,.283,.083);
      if(id==='daopo')return forward(.217,.596,-1.609-1.108*warn+.429*ease(t,.51,.697),0,
        -.181-.193*warn,.148);
      const step=ease(t,.61,.949);
      return forward(1.006+.482*step,1.233+.927*step,-1.428+1.873*ease(t,.504,.699),
        between(t,.592,.954,.106),-.276+.356*step,.134);
    }
    case 'cheng120.115.revisit/moment':{
      const regret=ease(t,.541,.813);
      if(id==='baoyu')return forward(-.584,.003,1.052-.437*regret,0,.236-.558*regret,
        .051+.156*regret-.137*between(t,.837,1,.083));
      if(id==='zhenbaoyu')return forward(.576,-.024,-1.087,0,-.276,.048+.095*between(t,.211,.6));
      return id==='jiahuan'?forward(1.331,-.905,-.554,0,-.078,-.064):
        forward(-1.317,-.908,.607,0,.163,-.074);
    }
  }
  if(p.scene.id==='cheng120.081.revisit')return fishingMark(p,a,t);
}

export function visitFrame(p:Performance,t:number,lens:Lens,aspect:number):Frame|undefined{
  if(p.scene.id==='cheng120.081.revisit')return fishingFrame(p,t,lens,aspect);
  if(lens==='portrait')return;
  const wide=lens==='wide';
  switch(p.id){
    case 'original80.034.railing/moment':{
      if(wide)return compose([-.171,1.586,4.173],[.208,1.004,.767],39);
      const talk=ease(t,.188,.497);
      return compose([.164-.38*t,1.477,3.962-.279*talk],[.246-.355*talk,1.291,.904],33-2*talk);
    }
    case 'original80.067.questioning/moment':{
      if(wide)return compose([.236,1.447,4.537],[.004,.862,.021],35);
      const kneel=ease(t,.254,.531);
      return compose([.224+.169*kneel,1.46-.398*kneel,3.729-.216*kneel],
        [.008+.418*kneel,1.178-.51*kneel,.155],33-.84*kneel);
    }
    case 'original80.074.confirmation/moment':{
      const beg=wide?0:ease(t,.545,.816);
      return compose([.059-.271*beg,1.47-.35*beg,(wide?4.675:3.835)-.229*beg],
        [.064-.305*beg,wide?.916:1.155-.268*beg,.004+.298*beg],wide?35:32);
    }
    case 'cheng120.096.revisit/moment':{
      const walk=ease(t,.454,.816);
      if(wide)return compose([.368,1.536,4.441],[-.316,.906,.245],38);
      const linger=between(t,.17,.576,.171);
      return compose([.14-.66*walk,1.41,3.151-.793*linger+.57*walk],
        [.056-.912*walk-.39*linger,1.262+.113*linger,.135+.217*walk],31);
    }
    case 'cheng120.101.revisit/moment':{
      if(t<afterTrip){
        if(wide)return compose([-.431,1.508,3.55],[-.061,.901,.153],36);
        const fall=ease(t,.256,.419);
        return compose([-.391,1.501-.387*fall,2.25+.547*fall],
          [-.162,1.373-.754*fall,.119+.154*fall],32);
      }
      const rise=ease(t,.644,.865),approach=ease(t,.542,.941);
      if(wide)return compose([.105,1.78,4.718],[0,.877,.091],37);
      return compose([.456-.366*approach,1.453+.153*rise,4.731-.913*approach],
        [.034,.787+.365*rise,.277-.129*rise],35-1.5*rise);
    }
    case 'cheng120.108.revisit/moment':{
      if(t<afterTears){
        if(wide)return compose([-.231,1.613,4.242],[-.248,1.021,1.12],37);
        const listen=ease(t,.145,.459);
        return compose([-.138-.23*t,1.528,3.986-.628*listen],[-.249-.033*listen,1.309+.029*listen,1.11],32);
      }
      const arrive=ease(t,.608,.92);
      if(wide)return compose([.461,1.674,4.891],[.427,1.022,1.066],37);
      return compose([.468-.639*arrive,1.536,4.509-.638*arrive],[.346-.26*arrive,1.239,1.11],34);
    }
    case 'cheng120.111.revisit/moment':{
      if(wide)return compose([.582,1.666,4.915],[.268,.963,.801],40);
      // From outside to just inside the opening, on the reaction cut.
      if(t>.805)return compose([-.29,1.508,-1.762],[1.238,1.346,1.59],34);
      const tap=between(t,.197,.662,.12);
      return compose([-.522-.678*tap+.675*ease(t,.562,.799),1.427,4.181-1.472*tap],
        [.187,1.225-.03*tap,.814-.391*tap],33);
    }
    case 'cheng120.115.revisit/moment':{
      // Keep the same lens and distance and cross-cut the two namesakes.
      // Hold the second face through the uncomfortable silence.
      if(wide)return compose([.026,1.526,4.424],[0,.907,-.038],36);
      if(t<.216)return compose([.044,1.499,3.09-.324*t],[.012,1.272,0],32);
      const side=t<.558?1:-1;
      return compose([-side*.476,1.535,1.429],[side*.479,1.389,.028],31);
    }
  }
  if(wide)return;
  switch(p.id){
    case 'original80.033.summons/moment':{
      if(t<.424)return compose([.361-.419*t,1.487,3.892],[0,1.251,-.122],33);
      return compose([-.482+.373*t,1.476,2.176],[.713,1.316,.146],31);
    }
    case 'original80.055.revisit/moment':
      return compose([.263-.811*t,1.542,3.686-.921*ease(t,.24,.699)],[-.312*t,1.219,.019],33);
    case 'cheng120.105.revisit/moment':
      return compose([.959-1.22*t,1.709,4.712-1.209*t],[.067,1.127,-.036],36);
  }
}

export function visitAct(rig:Rig,root:Group,p:Performance,id:string,t:number,drop:number,lean:number){
  const key=p.id;
  if(p.scene.id==='cheng120.081.revisit')return fishingAct(rig,root,p,id,t,lean);
  switch(key){
    case 'original80.034.railing/moment':
      if(id==='chunxian'){
        const signal=between(t,.274,.867,.166);
        // One hand releases the drying rail; the other, between the girls
        // and the window, stops Qingwen in mid-step.
        reach(rig,'right',new Vector3(-.658,1.278,.315+.171*ease(t,.045,.097)),1-ease(t,.052,.217));
        const sweep=Math.sin((t-.321)*28.3);
        reach(rig,'left',new Vector3(-.168,1.43+.043*sweep,.785-.102*sweep),signal);
        morph(rig.leftHand,'grasp',.19*(1-signal));
        rig.head.rotation.z+=.066*signal;
      }
      break;
    case 'original80.067.questioning/moment':
      if(id==='xinger'){
        for(const side of ['left','right'] as const){
          const hand=root.localToWorld(new Vector3(side==='left'?-.154:.154,drop+.738-.602*lean,.261+.377*lean));
          reach(rig,side,hand,ease(t,.34,.522));morph(rig[side+'Hand'],'grasp',.098);
        }
      }
      if(id==='wangxifeng'){
        const ask=between(t,.231,.64,.143);
        reach(rig,'right',new Vector3(.057,1.165-.243*ease(t,.36,.571),.109),ask);
        morph(rig.rightHand,'grasp',.17);
      }
      break;
    case 'original80.074.confirmation/moment':
      if(id==='ruhua'){
        const beg=ease(t,.623,.815);
        for(const side of ['left','right'] as const){
          const hand=root.localToWorld(new Vector3(side==='left'?-.069:.069,drop+.881+.049*beg,.419));
          reach(rig,side,hand,beg);morph(rig[side+'Hand'],'grasp',.319);
        }
        rig.head.rotation.x-=.086*beg;
      }
      break;
    case 'cheng120.096.revisit/moment':
      if(id==='daiyu'){
        const shock=between(t,.31,.846,.149);
        reach(rig,'left',rig.body.localToWorld(new Vector3(.014,1.154,.202)),shock);
        morph(rig.leftHand,'grasp',.139);
      }
      break;
    case 'cheng120.101.revisit/moment':
      if(id==='wangxifeng'){
        const fall=between(t,.221,.754,.16);
        for(const side of ['left','right'] as const){
          reach(rig,side,root.localToWorld(new Vector3(side==='left'?-.305:.305,drop+1.068-lean,.49)),fall);
        }
        reach(rig,'left',new Vector3(-.364,.918,.261),ease(t,.726,.853));
      }
      if(id==='xiaohong')reach(rig,'right',new Vector3(-.384,.86,.26),ease(t,.692,.877));
      break;
    case 'cheng120.105.revisit/moment':
      if(id!=='xiping'){
        const tremor=ease(t,.223,.495)*Math.sin(182*t+(id==='jiashe'?3:0));
        rig.rightForearm.rotation.z+=.053*tremor;
        rig.leftForearm.rotation.z-=.032*tremor;
        rig.head.rotation.y+=.014*tremor;
      }
      break;
    case 'cheng120.108.revisit/moment':
      if(id==='baoyu'){
        const weep=ease(t,.464,.693);
        const sleeve=rig.head.localToWorld(new Vector3(.093,-.044+.052*weep,.133));
        reach(rig,'right',sleeve,weep);morph(rig.rightHand,'grasp',.103);
        rig.head.rotation.z+=.091*weep;
        for(const mesh of [rig.face,rig.lashes,rig.brows])morph(mesh,'blink',Math.max(.884*weep,
          between(t,.066,.108,.019),between(t,.363,.4,.018)));
      }
      break;
    case 'cheng120.111.revisit/moment':
      if(id==='daopo'){
        const ring=between(t,.212,.647,.114);
        reach(rig,'left',new Vector3(.205,1.149,.333-.179*tapAt(t)),ring);
        morph(rig.leftHand,'grasp',.347+.215*ring);
      }
      break;
    case 'cheng120.115.revisit/moment':
      if(id==='baoyu')rig.head.rotation.z+=.057*between(t,.613,.897);
      break;
  }
}
