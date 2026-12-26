import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {DoubleSide,MathUtils,type Group} from 'three';
import type {Encounter} from '../../journey/life/encounters';
import {Inlay} from '../../repertory/inlay';
import {useReplay} from '../../repertory/navigation';
import {useGarden} from '../../state/store';
import {doorJoinery} from '../moonGate';
import {moonFinish,silkFinish} from '../moonFinish';
import {pavilionFrame} from '../pavilionFrame';
import {Glow} from '../Lamplight';
import {lanterns} from '../teaLight';
import WritingTable from './WritingTable';
import {returnLane} from './returnLane';
import {LifeObject} from './LifeObject';

const lanternGlow=lanterns.map(point=>[...point,.55]);

// Move a hinge for less than one second. Demand rendering can go to sleep
// once it reaches the retained angle. No new timer, animation loop or light.
function useHinge(angle:number,onMove:(angle:number)=>void){
  const t=useRef(0),motion=useGarden(s=>s.motion),invalidate=useThree(s=>s.invalidate);
  useLayoutEffect(()=>{
    t.current=!angle||!motion||window.matchMedia('(prefers-reduced-motion: reduce)').matches?1:0;
    onMove(angle*t.current);invalidate();
  },[angle,motion,invalidate]);
  useFrame((_,delta)=>{
    if(t.current>=1||document.hidden||useReplay.getState().request)return;
    t.current=Math.min(1,t.current+Math.min(.08,delta)*1.24);
    onMove(angle*MathUtils.smoothstep(t.current,0,1));
    if(t.current<1)invalidate();
  });
}

function Pavilion({here}:{here:Encounter}){
  const screen=useMemo(()=>pavilionFrame(true),[]);
  useLayoutEffect(()=>screen.dispose,[screen]);
  const lift=here.wind==='pretend'?1.26:here.wind==='hail'?.715:here.wind==='idle'&&here.time==='day'?.27:0;
  useHinge(-lift,r=>{screen.sash.rotation.x=r;});
  return <primitive object={screen.root} dispose={null}/>;
}

// Each leaf, including its studs, iron cramp and ring, is a single draw.
function leaf(side:number,tie:boolean){
  const g=new Inlay(),c=-side*.516;
  g.box([c,1.204,0],[1.029,2.3,.093],'#58251e');
  for(let i=0;i<9;i++){
    const x=c+(i-4)*.113;
    g.box([x,1.205,-.049],[.11,2.297,.017],['#843425','#953d2e','#7b3025'][i%3]);
    g.box([x-.053,1.205,-.058],[.004,2.292,.004],'#bb6942');
  }
  for(const x of [c+.453,c-.453])g.box([x,1.201,-.069],[.088,2.294,.055],'#69271c');
  for(const y of [.257,.72,1.192,1.955,2.218]){
    g.box([c,y,-.095],[1.019,.115,.061],'#692c22');
    g.box([c,y+.057,-.126],[1.02,.01,.013],'#ae6538');
    for(let i=-3;i<=3;i++)g.bead([c+i*.144,y,-.126],[.015,.015,.009],'#bf9153');
  }
  for(const x of [c-.27,c+.27]){
    g.box([x,1.19,-.164],[.069,.241,.103],'#694524');
    g.box([x,1.19,-.214],[.065,.235,.024],'#c6954d');
    for(const y of [1.106,1.272])g.bead([x,y,-.23],[.014,.014,.008],'#ffda83');
  }
  const x=c-side*.28;
  g.ring([x,1.586,-.075],.12,.014,'#b58648');
  g.bead([x,1.58,-.09],[.103,.11,.046],'#926133');
  g.bead([x,1.567,-.14],[.047,.058,.029],'#d5a866');
  g.ring([x,1.461,-.151],.094,.013,'#e0ac5a');
  if(tie){
    g.line([[x-.018,1.365,-.134],[x+.016,1.381,-.153],[x,1.356,-.169],[x+.018,1.319,-.185]],.009,'#bd2415');
    g.bead([x+.018,1.307,-.187],[.023,.024,.024],'#e1b862');
    for(let i=-3;i<=3;i++)g.line([[x+.018,1.29,-.19],[x+.013*i,1.22,-.23],[x+.013*i,1.038+.004*i,-.263]],.007,'#cc3022');
  }
  return g.mesh(side>0?'gate-right':'gate-left',.73,.066);
}
function FloweredPath({low}:{low:boolean}){
  const model=useMemo(()=>returnLane(low),[low]);
  return <LifeObject model={model}/>;
}

function Bar({open,shift,petal}:{open:boolean;shift:number;petal:boolean}){
  const bar=useMemo(()=>{
    const g=new Inlay();
    g.box([0,0,0],[1.94,.079,.062],'#542a1e',.005);
    g.box([0,.035,-.031],[1.923,.006,.005],'#be8752');
    for(const sign of [-1,1]){
      g.box([sign*.946,0,0],[.052,.085,.071],'#c29452',.005);
      g.box([sign*.906,0,0],[.008,.083,.067],'#8e653c');
      g.bead([sign*.946,0,-.037],[.012,.012,.004],'#e3bc77');
    }
    if(open)for(const x of [.377,.416,.465]){
      g.box([x,0,0],[.018,.082,.068],'#c78a49');
      g.bead([x,0,-.037],[.007,.007,.004],'#f4d08d');
    }
    if(petal)g.bead([.173,.043,-.041],[.026,.006,.019],'#f49594');
    return g.mesh('gate-bolt',.63,.112);
  },[open,petal]);
  return <group position={open?[-.251,1.025,-1.051]:[shift,1.19,-.272]} rotation={open?[.214,0,1.668]:[0,0,0]}>
    <LifeObject model={bar}/>
  </group>;
}
function Gate({here}:{here:Encounter}){
  const day=here.time==='day',key=here.door;
  const ajar=key==='idle'&&day,open=key==='open';
  const compact=useGarden(s=>s.qualityLevel==='low');
  const frame=useMemo(()=>doorJoinery(false,compact),[compact]);
  const left=useRef<Group>(null),right=useRef<Group>(null);
  const a=useMemo(()=>leaf(-1,false),[]),b=useMemo(()=>leaf(1,key==='ask'||ajar),[key,ajar]);
  useLayoutEffect(()=>frame.dispose,[frame]);
  useHinge(open?.742:ajar?.692:0,r=>{
    if(left.current)left.current.rotation.y=r;
    if(right.current)right.current.rotation.y=ajar?0:-r;
  });
  const shift=key==='ask'?.312:0;
  return <>
    <mesh geometry={frame.wood} receiveShadow><meshStandardMaterial vertexColors roughness={.78} onBeforeCompile={moonFinish}/></mesh>
    <mesh geometry={frame.silk}>{day?<meshStandardMaterial color="#ffd1a0" side={DoubleSide}/>:
      <meshBasicMaterial toneMapped={false} onBeforeCompile={silkFinish} side={DoubleSide}/>}</mesh>
    {!day&&<Glow places={lanternGlow} ground={0} local/>}
    <group ref={left} position={[-1.035,0,-.109]}><LifeObject model={a}/></group>
    <group ref={right} position={[1.035,0,-.109]}><LifeObject model={b}/></group>
    <Bar open={open||ajar} shift={shift} petal={here.result==='elegy'}/>
    {(open||ajar)&&<FloweredPath low={compact}/>}
  </>;
}
export default function LifeRoom({here}:{here:Encounter}){
  if(here.place==='yihongyuan')return <Gate here={here}/>;
  if(here.place==='dicuiting')return <Pavilion here={here}/>;
  return <WritingTable here={here}/>;
}
