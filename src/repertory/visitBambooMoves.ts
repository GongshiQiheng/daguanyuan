import {between,compose,ease,forward,mix,type Frame,type Lens,type XYZ} from './staging';

// Chapter 40 in the study. Coordinates are local to either performance,
// in metres. All three shots are separate from the fall on the moss.
export const booksShot='original80.040.visit-bamboo/books';
export const nameShot='original80.040.visit-bamboo/name';
export const gauzeShot='original80.040.window-gauze/gauze';

export function bambooMark(shot:string,id:string){
  switch(shot){
    case booksShot:
      return id==='zijuan'?forward(1.023,-.234,.47):
        id==='daiyu'?forward(-.995,-.129,.561):forward(-.028,-.356,-.443);
    case nameShot:
      return id==='jiamu'?forward(.982,-.05,-1.046):
        id==='daiyu'?forward(-1.013,-.146,.901):forward(-.028,-.613,0);
    case gauzeShot:
      return id==='jiamu'?forward(-.551,.065,.997):
        id==='wangxifeng'?forward(.574,-.023,-.793):forward(.023,-.808,.049);
  }
}

export function bambooFrame(shot:string,t:number,lens:Lens,aspect:number):Frame|undefined{
  if(lens!=='director')return;
  const margin=aspect<1?.27:0;
  switch(shot){
    case booksShot:{
      const pour=ease(t,.12,.49),shelf=ease(t,.527,.883);
      return compose([.282+.428*shelf,1.515+.157*pour-.114*shelf,3.928+margin+.371*shelf],
        [.16-.258*pour-.386*shelf,1.187-.126*pour+.129*shelf,-.02-.175*shelf],34.7);
    }
    case nameShot:{
      const point=ease(t,.193,.62);
      return compose([.13-.49*point,1.538,3.574+margin],[.119-.221*point,1.207,-.079],31);
    }
    case gauzeShot:{
      const sample=between(t,.181,.997,.264);
      return compose([.34-.55*sample,1.558,3.475+margin-.493*sample],
        [.013,1.22-.084*sample,-.09],30.4);
    }
  }
}

const tau=Math.PI*2;
export const drapePull=(t:number)=>between(t,.086,.952,.213);
export const drapeGrip=16/28;
// u is measured from the moving edge, v from the rail. The hem follows
// the lifted fold, while the high, fixed part stays on its rings.
export function drapePoint(u:number,v:number,t:number):XYZ{
  const lift=drapePull(t),fall=ease(v,0,drapeGrip);
  const w=lift*fall*(1-u);
  const ripple=.017*Math.sin(tau*(4*u+.084*v+.086*lift*fall));
  return [1.173+.566*u+.264*w,2.431-2.283*v+.288*w,
    .044-.201*u+.012*w+ripple+.014*Math.sin(Math.PI*v)*Math.sin(11*t)*lift];
}

export const offerTea=(t:number)=>ease(t,.186,.533)-.203*ease(t,.721,.975);
export const trayRadius=.155;
export function trayAt(t:number):XYZ{
  const offer=offerTea(t);
  return [-.872+.061*offer,1.008+.093*offer,.182+.041*offer];
}

export const showSilk=(t:number)=>ease(t,.207,.525)-.416*ease(t,.794,.993);
// A piece of silver-red silk is brought out to look at. The old green
// gauze stays on the window. Both hands share the upper corners.
export function silkPoint(u:number,v:number,t:number):XYZ{
  const lift=showSilk(t),spread=ease(t,.265,.537);
  const pinch=between(t,.52,.856,.127);
  const droop=Math.sin(Math.PI*u);
  const flutter=Math.sin(tau*(3*u+.119*v+.12*lift))*(.38+.62*v);
  const edge=pinch*(1-u)*(1-u)*Math.sin(Math.PI*v);
  return [.171-.158*spread+(.305+.187*spread)*u-.035*v-.052*edge,
    1.067+.121*lift+.052*u-.055*droop-(.335+.071*spread)*v+.057*edge,
    .093+.067*lift+.173*u+.057*v+.023*flutter+.048*edge];
}

