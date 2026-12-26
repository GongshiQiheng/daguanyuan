// The player controls the decisive part of an action. The approach and
// settle are acted by the cast. Input never writes to a save on its own.
export const gestures={
  bolt:{name:'抬起门闩',direction:-1,start:.118,until:.417,sound:.139,pace:1.75,thought:'这门闩有些沉。两手托稳了，轻些，别惊动屋里人。'},
  shutter:{name:'支起纸窗',direction:-1,start:.266,until:.887,sound:.298,pace:1.7,thought:'窗外忽然静了。把隔子支起来瞧瞧。'},
  peek:{name:'推开半扇',direction:-1,start:.44,until:.63,sound:.466,pace:1.67,thought:'在窗根下的是宝姑娘么？只开半扇，先看一眼。'},
  back:{name:'退回桥上',direction:1,start:.08,until:.75,sound:.47,pace:1.86,thought:'脚底下这块木板，落下去可别出声……'},
  walk:{name:'循声上坡',direction:-1,start:.03,until:.96,sound:.21,pace:1.5,thought:'前头山石挡住了路。往风来的地方再走几步。'},
  place:{name:'放下落花',direction:1,start:.04,until:.82,sound:.29,pace:1.6,thought:'衣襟一点点松开，别叫风把花吹散了。'},
} as const;
export type Gesture=keyof typeof gestures;
export type Control={target:number;auto:boolean;played:boolean;settled:boolean};
export const resetControl=(settled=false):Control=>({target:settled?1:0,auto:false,played:settled,settled});
export const progress=(a:Gesture,t:number)=>{
  const g=gestures[a];
  return Math.min(1,Math.max(0,(t-g.start)/(g.until-g.start)));
};
export function drive(a:Gesture,control:Control,t:number,dt:number,still:boolean){
  const g=gestures[a];
  const anchor=g.start+control.target*(g.until-g.start);
  if(still)return control.auto||control.target>=1?1:g.start;
  const released=control.auto||control.target>=1;
  const limit=released?1:anchor;
  // Dragging synchronizes the actor to the hand. Cap jumps from a single
  // pointer event to keep the wrist in contact with the prop on slow GPUs.
  const rate=!control.auto&&t<anchor-.001?Math.max(.71,4*(anchor-t)):g.pace/5.3;
  return Math.min(limit,Math.max(t,t+Math.min(dt,.08)*rate));
}
