import {useMemo,useEffect,useLayoutEffect} from 'react';
import {useFrame} from '@react-three/fiber';
import {CatmullRomCurve3,Group,Mesh,MeshStandardMaterial,TubeGeometry,Vector3} from 'three';
import type {StageShot} from './stagePhase';
import {coloredParts} from './coloredParts';
import {craneFlight,stageWaterY} from './craneFlight';

export {craneFlight};

export function whiteCrane(waterY=stageWaterY){
  const {quill,feather,add,bake}=coloredParts();
  const root=new Group();
  const paper=new MeshStandardMaterial({vertexColors:true,roughness:.79,emissive:'#302f2e'});
  const part=(parent:Group,name:string,x=0,y=0,z=0)=>{
    const mesh=new Mesh(bake(),paper);
    mesh.name=name;
    const pivot=new Group();
    pivot.position.set(x,y,z);
    pivot.add(mesh);parent.add(pivot);
    return pivot;
  };
  const white='#fffbee',ivory='#f2efe3',ink='#222936',shadow='#bec7ca';
  feather(ivory,[0,0,0],[.305,.112,.124],0,0,24);
  feather(white,[.066,.031,0],[.192,.10,.119],.061,0,22);
  for(let i=-3;i<=3;i++){
    feather(Math.abs(i)===3?shadow:ivory,[-.272,.014+i*i*.002,i*.019],[.149,.017,.023],-.11,-.079*i,12);
  }
  part(root,'crane-torso');

  const n=new CatmullRomCurve3([new Vector3(-.07,0,0),new Vector3(.042,.028,0),
    new Vector3(.206,.078,0),new Vector3(.361,.091,0),new Vector3(.452,.101,0)]);
  add(new TubeGeometry(n,22,.032,10,false),ink);
  const cap=n.clone();for(const p of cap.points)p.y+=.011;
  add(new TubeGeometry(cap,22,.026,10,false),white);
  feather(ink,[.46,.099,0],[.071,.044,.042],.055,0,18);
  feather(white,[.441,.116,0],[.061,.036,.042],.093,0,18);
  feather('#c43129',[.469,.142,0],[.041,.017,.03],.03,0,18);
  for(const s of [-1,1]){
    feather('#472825',[.484,.112,.038*s],[.012,.01,.006],0,0,15);
    feather(white,[.488,.114,.044*s],[.0029,.0029,.0019]);
  }
  quill('#b7a464',[.502,.097,0],[.693,.105,0],.018,.001);
  quill('#6d6643',[.511,.092,0],[.672,.102,0],.012,.0008);
  const head=part(root,'crane-neck',.149,.038);

  const limbs=[-1,1].map(s=>{
    quill('#45505b',[0,0,0],[-.01,-.197,0],.012,.008);
    feather(ink,[-.01,-.202,0],[.012,.016,.012]);
    quill('#3d4247',[-.01,-.206,0],[-.045,-.433,s*.006],.008,.006);
    for(let i=-1;i<=1;i++)quill(ink,[-.045,-.433,s*.006],[-.049+i*.026,-.494,s*.006+i*.01],.004,.001);
    const leg=part(root,'crane-leg',-.114,-.051,s*.035);

    // Shoulder coverts and the dark overlapping secondaries form the
    // inner wing. Outside the wrist, each primary has its own swept tip.
    feather(white,[.007,.009,.233*s],[.165,.056,.307],0,-s*.06,22);
    for(let i=0;i<10;i++){
      const u=i/9,z=(.076+.414*u)*s;
      feather(i%2?'#39404a':ink,[-.122+.054*u,-.004,z],[.219-.04*u,.02,.046],.019,s*.28,13);
      feather(i%2?white:'#deded8',[-.043+.029*u,.032,z],[.145,.019,.045],.07,s*.22,13);
      feather(i%2?ivory:'#d6d9d6',[-.052+.029*u,-.025,z],[.136,.018,.046],.015,s*.22,12);
    }
    const arm=part(root,'crane-upper-wing',.051,.052,s*.03);
    feather(ivory,[.025,.006,s*.176],[.121,.042,.249],.064,-s*1.41,18);
    for(let i=0;i<10;i++){
      const u=i/9;
      const a=s*(.54+1.15*u);
      const span=.235+.119*Math.sin(u*2.62);
      const x=.058-.667*span*Math.cos(a),z=.135*s+.84*span*Math.sin(a);
      feather(i%2?'#e5e6dd':white,[x,.003+.0019*i,z],[span,.016,.059],0,a,14);
      feather(i%2?ivory:'#d1d5cd',[x*.68,-.009,z*.782],[span*.69,.023,.05],-.018,a,12);
    }
    feather(white,[.095,.016,s*.14],[.216,.033,.055],.012,-s*1.51,17);
    const wrist=part(arm,'crane-primaries',.013,0,.437*s);
    return {arm,wrist,leg,s};
  });
  const pose=(t:number)=>{
    const p=craneFlight(t,waterY);
    root.position.set(p.x,p.y,p.z);
    root.rotation.set(0,.31,p.pitch,'YXZ');
    head.rotation.z=p.neck;
    for(const {arm,wrist,leg,s} of limbs){
      arm.rotation.x=-s*p.up;
      wrist.rotation.x=-s*p.flex;
      wrist.rotation.y=-s*.16*Math.abs(p.flex);
      leg.rotation.z=-p.leg;
    }
  };
  return {root,pose,dispose(){
    root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()});
    paper.dispose();
  }};
}

export function Crane({phase,waterY=stageWaterY}:Pick<StageShot,'phase'>&{waterY?:number}){
  const bird=useMemo(()=>whiteCrane(waterY),[waterY]);
  const update=()=>bird.pose(phase.current);
  useEffect(()=>bird.dispose,[bird]);
  useLayoutEffect(update);
  useFrame(update);
  return <primitive object={bird.root} dispose={null}/>;
}