const blend=(start:XYZ,end:XYZ,k:number):XYZ=>
  [mix(start[0],end[0],k),mix(start[1],end[1],k),mix(start[2],end[2],k)];
const rack:XYZ=[-2.871,1.756,-.271],ink:XYZ=[.385,.804,.741];
const girl:XYZ=[-.963,1.431,-.08],grandmother:XYZ=[.916,1.406,-.022];
const visitor:XYZ=[-.027,1.357,-.513],feng:XYZ=[.518,1.501,.035],host:XYZ=[-.489,1.403,.107];

// The tray goes to the grandmother just outside the first cut. The
// visitor first examines the inkstone, then the books on the left.
export function bambooFocus(shot:string,id:string,t:number):XYZ{
  if(shot===booksShot){
    if(id==='zijuan')return blend(drapePoint(0,.482+.091*drapePull(t),t),[.127,1.431,.996],between(t,.216,.812,.195));
    if(id==='daiyu'){
      const [x,y,z]=trayAt(t);
      return blend([x,y+.108,z+.055],[.553,1.329,1.246],ease(t,.37,.56));
    }
    const desk=blend(trayAt(t),ink,ease(t,.103,.312));
    const volumes=blend(desk,[-.39,.883,.741],ease(t,.446,.596));
    return blend(volumes,rack,ease(t,.614,.781));
  }
  if(shot===nameShot){
    if(id==='jiamu')return blend(visitor,girl,between(t,.176,.885,.217));
    if(id==='liulaolao')return blend(grandmother,girl,ease(t,.211,.518));
    return blend(grandmother,[-.052,1.019,.259],between(t,.423,.937,.217));
  }
  const sample=silkPoint(.24,.097,t);
  if(id==='jiamu')return blend(feng,sample,between(t,.317,.932,.207));
  if(id==='wangxifeng')return blend(host,sample,between(t,.189,.896,.18));
  return blend(host,sample,ease(t,.424,.644));
}

export function bambooPose(shot:string,id:string,t:number){
  const at=(turn:number,lean=0,dip=0,tilt=0,smile=0,surprise=0)=>({
    turn,lean,dip,tilt,smile,surprise,focus:bambooFocus(shot,id,t),eyes:bambooFocus(shot,id,t+.017),
  });
  switch(shot){
    case booksShot:{
      if(id==='zijuan'){
        const draw=drapePull(t),arrival=between(t,.244,.829,.192);
        return at(.069*draw-.445*arrival,.038*draw,0,-.052*arrival,.129*arrival);
      }
      if(id==='daiyu'){
        const offer=offerTea(t),bow=between(t,.344,.767,.161);
        return at(.121*offer,.026+.065*bow,.108*bow,.026*offer,.169*offer);
      }
      const desk=between(t,.108,.666,.229),shelf=ease(t,.65,.838);
      return at(-.031+.443*desk-.472*shelf,.151*desk,-.048*shelf,.071*shelf,0,.362*shelf);
    }
    case nameShot:{
      if(id==='jiamu')return at(-.496+.336*between(t,.191,.916,.237),.046*between(t,.09,.583,.159),0,-.045,.44*between(t,.054,.977,.18));
      if(id==='liulaolao'){
        const turn=ease(t,.256,.549);
        return at(.512-1.025*turn,.077*turn,.091*between(t,.738,.913,.081),-.093*turn,.427*ease(t,.713,.91));
      }
      return at(.223-.393*between(t,.48,.941,.171),.048*between(t,.517,.922,.149),.081*between(t,.44,.904,.16),.061,.225*ease(t,.237,.639));
    }
    case gauzeShot:{
      const sample=showSilk(t);
      if(id==='jiamu')return at(.372-.435*sample,.084*sample,0,-.044*sample,.413*between(t,.103,.844,.227));
      if(id==='wangxifeng'){
        const nod=between(t,.807,.95,.068);
        return at(-.333+.411*sample,.061*sample,.103*nod,.046*sample,.287*between(t,.031,.48,.166));
      }
      return at(-.293+.397*sample,.078*sample,-.023,-.067*sample,.335*between(t,.118,.616,.212));
    }
  }
}
export type BambooPose=NonNullable<ReturnType<typeof bambooPose>>;
