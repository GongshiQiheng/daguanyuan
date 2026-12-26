import {Float32BufferAttribute,Vector3,type Mesh} from 'three';
import {faceMarks} from './complexion';
import {ease} from './staging';

// Small displacements in millimetres, relative to the shaped eye sockets
// and the individual lip seam. The eyelid, lash and eyeball fit is fixed.
type Sculpt={
  cheek:number;jaw:number;chin:number;tip:number;wing:number;
  lip:number;corner:number;temple:number;
};
const features:Record<string,Sculpt>={
  daiyu:   {cheek:-.68,jaw:-1.35,chin:3.2,tip:-.51,wing:-1.34,lip:-1.12,corner:-.35,temple:-1},
  qingwen: {cheek:-.91,jaw:2.86,chin:3.3,tip:-2.4,wing:.68,lip:1.61,corner:1.12,temple:.25},
  baochai: {cheek:2.26,jaw:1.17,chin:1.1,tip:-.83,wing:.43,lip:1.6,corner:.56,temple:.44},
  baoyu:   {cheek:.4,jaw:3.23,chin:-1.24,tip:1.61,wing:.75,lip:1.32,corner:.34,temple:.78},
  xiaohong:{cheek:1.73,jaw:-2.67,chin:1.3,tip:1.41,wing:-.89,lip:-.4,corner:.71,temple:-.86},
  zhuier:  {cheek:2.61,jaw:1.56,chin:1.98,tip:-1.66,wing:.82,lip:-1.1,corner:.31,temple:.43},
};

// Refit the lower lip by the original jaw weights. A second independent
// shape rounds the lips between syllables, leaving the teeth at rest.
export function sculptDemoFace(face:Mesh,id:string){
  const index=face.morphTargetDictionary?.speak;
  const geo=face.geometry,marks=faceMarks(geo),s=features[id],targets=geo.morphAttributes.position;
  if(!s||index===undefined||!geo.morphTargetsRelative||!marks||!targets?.[index])return;
  const open=targets[index],source=geo.attributes.position;
  const points=new Float32BufferAttribute(new Float32Array(source.count*3),3);
  const rounded=new Float32BufferAttribute(new Float32Array(source.count*3),3);
  const field=(x:number,y:number)=>Math.exp(-1.833*(x*x+y*y));
  for(let i=0;i<open.count;i++){
    const x=1000*source.getX(i),y=1000*source.getY(i),z=1000*source.getZ(i);
    const u=Math.abs(x),sign=x<0?-1:1;
    const lip=y-marks.x-.0046*x*x;
    const front=ease(z,36,83);
    const flesh=ease(z,-7,38);
    const cheek=field((u-49)/24,(y-8)/24)*flesh;
    const jaw=field((u-41)/35,(y+32)/34)*flesh;
    const temple=field((u-62)/22,(y-15)/47)*flesh;
    const chin=field(u/44,(y+52)/25)*flesh;
    const bridge=field((u-8)/11,(y-marks.y+2)/19)*front*ease(u,0,7);
    const tip=field(u/13,(y-marks.y-2)/14)*front;
    const mouth=field((u-18)/17,lip/15)*front;
    const center=field(u/31,lip/15)*front;
    const close=(1-ease(u,9,32))*ease(z,65,91)*open.getY(i);
    const dx=(s.cheek*cheek+s.jaw*jaw+s.temple*temple)*ease(u,0,34)+s.wing*bridge+s.lip*mouth*ease(u,0,17);
    const dy=s.chin*chin+s.corner*mouth;
    const dz=.42*s.cheek*cheek+.24*s.jaw*jaw-.18*s.chin*chin+s.tip*tip;
    points.setXYZ(i,(x+sign*dx)*.001,(y+dy)*.001-.027*close,(z+dz)*.001);
    rounded.setXYZ(i,-sign*.0038*mouth*ease(u,0,16),-.00057*mouth,.0033*center);
  }
  rounded.name='round';
  geo.setAttribute('position',points);
  geo.morphAttributes.position=[...targets,rounded];
  face.morphTargetDictionary={...face.morphTargetDictionary,round:targets.length};
  face.morphTargetInfluences=[...(face.morphTargetInfluences??[]),0];
}

// Each swept lock is an independent island in the joined hair mesh. Use
// the connected components instead of vertex numbers, which Draco reorders.
// All edits stay on this instance's position accessor.
export function dressDemoHair(hair:Mesh,id:string){
  const geo=hair.geometry,{position:p}=geo.attributes,index=geo.index;
  if(!index)return;
  const labels=Int32Array.from({length:p.count},(_,i)=>i);
  function root(i:number){
    while(labels[i]!==i){labels[i]=labels[labels[i]];i=labels[i]}
    return i;
  }
  for(let i=0;i<index.count;i+=3){
    const a=root(index.getX(i));
    labels[root(index.getX(i+1))]=a;
    labels[root(index.getX(i+2))]=a;
  }
  const low=new Map<number,Vector3>(),high=new Map<number,Vector3>();
  const point=new Vector3();
  for(let i=0;i<p.count;i++){
    const key=root(i);
    labels[i]=key;
    point.fromBufferAttribute(p,i);
    if(!low.has(key)){low.set(key,point.clone());high.set(key,point.clone())}
    else{low.get(key)!.min(point);high.get(key)!.max(point)}
  }
  const positions=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    const key=labels[i],a=low.get(key)!,b=high.get(key)!;
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const side=x<0?-1:1;
    if(id==='daiyu'&&a.y>.085&&b.y>.169&&b.z<-.017){
      // Wind the two high rolls behind one another, under the jade comb.
      // The outer roll lies lower and the inner one closes the central gap.
      x=x*.678-.008-.016*side+.23*(y-.128);
      y=y*.855-.014-.008*side;
      z=z-.039+.011*side;
    }else if(id==='zhuier'&&a.y>.086&&b.y>.17&&b.z<.008){
      x*=.908;
      y=.853*y+.004;
      z-=.009;
    }else if(id==='qingwen'&&a.y>.103&&b.y>.19&&b.z<0){
      x=.866*x+.004;
      y=.853*y+.011;
      z-=.009;
    }else if(a.y>.034&&b.y<.099&&b.z<.083&&a.z>.016&&Math.max(Math.abs(a.x),Math.abs(b.x))<.075){
      // Free the tails of the eyebrows from the fine temple strands.
      const tip=1-ease(y,.055,.092);
      y+=.009*tip;
      x+=side*.004*tip;
      z-=.006*tip;
    }
    positions.setXYZ(i,x,y,z);
  }
  geo.setAttribute('position',positions);
  geo.computeBoundingSphere();
}
