/** A bay horse in the bridge scene, modelled in metres around the saddle.
 * The colour and fittings are a stage design. No texture or asset request. */
import {useLayoutEffect, useMemo, type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {hoofPath, reinGrip, rideFrame, type RideFrame} from './riding';

type XYZ=[number,number,number];
type Ring=[number,number,number,number,number?];
type Paint=string | ((row:number, angle:number)=>string);
const tau=Math.PI*2;
const signs=[-1,1];
const bay='#8e4731', flank='#a0593c', chest='#783826', fetlock='#392527', mane='#261f28';
const leather='#47242a', gold='#d5a059', silk='#9e332c', ink='#25212a', ivory='#f0d9b4';
const axis=new THREE.Vector3(1,0,0);
const colours=new Map<string,THREE.Color>();
function colour(key:string) {
  if(!colours.has(key))colours.set(key,new THREE.Color(key));
  return colours.get(key)!;
}

/** Sweep elliptical cross-sections around a transported frame. All parts
 * in the same moving assembly share one indexed mesh and vertex colours. */
class Surface {
  positions:number[]=[];
  colours:number[]=[];
  triangles:number[]=[];
  moving=false;
  loft(path:Ring[],paint:Paint,segments=12,normal?:XYZ) {
    const begin=this.positions.length/3;
    const u=axis.clone(), tangent=new THREE.Vector3(), v=new THREE.Vector3();
    for(let i=0;i<path.length;i++){
      const [x,y,z,width,depth=width]=path[i];
      const a=path[Math.max(i-1,0)],b=path[Math.min(i+1,path.length-1)];
      if(normal)tangent.set(...normal);
      else tangent.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      if(Math.abs(tangent.dot(u))>.996)u.set(0,1,0);
      v.crossVectors(tangent,u).normalize();
      u.crossVectors(v,tangent).normalize();
      for(let j=0;j<segments;j++){
        const angle=j*tau/segments;
        const w=width*Math.cos(angle),d=depth*Math.sin(angle);
        this.positions.push(x+u.x*w+v.x*d,y+u.y*w+v.y*d,z+u.z*w+v.z*d);
        if(this.moving)continue;
        const c=colour(typeof paint==='string'?paint:paint(i,angle));
        this.colours.push(c.r,c.g,c.b);
        if(i){
          const previous=begin+(i-1)*segments,first=previous+j,next=previous+(j+1)%segments;
          this.triangles.push(first,next,first+segments,next,next+segments,first+segments);
        }
      }
    }
    if(this.moving)return;
    const end=begin+(path.length-1)*segments;
    for(let i=1;i<segments-1;i++)this.triangles.push(begin,begin+i+1,begin+i,end,end+i,end+i+1);
  }
  oval(at:XYZ,size:XYZ,tint:string,n=10){
    const rows:Ring[]=[];
    for(let i=0;i<=6;i++){
      const a=Math.PI*(i/6-.5),r=Math.max(.018,Math.cos(a));
      rows.push([at[0],at[1]+size[1]*Math.sin(a),at[2],size[0]*r,size[2]*r]);
    }
    this.loft(rows,tint,n,[0,1,0]);
  }
  line(path:XYZ[],r:number,shade:string,n=6){
    this.loft(path.map(([x,y,z])=>[x,y,z,r]),shade,n);
  }
  mesh(name:string,material:THREE.Material) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colours,3));
    geometry.setIndex(this.triangles);
    geometry.computeVertexNormals();
    const m=new THREE.Mesh(geometry,material);
    m.name=name;
    m.castShadow=true;
    return m;
  }
}

