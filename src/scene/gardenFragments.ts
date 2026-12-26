import {BufferAttribute,BufferGeometry} from 'three';
import {galleryApproaches} from './gardenGallery';

const restored=new WeakMap<BufferGeometry,BufferGeometry>();

// The court cache owns the decoded source, while each mounted view uses
// the same fitted copy. Only copies with their own attribute buffers enter
// this cache. Dispose the copy at eviction, never when one view unmounts.
function remember(source:BufferGeometry,fitted:BufferGeometry){
  function forget(){
    source.removeEventListener('dispose',release);
    fitted.removeEventListener('dispose',forget);
    restored.delete(source);
    restored.delete(fitted);
  }
  function release(){
    forget();
    fitted.dispose();
  }
  restored.set(source,fitted);
  restored.set(fitted,fitted);
  source.addEventListener('dispose',release);
  fitted.addEventListener('dispose',forget);
}

// Only the small position-only delivery loses the timber suspensions and
// all but two faces of the lanterns. Keep the original pole lights intact.
function hangingPapers(source:BufferGeometry){
  const p=source.getAttribute('position'),index=source.index;
  if(!index||p.count!==498||index.count!==1548||Object.keys(source.attributes).length!==1)return source;
  const points=Array.from(p.array),faces:number[]=[];
  for(let j=0;j<index.count;j+=3){
    const a=index.getX(j),x=p.getX(a),z=p.getZ(a);
    if(x>38&&x<110&&z> -65&&z< -54&&p.getY(a)>2.8&&p.getY(a)<3.4)continue;
    faces.push(a,index.getX(j+1),index.getX(j+2));
  }
  // Match the bays in reference_world.covered_walk. Hang the paper just
  // inside the posts and use a single pair where two spans share a beam.
  const spans=[...galleryApproaches.slice(0,3),[71,-63,79,-63],[79,-63,87,-63],...galleryApproaches.slice(3)];
  const paper=(x:number,z:number,h:number)=>{
    // Hexagonal shade, capped at both ends. The wire runs up to the beam.
    const profile=[[3.049,0],[3.105,.022],[3.144,.103],[3.19,.103],[3.257,.138],
      [3.48,.138],[3.553,.103],[3.593,.103],[3.626,.014],[h,.014]];
    const start=points.length/3;
    for(const [row,[y,r]] of profile.entries()){
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        points.push(x+r*Math.cos(a),y,z+r*Math.sin(a));
        const l=start+6*row+i,n=i===5?l-5:l+1;
        if(row)faces.push(l-6,l,n);
        if(row>1)faces.push(l-6,n,n-6);
      }
    }
  };
  for(const [k,[x,z,u,w]] of spans.entries()){
    const dx=u-x,dz=w-z,length=Math.hypot(dx,dz),bays=Math.max(2,Math.floor(length/3));
    for(let j=0;j<bays+Number(k===spans.length-1);j++){
      const t=j/bays,px=x+t*dx;
      for(const s of [-1,1])paper(px-.64*s*dz/length,z+t*dz+.64*s*dx/length,px>71&&px<87?4.43:3.94);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Float32Array(points),3));
  g.setIndex(faces);g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

// The fast overview and detailed courts are loaded independently. Keep
// the decoded source immutable so other camera modes can share it.
function without(source:BufferGeometry,drop:(i:number)=>boolean){
  const index=source.index!,kept:number[]=[];
  for(let j=0;j<index.count;j+=3){
    const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2);
    if(drop(a)&&drop(b)&&drop(c))continue;
    kept.push(a,b,c);
  }
  if(kept.length===index.count)return source;
  const g=source.clone();
  g.setIndex(kept);
  return g;
}

export function fitGardenFragments(source:BufferGeometry,name:string){
  const cached=restored.get(source);
  if(cached)return cached;
  const p=source.getAttribute('position'),index=source.index;
  if(!index||!p)return source;
  let fitted=source;
  if(name.startsWith('landscape_lantern'))fitted=hangingPapers(source);
  // A distant tree sits directly under Tubi's upper flight. All but four
  // faces of its trunk were lost, leaving a spike among isolated leaves.
  if(name==='Mobile_aojingxiguan_plants'&&p.count===424&&index.count===432){
    const ground:number[]=[];
    for(let j=0;j<index.count;j+=3){
      const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2);
      if(Math.max(p.getY(a),p.getY(b),p.getY(c))<.1)ground.push(a,b,c);
    }
    fitted=source.clone();
    fitted.setIndex(ground);
  }
  // Distant carved finials survived the simplification without the posts.
  // The near bridge already has both rails, including complete finials.
  if(name==='Mobile_landscape_paving'&&p.count===10946&&index.count===33252){
    fitted=without(source,i=>p.getY(i)>1.22&&p.getZ(i)>58.8&&p.getZ(i)<75.2&&Math.abs(Math.abs(p.getX(i)+36)-1.4)<.14);
  }
  // The innermost course is an open sheet. Bury its free edge in the
  // shore fill beside Aojing, leaving the crest and the wet side intact.
  if(name==='Mobile_landscape_bankstone'&&p.count===4296&&index.count===9666){
    fitted=source.clone();
    const row=fitted.getAttribute('position');
    for(let i=0;i<p.count;i++){
      if(Math.abs(p.getY(i)-.109)>.004||Math.abs(p.getX(i)-54)>19.5||
        p.getZ(i)< -101||p.getZ(i)> -96)continue;
      row.setY(i,-.014);
    }
  }
  // The old ellipse of reeds crosses the paved lane at the gate. Remove
  // only the two stems (and their leaves and heads) in the 2.8 metre walk.
  if(name.includes('luxuean')&&/_(?:bamboo|thatch|plants|lightleaf)\d*$/.test(name)){
    fitted=without(source,i=>Math.abs(p.getX(i))<1.4&&p.getZ(i)>7.8&&p.getY(i)<2.45);
  }
  if(fitted!==source)remember(source,fitted);
  return fitted;
}

export const paperLights=`
if(vPigment.x>38. && vPigment.x<110. && vPigment.z> -65. && vPigment.z< -54.){
 float h=vPigment.y;
 float shade=step(3.19,h)*(1.-step(3.553,h));
 float trim=step(3.174,h)*(1.-step(3.564,h));
 float folds=.90+.085*cos(144.*h);
 vec3 frame=mix(vec3(.077,.026,.012),vec3(.39,.175,.047),trim);
 diffuseColor.rgb=mix(frame,vec3(.93,.573,.228)*folds,shade);
 totalEmissiveRadiance*=shade*.52*folds;
}
`;
