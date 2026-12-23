import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {BufferGeometry,Group} from 'three';
import {coloredParts} from './coloredParts';
import type {StageShot} from './stagePhase';
import {between,ease} from './staging';
import {chirp,perch} from './morning';

// Build one coloured surface for each moving part. The articulated head
// and mandible can sing independently of the feet gripping the twig.
export function plumage(){
  const {feather,quill,bake}=coloredParts();
  const black='#242128',gold='#dfaf39',green='#707841',brown='#795038';
  for(const s of [-1,1]){
    const x=s*.009,y=.0075-.0015*s;
    quill(brown,[.013,.047,s*.014],[x,y,s*.003],.0027,.0018);
    for(const k of [-1,1]){
      quill(brown,[x,y,s*.003],[x-.003,y-.003,.009*k],.0021,.0015);
      quill(black,[x-.003,y-.003,.009*k],[x-.006,y-.011,.006*k],.0015,.00038);
    }
  }
  const feet=bake();
  feather('#ded9ba',[.008,.062,0],[.068,.033,.036],-.39,0,24);
  feather(green,[.016,.074,0],[.069,.033,.033],-.358,0,20);
  feather('#efbb45',[-.024,.084,0],[.029,.038,.033],.234,0,21);
  for(const s of [-1,1]){
    feather(green,[.022,.068,s*.024],[.058,.024,.019],-.22,.188*s,18);
    for(let i=0;i<6;i++){
      const x=.019+.004*i,y=.057+.0041*i;
      feather(i<2?'#544f39':'#606a35',[x,y,(.037-.001*i)*s],[.052,.005,.0055],
        -.347+i*.039,.273*s,13);
      feather(i%2?'#aaad60':'#899546',[x-.009,y+.0018,(.04-.001*i)*s],[.036,.002,.0038],
        -.34+i*.04,.261*s,11);
    }
  }
  const body=bake();
  for(let i=-2;i<=2;i++)feather(i===0?green:'#464b39',[.034,0,.006*i],[.063,.004,.008],-.112,-i*.057,16);
  const tail=bake();
  feather('#88933e',[0,0,0],[.035,.031,.031],0,0,25);
  feather(gold,[-.008,-.016,0],[.023,.016,.024],.248,0,18);
  for(const s of [-1,1]){
    feather('#b7bd5c',[-.006,-.005,.019*s],[.022,.016,.013],0,0,17);
    feather('#343128',[-.016,.001,s*.025],[.02,.004,.004],0,-s*.355,13);
    feather('#fff7df',[-.012,.003,.029*s],[.0103,.0099,.004],0,0,20);
    feather(black,[-.012,.003,.031*s],[.0074,.0076,.004],0,0,18);
    feather('#fff7df',[-.014,.005,.035*s],[.0017,.0017,.0007]);
  }
  quill(black,[-.026,-.003,0],[-.06,-.009,0],.0078,.0007);
  const head=bake();
  quill('#483423',[0,0,0],[-.027,.001,0],.005,.0005);
  return {feet,body,head,tail,bill:bake()};
}

export function BranchBird({phase,score}:StageShot){
  const geo=useMemo(plumage,[]);
  useEffect(()=>()=>{for(const g of Object.values(geo))g.dispose()},[geo]);
  const head=useRef<Group>(null),body=useRef<Group>(null),bill=useRef<Group>(null),tail=useRef<Group>(null);
  const update=()=>{
    if(!head.current||!body.current||!tail.current||!bill.current)return;
    const t=phase.current,reply=score.beat.id==='listen';
    const call=reply?chirp(t):0;
    const tilt=reply?ease(t,.29,.423)-ease(t,.46,.545):between(t,.31,.62,.084);
    const breath=Math.sin(t*31);
    body.current.position.y=.0014*breath;
    tail.current.rotation.z=-.24+.045*breath+.167*tilt;
    head.current.rotation.set(.106*tilt,.353-.23*tilt+.12*Math.sin(t*11),
      .213-.243*tilt-.257*call);
    bill.current.rotation.z=.295*call;
  };
  useLayoutEffect(update);
  useFrame(update);
  const part=(g:BufferGeometry)=><mesh geometry={g} castShadow><meshStandardMaterial vertexColors roughness={.72}/></mesh>;
  return <group name="bamboo-white-eye" position={perch} rotation-y={.167}>
    {part(geo.feet)}
    <group ref={body}>
      {part(geo.body)}
      <group ref={tail} position={[.062,.051,0]}>{part(geo.tail)}</group>
      <group ref={head} position={[-.033,.109,0]}>
        {part(geo.head)}
        <group ref={bill} position={[-.03,-.010,0]}>{part(geo.bill)}</group>
      </group>
    </group>
  </group>;
}