function saddle(s:Surface) {
  // Curved saddlecloth with a narrow bound edge and an embroidered rosette.
  const panel=(side:number,z:number,y:number,pad=0):XYZ=>[
    side*(.334-.098*((y-1.152)/.242)**2+pad),y,z];
  for(const side of signs){
    const outline:XYZ[]=[];
    for(let i=0;i<=28;i++){
      const t=i*tau/28;
      const z=.395*Math.sign(Math.cos(t))*Math.abs(Math.cos(t))**.5-.078;
      const y=1.193+.196*Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**.5;
      outline.push(panel(side,z,y));
    }
    const prev=s.positions.length/3;
    for(let row=0;row<=9;row++){
      const y=1.001+row*.043;
      for(let j=0;j<=14;j++){
        const z=-.078+(j/7-1)*.395*(1-.075*Math.abs(row/4.5-1)**5);
        s.positions.push(...panel(side,z,y));
        const c=colour(row===0||j===0||j===14?'#92412d':'#236266');
        s.colours.push(c.r,c.g,c.b);
        if(row&&j){
          const i=prev+row*15+j;
          if(side===1)s.triangles.push(i-16,i-1,i,i-16,i,i-15);
          else s.triangles.push(i-16,i,i-1,i-16,i-15,i);
        }
      }
    }
    s.line(outline,.012,leather);
    s.line(outline.map(([x,y,z])=>[x+side*.009,y+.008,z]),.005,gold);
    const rosette:XYZ[]=[];
    for(let k=0;k<=40;k++){
      const a=k*tau/40,r=.058+.018*Math.cos(a*5);
      rosette.push(panel(side,-.336+r*Math.sin(a),1.129+r*Math.cos(a),.009));
    }
    s.line(rosette,.005,'#ecc181',5);
    s.oval(panel(side,-.336,1.129,.011),[.014,.019,.019],gold);
    const braid:XYZ[]=[];
    for(let k=0;k<=26;k++){
      const t=k/26;
      braid.push(panel(side,-.438+.713*t,1.038+.008*Math.sin(9*Math.PI*t),.009));
    }
    s.line(braid,.004,'#d1b979',5);
    s.line([[side*.295,1.182,.246],[side*.267,.943,.246],[side*.195,.826,.246],[side*.064,.785,.246],[0,.777,.246]],.034,leather);
    // Dark riding boot behind the stirrup leather and brass foot bed.
    s.loft([[side*.35,.877,.068,.048,.066],[side*.357,.944,.092,.067,.076],
      [side*.349,1.019,.125,.063,.084],[side*.299,1.134,.178,.067,.088],
      [side*.259,1.22,.147,.083,.091],[side*.190,1.303,.078,.081,.11]],'#4c3530',12);
    s.line([[side*.25,1.375,.042],[side*.363,1.203,.099],[side*.406,1.074,.146],[side*.42,.953,.14]],.012,leather);
    const hoop:XYZ[]=[];
    for(let i=0;i<=14;i++){
      const a=i*Math.PI/14;
      hoop.push([side*(.351+.074*Math.cos(a)),.814+.136*Math.sin(a),.142]);
    }
    s.line(hoop,.009,gold,7);
    s.line([[side*.276,.807,.142],[side*.425,.807,.142]],.012,gold,7);
    s.oval([side*.418,1.018,.139],[.026,.022,.022],gold);
  }
  s.loft([[0,1.337,-.386,.074,.095],[0,1.368,-.299,.223,.126],
    [0,1.373,-.17,.246,.097],[0,1.37,.066,.236,.068],
    [0,1.397,.234,.207,.074],[0,1.36,.32,.139,.048]],leather,20,[0,0,1]);
  for(const z of [-.293,.23]){
    const edge:XYZ[]=[];
    for(let j=-12;j<=12;j++){
      const u=j/12;
      edge.push([u*.209,1.465+.06*(1-u*u)-.126*u*u,z]);
    }
    s.line(edge,.033,'#702e29',10);
    s.line(edge.map(([x,y,d])=>[x,y+.027,d]),.008,gold);
  }
}

