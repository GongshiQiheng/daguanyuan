import {Euler,Matrix4,Vector3,type Group} from 'three';
import {fallHands} from '../repertory/demoFall';
import {randomAt} from '../repertory/poetryActions';
import {clamp,ease,mix} from '../repertory/staging';
import type {fallenBlossoms} from './flowerSlopePetals';

type Hand=ReturnType<typeof fallHands>;
type Pocket={x:number;y:number;z:number;go:number};
const {sin,cos,PI}=Math;
const startDrop=.395,releaseSpan=.119,flight=.155,flutterSpan=.102;
export const lastLanding=startDrop+releaseSpan+flight+flutterSpan;

// Until release the flowers ride in the curved hem. Slip towards its
// low front edge as it tips, keeping the same yaw as the captured palms.
function carried(p:Pocket,hand:Hand,t:number,out:Vector3){
  const {center,yaw,pouring,release}=hand;
  const slip=ease(t,.354,p.go);
  const tilt=.61*pouring;
  const x=p.x*(1-.5*release),y=mix(p.y,.022,slip)*(1-release);
  const z=mix(p.z,.135,slip)*(1-.94*release);
  const depth=z*cos(tilt)+y*sin(tilt);
  return out.set(center[0]+cos(yaw)*x+sin(yaw)*depth,
    center[1]+cos(tilt)*y-sin(tilt)*z,center[2]+cos(yaw)*depth-sin(yaw)*x);
}

function pinHem(hem:Group,hand:Hand){
  const r=hand.release;
  hem.visible=r<.996;
  hem.position.fromArray(hand.center);
  hem.rotation.set(.61*hand.pouring,hand.yaw,0,'YXZ');
  hem.scale.set(1-r*.5,1-r,1-r*.98);
}

// The final resting places and colours belong to the existing flower
// batch. Only this shot needs a temporary copy of its positions/normals.
// Each intact corolla travels as a single piece, including its stamens.
export function openHem({still,shade,pieces}:ReturnType<typeof fallenBlossoms>){
  const {position,normal}=still.geometry.attributes;
  const tint=shade.geometry.attributes.color;
  const pos=position.array.slice(),norm=normal.array.slice();
  const turn=new Matrix4(),rotation=new Euler(),point=new Vector3();
  const flights=pieces.map(({x,z,whole},i)=>{
    const a=randomAt(i*7),b=randomAt(i*7+1),c=randomAt(i*7+2);
    const d=randomAt(i*7+3),e=randomAt(i*7+4);
    const go=startDrop+releaseSpan*a;
    const spread=clamp(.5+.574*(x+.22)-.318*(z-.45));
    const reach=whole?.225:.311;
    const px=reach*(mix(b,spread,.22)-.5),pz=(whole?.113:.18)*(c-.5);
    const pocket={x:px,z:pz,y:Math.max(-.052+.033*d+.024*e,-.076+2.76*px*px+3.44*pz*pz),go};
    const hand=fallHands(go),release=carried(pocket,hand,go,new Vector3());
    const duration=whole?.137+.057*e:flight+flutterSpan*e;
    return {pocket,release,pouring:hand.pouring,duration,spin:(whole?1.07:2.57)*(2*d-1),side:b*2-1,bias:i*2.286};
  });
  let previous=-1,flutter=false;
  // Lock the vertices to their saved resting shape at touchdown. No
  // integrated state or work survives into the close-up of the ground.
  function restore(){
    position.array.set(pos);normal.array.set(norm);
    for(const part of pieces)tint.setW(part.shadow,part.alpha);
    position.needsUpdate=normal.needsUpdate=tint.needsUpdate=true;
    still.frustumCulled=true;
  }
  function seek(t:number,motion:boolean,hem?:Group|null){
    if(t===previous&&flutter===motion){
      if(hem)pinHem(hem,fallHands(t));
      return;
    }
    previous=t;flutter=motion;
    const hand=fallHands(t);
    if(hem)pinHem(hem,hand);
    let ground=false;
    const v=position.array,n=normal.array;
    for(let i=0;i<pieces.length;i++){
      const {start,end,x,z,alpha,shadow}=pieces[i];
      const {pocket,release,pouring,duration,spin,side,bias}=flights[i];
      const u=clamp((t-pocket.go)/duration);
      const contact=ease(u,.863,1);
      tint.setW(shadow,alpha*contact);
      if(contact>0)ground=true;
      if(u===1){
        for(let k=start*3;k<end*3;k++){v[k]=pos[k];n[k]=norm[k]}
        continue;
      }
      const air=sin(PI*u),drift=1-(1-u)**2;
      const swing=motion?air:0;
      if(!u)carried(pocket,hand,t,point);
      else{
        // Drag checks the horizontal motion first. A little lift and
        // windward roll die away before the petals meet the earth.
        point.set(mix(release.x,x,drift)+air*.052+swing*.069*sin(11*u+bias),
          release.y*(1-u)*(1+.43*u)+air*(.034+.012*side),
          mix(release.z,z,drift)+air*.111+swing*.05*cos(9*u+bias));
      }
      const tip=.61*(u?pouring:hand.pouring)*(1-drift);
      rotation.set(tip+.148*side*(1-drift)+swing*spin*cos(7.5*u+bias),
        hand.yaw*(1-drift)+swing*spin,side*(1-drift)*.112+swing*sin(8*u+bias),'YXZ');
      const m=turn.makeRotationFromEuler(rotation).elements;
      for(let k=start*3;k<end*3;k+=3){
        const a=pos[k]-x,b=pos[k+1],c=pos[k+2]-z;
        const dx=norm[k],dy=norm[k+1],dz=norm[k+2];
        v[k]=point.x+m[0]*a+m[4]*b+m[8]*c;
        v[k+1]=point.y+m[1]*a+m[5]*b+m[9]*c;
        v[k+2]=point.z+m[2]*a+m[6]*b+m[10]*c;
        n[k]=m[0]*dx+m[4]*dy+m[8]*dz;
        n[k+1]=m[1]*dx+m[5]*dy+m[9]*dz;
        n[k+2]=m[2]*dx+m[6]*dy+m[10]*dz;
      }
    }
    still.visible=true;still.frustumCulled=false;shade.visible=ground;
    position.needsUpdate=normal.needsUpdate=true;
    if(ground)tint.needsUpdate=true;
  }
  return {seek,restore};
}
