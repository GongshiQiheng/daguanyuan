import {BufferAttribute,BufferGeometry,Color,DynamicDrawUsage,Euler,Matrix4} from 'three';
import {clothFlight,clothLanding} from './chestMotion';
import {ease,mix} from './staging';

// Each garment is three folds of one colour. The elbows of the folds
// are rounded over a ring. Several close rows form the piping and lapel.
// A single dynamic mesh keeps all the bands attached when the hem opens.
const rings=24, layers=3;
const rows=[-1,-.948,-.91,-.867,-.731,-.56,-.38,-.2,0,.2,.37,.51,.58,.65,.73,.78,.87,.932,.98,1];
const suits=[
  ['#605178','#d3b1af','#312c4e','#f3dcab'],
  ['#b75e5a','#e6b38e','#773641','#fee1a5'],
  ['#d5a562','#fff3c1','#975844','#8a493d'],
];
const vertices=layers*rings*rows.length;
// The inlaid woven border on the theatre floor rises to 8.5 mm.
const silkFloor=.009;
function profile(){
  const result=[];
  for(let layer=0;layer<layers;layer++)for(const v of rows)for(let j=0;j<rings;j++){
    const a=2*Math.PI*j/rings,c=Math.cos(a),s=Math.sin(a);
    const x=Math.sign(c)*Math.pow(Math.abs(c),.55);
    const height=Math.sign(s)*Math.pow(Math.abs(s),.61);
    const opening=v>=.58&&v<.73;
    const piping=v===-.948||v===.932||v===.51||v===.73;
    const trim=opening||v===.87||v===-.91;
    const face=Math.abs(s);
    const hem=Math.pow(Math.abs(v),3);
    const tone=(layer===1?.805:1)*(.84+.16*face)*(.83+.17*Math.pow(Math.abs(height),.62));
    const z=v+.334*(.55-Math.abs(x))*ease(v,.07,.51)*(1-ease(v,.73,1));
    const bias=Math.sin(3.76*x+layer*.639);
    result.push({
      // Stagger the three hems. Leave the lapels attached to the cloth.
      x:x*(1-.077*hem)-.015*(layer-1)*v,
      y:layer-1+.487*height, layer,
      z:z*(.94+.013*layer)+.03*bias+.032*(layer-1),
      edge:hem*(.28+.72*Math.abs(x)),
      wave:Math.sin(8.28*x+1.48*z)+.44*Math.sin(14.43*x-2.72*z),
      offset:3.21*z+4.23*x,
      pigment:piping?2:opening?1:trim?3:0,tone,
    });
  }
  return result;
}