function torso(s:Surface) {
  s.loft([
    [0,1.125,-.878,.031,.067],[0,1.133,-.845,.143,.164],[0,1.136,-.77,.239,.227],
    [0,1.121,-.647,.294,.277],[0,1.109,-.51,.311,.301],[0,1.101,-.385,.296,.285],
    [0,1.095,-.243,.279,.286],[0,1.061,-.07,.289,.309],[0,1.06,.134,.305,.329],
    [0,1.093,.317,.302,.334],[0,1.118,.449,.29,.322],[0,1.109,.565,.249,.296],
    [0,1.086,.653,.172,.213],[0,1.079,.701,.086,.128],[0,1.074,.718,.021,.044]
  ],(i,a)=>Math.sin(a)<-.36?chest:Math.sin(a)>.42?flank:i<4?'#95482e':bay,28,[0,0,1]);
  for(const sign of signs){
    // Breast strap from the pommel to the centre of the chest.
    const strap:XYZ[]=[[sign*.221,1.37,.195],[sign*.294,1.292,.357],[sign*.297,1.202,.491],
      [sign*.233,1.113,.597],[sign*.132,1.061,.681],[0,1.04,.718]];
    s.line(strap,.026,leather,9);
    s.line(strap.map(([x,y,z])=>[x+sign*.008,y+.019,z+.011]),.005,gold);
    for(const [x,y,z] of strap.slice(1,5))s.oval([x+sign*.018,y,z+.014],[.013,.014,.014],gold,7);
  }
  s.oval([0,1.041,.75],[.042,.053,.014],gold,14);
  s.oval([0,1.041,.765],[.027,.034,.011],'#68a297',12);
  s.loft([[0,1,.752,.014],[0,.957,.736,.011],[0,.9,.737,.027],[0,.865,.748,.039]],silk,10);
  saddle(s);
}

// Coordinates below are in the neutral body space, before the neck nod.
const poll=new THREE.Vector3(0,1.28,.477);
function head(s:Surface) {
  s.loft([
    [0,1.031,.435,.16,.165],[0,1.16,.481,.235,.228],[0,1.283,.529,.224,.244],
    [0,1.413,.595,.189,.24],[0,1.536,.662,.161,.204],[0,1.639,.743,.143,.17],
    [0,1.709,.839,.126,.13],[0,1.732,.931,.091,.08]
  ],(_,a)=>Math.sin(a)>.55?flank:Math.sin(a)<-.61?chest:bay,23);
  // Broad cheeks taper into the nasal bridge, then widen at the lips.
  s.loft([
    [0,1.668,.829,.083,.067],[0,1.661,.876,.129,.126],[0,1.646,.947,.151,.162],
    [0,1.612,1.006,.146,.163],[0,1.56,1.06,.128,.145],[0,1.485,1.116,.105,.121],
    [0,1.414,1.175,.093,.098],[0,1.366,1.223,.102,.092],
    [0,1.326,1.264,.092,.074],[0,1.313,1.288,.057,.041]
  ],(i,a)=>i>6?'#4b3232':i===6?'#693c30':Math.sin(a)>.52?flank:bay,22);
  for(const side of signs){
    const x=(n:number)=>n*side;
    s.loft([[x(.063),1.745,.899,.039,.051],[x(.070),1.786,.876,.045,.05],
      [x(.088),1.863,.863,.035,.034],[x(.096),1.927,.889,.017,.022],
      [x(.091),1.953,.917,.003,.003]],(_,a)=>Math.sin(a)<-.54?'#543235':'#673428',11);
    s.oval([x(.125),1.571,.964],[.041,.095,.091],'#88432d',16);
    s.oval([x(.129),1.665,1.061],[.03,.032,.046],'#62352a',12);
    s.oval([x(.149),1.663,1.067],[.018,.024,.034],'#261c20',12);
    s.oval([x(.165),1.669,1.072],[.006,.006,.007],'#fbe7c4',8);
    s.line([[x(.12),1.687,1.021],[x(.151),1.698,1.053],[x(.145),1.691,1.089],[x(.116),1.673,1.117]],.008,'#713822');
    s.oval([x(.086),1.384,1.263],[.023,.032,.038],'#563834',10);
    s.oval([x(.102),1.386,1.274],[.013,.018,.028],ink,11);
    s.line([[x(.079),1.35,1.186],[x(.082),1.317,1.225],[x(.063),1.292,1.25],[x(.029),1.286,1.271]],.005,ink);
    const cheek:XYZ[]=[[x(.071),1.781,.882],[x(.129),1.753,.917],[x(.156),1.69,.965],
      [x(.169),1.599,1.013],[x(.136),1.516,1.064],[x(.105),1.419,1.135],[x(.096),1.344,1.174]];
    s.line(cheek,.014,leather,8);
    s.line(cheek.map(([u,v,w])=>[u+side*.011,v,w]),.004,gold,5);
    const brow:XYZ[]=[[x(.144),1.708,.948],[x(.137),1.739,1.005],[x(.095),1.748,1.063],[0,1.749,1.091]];
    s.line(brow,.014,silk,8);
    s.line(brow.map(([u,v,w])=>[u,v+.01,w+.004]),.005,gold,5);
    const nose:XYZ[]=[[0,1.497,1.261],[x(.061),1.49,1.239],[x(.101),1.446,1.184],[x(.1),1.406,1.14],
      [x(.076),1.37,1.111],[0,1.354,1.098]];
    s.line(nose,.016,leather,8);
    s.line(nose.map(([u,v,w])=>[u,v+.008,w+.008]),.004,gold);
    for(const [u,v,w] of [cheek[2],cheek[4],nose[3]])s.oval([u+side*.012,v,w],[.01,.015,.015],gold);
    const bit:XYZ[]=[];
    for(let j=0;j<=16;j++)bit.push([x(.104),1.355+.039*Math.sin(tau*j/16),1.16+.039*Math.cos(tau*j/16)]);
    s.line(bit,.0065,gold);
  }
  // A narrow white blaze follows the sloping bridge.
  s.loft([[0,1.758,1.048,.017,.012],[0,1.709,1.108,.029,.013],[0,1.637,1.177,.018,.014],
    [0,1.554,1.219,.012,.013],[0,1.472,1.262,.011,.012],[0,1.422,1.29,.017,.011],
    [0,1.404,1.296,.004,.008]],ivory,9);
  // The mane falls to one side. Each lock starts in the crest and
  // tapers backwards, with a shorter forelock over the browband.
  for(let i=0;i<12;i++){
    const t=i/11;
    const y=1.444+.401*Math.sin(t*1.43),z=.31+.569*t;
    s.loft([[0,y-.063,z,.045,.047],[.022,y,z-.04,.062,.059],
      [.083,y-.025,z-.113,.067,.046],[.12,y-.074,z-.165,.039,.042],
      [.124,y-.144-.039*Math.sin(i*1.4),z-.252-.036*Math.cos(i*1.7),.004,.004]],
      i%3===0?'#392a2c':mane,9);
  }
  for(const side of signs){
    s.loft([[0,1.813,.906,.038],[side*.028,1.833,.976,.053],[side*.035,1.781,1.056,.036],
      [side*.016,1.718,1.116,.018],[side*.05,1.678,1.153,.002]],mane,9);
  }
}

