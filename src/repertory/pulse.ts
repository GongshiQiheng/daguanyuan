import {BufferGeometry,Color,DynamicDrawUsage,Float32BufferAttribute,Vector3,type Mesh,type Object3D} from 'three';
import {reach,morph,type Rig} from './rig';
import {between,ease} from './staging';

export const isPulse=(id:string)=>id==='original80.051.revisit/moment';

// Ch. 51, paragraph 32. Only one hand may be seen past the red curtain.
// Handedness, finger choice, lengths and timing are stage directions.
export function pulseAt(t:number){
  const offer=ease(t,.071,.447);
  const lay=ease(t,.554,.732);
  const lifted=between(t,.052,.507,.136);
  const palm=new Vector3(.587-.038*offer,.699+.023*lifted+.006*Math.cos(t*9),
    -.174+.274*offer);
  return {palm,lay,offer};
}

export function pulseHand(rig:Rig,t:number){
  const {palm}=pulseAt(t);
  reach(rig,'right',palm,1);
  const hand=rig.rightHand,fore=rig.rightForearm;
  // Roll about the forearm only, so the wrist stays in the sleeve.
  const q=fore.getWorldQuaternion(fore.quaternion.clone());
  const up=new Vector3(-.19,1,.11).normalize().applyQuaternion(q.invert());
  hand.rotation.y=Math.atan2(up.x,up.z);
  morph(hand,'grasp',0);
}

// Raise a small section at the wrist. Only this displayed copy of the
// curtain needs a writable position buffer. Other beds keep their source.
export function pulseCurtain(group?:Object3D){
  const mesh=group?.getObjectByName('gauze-silk') as Mesh|undefined;
  if(!mesh?.geometry)return;
  const g=mesh.geometry,attr=g.getAttribute('position');
  const base=new Float32Array(attr.count),offset=new Float32Array(attr.count);
  const working=attr.clone();
  g.setAttribute('position',working);
  working.setUsage(DynamicDrawUsage);
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),y=attr.getY(i),weight=Math.pow(Math.max(0,(2.284-y)/1.654),1.86);
    base[i]=y-.14*weight;
    offset[i]=.364*weight*Math.exp(-Math.pow(Math.abs(x-.573)/.163,3));
  }
  let last=-1;
  return (t:number)=>{
    const lift=ease(t,.026,.214);
    if(last===lift)return;
    for(let i=0;i<working.count;i++)working.setY(i,base[i]+lift*offset[i]);
    working.needsUpdate=true;
    last=lift;
  };
}

// Distal phalanges of the open, streamed right hand in hand-local axes.
// The small arch starts inside each fingertip. Gold balsam stains the
// bases, while the tips gradually lighten toward horn.
export function tintedNails(){
  const position:number[]=[],colors:number[]=[],indices:number[]=[];
  for(const [x,y,z,extent,spread] of [[-.0289,-.354,.0039,.065,-.005],[-.0056,-.361,.0042,.073,-.004]]){
    const start=position.length/3;
    for(let j=0;j<=16;j++){
      const v=j/16;
      const lateral=.0052*(1-.079*v)*Math.sqrt(1-Math.pow(v,10));
      const shade=new Color('#9e322d').lerp(new Color('#b95049'),ease(v,.071,.382))
        .lerp(new Color('#f3ba86'),ease(v,.55,1));
      for(let i=0;i<=4;i++){
        const u=i*.5-1,k=start+j*5+i;
        position.push(x+lateral*u+v*spread,y-v*extent,z+.0021*(1-u*u)-.011*v-.012*v*v);
        colors.push(shade.r,shade.g,shade.b);
        if(i&&j)indices.push(k-6,k-5,k,k-6,k,k-1);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(position,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

export function kerchief(){
  // Work in the hand frame rather than world x/z. The folds flatten over
  // the knuckles and hang down at the two corners beyond the fingers.
  const points:number[]=[],colors:number[]=[],indices:number[]=[];
  const steps=44;
  for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++){
    const u=i/steps-.5,v=j/steps,edge=Math.min(i,j,steps-i,steps-j);
    const k=j*(steps+1)+i;
    const x=u*.236;
    const hem=ease(Math.abs(u),.185,.489),tip=ease(v,.738,1);
    const wave=.005*Math.sin(32*u+5*v)+.0028*Math.sin(51*u-3*v)+.002*Math.sin(10*v);
    const tint=edge===1?'#548f87':edge===3?'#d3a66c':edge===0?'#9bbaad':'#f9edcd';
    const shade=new Color(tint).multiplyScalar(.94+4.3*wave);
    points.push(x*(1-.316*hem)+v*.017-.009,-.282-.211*v+hem*.013,
      .029+wave-.067*hem-.047*tip);
    colors.push(shade.r,shade.g,shade.b);
    if(i&&j)indices.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