export function fallingSilk(){
  const geometry=new BufferGeometry(),shade=new BufferGeometry(),profileData=profile();
  const fabric=new BufferAttribute(new Float32Array(vertices*suits.length*3),3).setUsage(DynamicDrawUsage);
  const indices:number[]=[],colours:number[]=[];
  for(let i=0;i<suits.length;i++){
    const palette=suits[i].map(s=>new Color(s));
    for(const v of profileData)colours.push(...palette[v.pigment].clone().multiplyScalar(v.tone).toArray());
    for(let l=0;l<layers;l++){
      const base=vertices*i+l*rings*rows.length;
      for(let k=0;k<rows.length-1;k++)for(let j=0;j<rings;j++){
        const start=base+k*rings,a=start+j,b=start+(j+1)%rings;
        indices.push(a,b,b+rings,a,b+rings,a+rings);
      }
      // Close both ends of the fold along the same selvedge.
      const far=base+(rows.length-1)*rings;
      for(let j=1;j<rings-1;j++)indices.push(base,base+j+1,base+j,far,far+j,far+j+1);
    }
  }
  geometry.setAttribute('color',new BufferAttribute(new Float32Array(colours),3));
  geometry.setAttribute('position',fabric);
  geometry.setIndex(indices);

  // One graduated contact shadow for all three garments in either player.
  const rays=20,count=1+rays*2;
  const shadow=new BufferAttribute(new Float32Array(suits.length*count*3),3).setUsage(DynamicDrawUsage);
  const density=new BufferAttribute(new Float32Array(suits.length*count*4),4).setUsage(DynamicDrawUsage);
  const shadowIndices:number[]=[];
  for(let i=0;i<suits.length;i++)for(let j=0;j<rays;j++){
    const base=i*count,a=base+j+1,b=base+(j+1)%rays+1;
    shadowIndices.push(base,b,a,a,b,b+rays,a,b+rays,a+rays);
  }
  shade.setAttribute('position',shadow);shade.setAttribute('color',density);shade.setIndex(shadowIndices);

  const rotation=new Matrix4(),angles=new Euler(),m=rotation.elements;
  let last=-1;
  function update(phase:number){
    const t=Math.min(phase,clothLanding(2)+.118);
    if(last===t)return;
    last=t;
    for(let i=0;i<suits.length;i++){
      const {center:[cx,cy,cz],u,pitch,yaw,roll}=clothFlight(t,i);
      const rest=ease(t,clothLanding(i),clothLanding(i)+.118);
      const spread=ease(u,.291,.966),open=.812*spread+.188*rest;
      const flutter=ease(u,.264,.615)*(1-rest);
      const width=.135+(.077+.003*i)*open;
      const depth=.184+(.108+.017*i)*open;
      const thickness=mix(.076+.0052*i,.021,spread)-(.006+.0015*i)*rest;
      rotation.makeRotationFromEuler(angles.set(pitch,yaw,roll,'YXZ'));
      let bottom=Infinity;
      const base=i*vertices;
      for(let j=0;j<profileData.length;j++){
        const v=profileData[j];
        // The outside fold unrolls first. Project its loose end along
        // the cloth, letting the other two settle at different lengths.
        const end=ease(-v.z,.054,1)*open;
        const loose=end*(1-v.layer*.5);
        const x=width*(v.x+.143*open*Math.sin(v.offset+i))+
          (.008+.017*(i-1))*loose-.012*(v.layer-1)*open;
        const hem=v.edge*flutter*Math.sin(12.25*u+v.offset+i+rest*2.95);
        const y=thickness*v.y+v.wave*(.002+.008*open)+.044*hem;
        const z=depth*v.z-.017*hem-(.102+.017*i)*loose;
        const droop=.027*ease(-z,.319,.442)*rest;
        const h=cy+m[1]*x+m[5]*y+m[9]*z-droop;
        fabric.setXYZ(base+j,cx+m[0]*x+m[4]*y+m[8]*z,h,cz+m[2]*x+m[6]*y+m[10]*z);
        bottom=Math.min(bottom,h);
      }
      // As soon as a corner touches down keep it in contact. The other
      // corners keep moving while the last trapped air leaves the fold.
      const lift=Math.max(silkFloor-bottom,ease(u,.901,1)*(cy-.05+silkFloor-bottom));
      if(lift)for(let j=base;j<base+vertices;j++){
        const h=fabric.getY(j)+lift;
        // Let the loose hems meet the floor without pulling the rest
        // of the garment back up with them.
        const pad=ease(rest)*Math.max(0,lift-.018);
        fabric.setY(j,Math.max(silkFloor,h-pad));
      }
      const alpha=ease(u,.46,.991)*.48;
      const c=Math.cos(yaw),s=Math.sin(yaw);
      for(let j=0;j<count;j++){
        const a=2*Math.PI*(j-1)/rays,r=j===0?0:j<=rays?.85:1.51;
        const x=r*(width+.032)*Math.cos(a),z=r*(depth+.054)*Math.sin(a)+.048;
        shadow.setXYZ(i*count+j,cx+c*x+s*z,.0089,cz-s*x+c*z);
        density.setXYZW(i*count+j,.016,.004,.009,alpha*(r>1?0:r>0?.74:1));
      }
    }
    fabric.needsUpdate=shadow.needsUpdate=density.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  update(0);
  return {geometry,shade,update,dispose:()=>{geometry.dispose();shade.dispose()}};
}