function tail(s:Surface) {
  for(let i=0;i<8;i++){
    const a=tau*i/8,x=Math.sin(a),y=Math.cos(a);
    s.loft([[0,0,.03,.042],[x*.038,-.008+y*.03,-.116,.067],
      [x*.061,-.094+y*.037,-.277,.064],[x*.074,-.202+y*.046,-.419,.058],
      [x*.089,-.328+y*.058,-.524,.051],[x*.098,-.454+y*.074,-.599,.042],
      [x*.116,-.539+y*.084,-.696,.022],[x*.127,-.596+y*.086,-.839+.073*x,.002]],
      i%3===1?'#432d2d':mane,10);
  }
}

function movingParts(s:Surface,frame:RideFrame) {
  for(const side of signs){
    const start=new THREE.Vector3(side*.106,1.355,1.122).sub(poll).applyAxisAngle(axis,frame.neck).add(poll);
    start.y+=frame.bob;
    const end=reinGrip(frame,side);
    const rein:XYZ[]=[];
    for(let i=0;i<=18;i++){
      const t=i/18;
      rein.push([side*(.106+.102*Math.sin(t*Math.PI)+.04*t),
        THREE.MathUtils.lerp(start.y,end.y,t)-.039*4*t*(1-t),
        THREE.MathUtils.lerp(start.z,end.z,t)]);
    }
    s.line(rein,.008,'#422729',7);
    s.line(rein.map(([x,y,z])=>[x,y+.006,z]),.0028,'#c79a59',5);
    for(const front of [true,false]){
      const {hoof,fetlock:ankle,joint,upper,toe}=hoofPath(frame,side,front);
      const hip=new THREE.Vector3(side*.134,frame.bob+(front?1.246:1.268),front?.521:-.559);
      const part=(a:THREE.Vector3,b:THREE.Vector3,t:number,r:number,d:number):Ring=>[
        a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t,r,d];
      const white=(front&&side<0)||(!front&&side>0);
      s.loft([
        part(hip,upper,-.14,.055,.074),part(hip,upper,.12,.132,front?.161:.204),
        part(hip,upper,.42,.151,front?.164:.226),part(hip,upper,.75,.124,front?.135:.171),
        part(hip,upper,1,.104,front?.107:.134),part(upper,joint,.19,.086,front?.092:.103),
        part(upper,joint,.62,.053,.061),part(upper,joint,.87,.042,.048),
        part(upper,joint,1,.05,.055),part(joint,ankle,.13,.041,.046),
        part(joint,ankle,.34,.031,.034),part(joint,ankle,.63,.031,.035),
        part(joint,ankle,.85,.036,.04),part(joint,ankle,.96,.046,.046),part(joint,ankle,1,.045,.048),
        part(ankle,hoof,.43,.038,.038),part(ankle,hoof,.69,.046,.05)
      ],(i)=>i>=11&&white?ivory:i>=8?fetlock:i>=6?'#602e27':i>=4?chest:bay,14);
      const y=hoof.y,z=hoof.z;
      s.loft([[hoof.x,y,z+.009,.061,.081],[hoof.x,y+.018,z+.006,.062,.079],
        [hoof.x,y+.058,z-.015-.016*toe,.052,.063],[hoof.x,y+.082,z-.034-.029*toe,.042,.048]],
        i=>i<1?'#17161b':'#34272a',12,[0,1,0]);
    }
  }
}

