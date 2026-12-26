import {Vector2,Vector3,type Matrix4,type Object3D} from 'three';
import type {Rig} from './rig';

// The garden's sun shadow atlas covers buildings and remains still while
// a performance plays. Project the moving silhouette separately onto the
// measured, level patch of paving. Its penumbra grows away from the ground.
export function actorShadow(anchor:Matrix4,night:boolean,atGate:boolean){
  const floor=anchor.elements[13];
  const slope=atGate?new Vector2(.65,.18):night?new Vector2(.39,-.438):new Vector2(1.03,-.591);
  const middle=new Vector3();
  const joints=Array.from({length:9},()=>new Vector3());
  const uniforms={joints:{value:joints},density:{value:night?.255:.401},slope:{value:slope}};
  const update=(rig:Rig,holder:Object3D,walking=false)=>{
    holder.getWorldPosition(middle);
    middle.y=walking?middle.y+.012:floor+.006;
    middle.x+=.64*slope.x;middle.z+=.64*slope.y;
    const point=(i:number,part:Object3D,y=0,z=0)=>{
      const q=part.localToWorld(joints[i].set(0,y,z)).sub(middle);
      q.y=Math.max(0,q.y);
    };
    point(0,holder);point(1,rig.body,.668);point(2,rig.head,.076);
    point(3,rig.leftArm);point(4,rig.leftForearm);
    point(5,rig.leftForearm,rig.leftForearm.userData.handAnchorY);
    point(6,rig.rightArm);point(7,rig.rightForearm);
    point(8,rig.rightForearm,rig.rightForearm.userData.handAnchorY);
  };
  return {middle,uniforms,update};
}

export const shadowVertex=`
varying vec2 p;
void main(){
  p=vec2(position.x,-position.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
export const shadowFragment=`
uniform vec3 joints[9];
uniform float density;
uniform vec2 slope;
varying vec2 p;
#ifdef PLANTED_SHOES
uniform vec3 feet[2];
float shoe(vec3 foot){
  float d=length(p-foot.xz);
  return (1.-smoothstep(.028,.172+.45*foot.y,d))*(1.-smoothstep(.0,.135,foot.y));
}
#endif
float segment(vec3 a,vec3 b,float r0,float r1){
  vec2 pa=p-a.xz-a.y*slope;
  vec2 dir=b.xz-a.xz+(b.y-a.y)*slope;
  float t=clamp(dot(pa,dir)/max(.0001,dot(dir,dir)),0.,1.);
  float d=length(pa-dir*t)-mix(r0,r1,t);
  float h=mix(a.y,b.y,t);
  float blur=.049+.086*h;
  return (1.-smoothstep(-blur,blur,d))*(1.-.163*h);
}
void main(){
  vec3 shoulders=.5*(joints[3]+joints[6]);
  float shape=segment(joints[0],joints[1],.211,.154);
  shape=max(shape,segment(joints[1],shoulders,.154,.158));
  shape=max(shape,segment(shoulders,joints[2],.066,.139));
  shape=max(shape,segment(joints[3],joints[4],.079,.114));
  shape=max(shape,segment(joints[4],joints[5],.112,.039));
  shape=max(shape,segment(joints[6],joints[7],.079,.114));
  shape=max(shape,segment(joints[7],joints[8],.112,.039));
  float close=1.-smoothstep(.041,.494,length((p-joints[0].xz)*vec2(1.,1.16)));
  float alpha=shape*density+.467*close*close;
  #ifdef PLANTED_SHOES
    float contact=max(shoe(feet[0]),shoe(feet[1]));
    alpha=shape*density+.282*close*close+.293*contact;
  #endif
  if(alpha<.002)discard;
  gl_FragColor=vec4(.043,.045,.049,alpha);
}
`;