/** The four assemblies stay at four draw calls regardless of the ornament
 * count. Only the articulated lower limbs and reins update their vertices. */
export function createRidingHorse(){
  const root=new THREE.Group(),body=new THREE.Group();
  root.name='bridge-horse';
  root.add(body);
  const cloth=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,side:THREE.DoubleSide});
  const make=(name:string,draw:(s:Surface)=>void)=>{
    const s=new Surface();draw(s);
    return s.mesh(name,cloth);
  };
  const trunk=make('bay-and-saddle',torso),crest=make('bridle-and-mane',head),plume=make('horse-tail',tail);
  body.add(trunk,crest,plume);
  plume.position.set(0,1.272,-.785);
  const dynamic=new Surface();
  movingParts(dynamic,rideFrame(.55));
  const feet=dynamic.mesh('hooves-and-reins',cloth);
  feet.frustumCulled=false;
  root.add(feet);
  dynamic.moving=true;
  const position=feet.geometry.getAttribute('position') as THREE.BufferAttribute;
  position.setUsage(THREE.DynamicDrawUsage);
  let previous=Number.NaN;
  function update(t:number){
    const frame=rideFrame(t);
    if(previous===frame.phase)return;
    previous=frame.phase;
    root.position.set(frame.x,0,frame.z);
    root.rotation.y=frame.yaw;
    body.position.y=frame.bob;
    crest.rotation.x=frame.neck;
    crest.position.copy(poll).applyQuaternion(crest.quaternion).negate().add(poll);
    plume.rotation.set(.045+.124*Math.sin(tau*frame.phase*2-.9),.129*Math.sin(tau*frame.phase),-.05);
    dynamic.positions.length=0;
    movingParts(dynamic,frame);
    position.array.set(dynamic.positions);
    position.needsUpdate=true;
    feet.geometry.computeVertexNormals();
  }
  update(.55);
  function dispose(){
    for(const part of [trunk,crest,plume,feet])part.geometry.dispose();
    cloth.dispose();
  }
  return {root,update,dispose};
}

export function RidingHorse({phase}:{phase:RefObject<number>}) {
  const horse=useMemo(createRidingHorse,[]);
  const update=()=>horse.update(phase.current);
  useLayoutEffect(()=>()=>horse.dispose(),[horse]);
  useLayoutEffect(update);
  useFrame(update,-2);
  return <primitive object={horse.root} dispose={null}>
    <mesh rotation-x={-Math.PI/2} position-y={.012} scale={[.56,1.26,1]}>
      <circleGeometry args={[1,32]}/>
      <shaderMaterial transparent depthWrite={false}
        vertexShader="varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader="varying vec2 p; void main(){gl_FragColor=vec4(.046,.023,.015,.46*(1.-smoothstep(.08,1.,length(p))));}"/>
    </mesh>
  </primitive>;
}
