/**
 * Low-poly exterior for the welcome camera. The previous mobile export had
 * already decimated the gate piers, balcony and joinery to disconnected faces.
 * Rebuild these parts from the authored bays in blender/r8_architecture.py,
 * qing_enclosures.py and reference_world.py, using the same place transform.
 * Coordinates below are local glTF [east, up, south]. This is a visual LOD,
 * with thicker lines for the distant silhouette. It adds no historical claims.
 */
import {Color,Vector3} from 'three';

const halls=[
 // x, z, width, depth, eave height, floor, bays, open roof ring
 [0,-2,32,16,6.2,0,5,true], [0,-2,25.4,10.4,4.65,9.15,5,false],
 ...[-29,29].flatMap(x=>[[x,-4,14,9,3.8,0,3,true],[x,-4,10.4,5.6,3.1,5.9,3,false]]),
 [0,-36,28,14,6.1,.6,5,false],[0,-68,21,9,4.5,0,5,false],
];
const signs=[-1,1];
const corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
const faces=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,2,3,7,2,7,6,0,4,7,0,7,3,1,2,6,1,6,5];
const palette={
 wood:'#ab3829',darkwood:'#563d32',stone:'#a2a699',cutstone:'#e6e1ca',
 latticewood:'#257368',gold:'#f3be58',goldroof:'#c99642',goldtile:'#b87c28',goldtiledark:'#916236',
 goldtilelight:'#f7d46d',lantern:'#d75129',
};

export function buildTowerExterior(doc,manifest){
 const root=doc.getRoot(),tower=root.listNodes().find(n=>n.getExtras().placeId==='daguanlou'&&n.getExtras().entityType==='place');
 if(!tower)throw Error('Missing Daguanlou overview root');
 const parts=new Map();
 const emit=(key,points,indices)=>{
  if(!parts.has(key))parts.set(key,{position:[],indices:[]});
  const part=parts.get(key),base=part.position.length/3;
  for(const p of points)part.position.push(...p);
  for(const i of indices)part.indices.push(i+base);
 };
 function box(key,x,y,z,w,h,d){
  emit(key,corners.map(([a,b,c])=>[x+a*w/2,y+b*h/2,z+c*d/2]),faces);
 }
 function beam(key,a,b,width,depth=width){
  const p=new Vector3(...a),q=new Vector3(...b),axis=q.clone().sub(p).normalize();
  const u=new Vector3(0,Math.abs(axis.y)<.99?1:0,Math.abs(axis.y)<.99?0:1).cross(axis).normalize();
  const v=axis.clone().cross(u);
  emit(key,corners.map(([i,j,k])=>(k<0?p:q).clone().addScaledVector(u,i*width/2).addScaledVector(v,j*depth/2).toArray()),faces);
 }
 function spindle(key,x,y,z,profile,n=8){
  const points=[],indices=[];
  for(const [j,[height,radius]] of profile.entries()){
   for(let i=0;i<n;i++){
    const angle=(i+.5)*2*Math.PI/n;
    points.push([x+radius*Math.cos(angle),y+height,z+radius*Math.sin(angle)]);
    if(j){const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;indices.push(a,a+n,b,b,a+n,b+n);}
   }
  }
  // Both ends seat inside another member, no internal faces.
  emit(key,points,indices);
 }
 function rail(x,z,endX,endZ,y,stone=false){
  const count=Math.max(2,Math.floor(Math.hypot(endX-x,endZ-z)/1.28));
  const w=stone?.18:.12,h=stone?.92:1.05,key=stone?'cutstone':'wood';
  for(let i=0;i<=count;i++){
   const u=x+(endX-x)*i/count,v=z+(endZ-z)*i/count;
   box(key,u,y+h*.53,v,w,h*1.07,w);
   box(stone?'cutstone':'gold',u,y+h*1.10,v,w*1.33,w*.95,w*1.33);
  }
  for(const t of [.16,.78,1])beam(key,[x,y+h*t,z],[endX,y+h*t,endZ],w*.9,w*.80);
  if(stone)beam('stone',[x,y+.39,z],[endX,y+.39,endZ],w*.44,.34);
 }
 // The mobile roof shell originally joined the two raised hip ends in
 // one straight span. Recover the transverse sweep from r8_architecture.
 const shells=[];
 function hipRoof(x,z,w,d,y,skirt,gate=false){
  const width=gate?w:w+.3,depth=gate?d:d+.65,hw=width/2+1.05,hd=depth/2+1.05;
  const rise=Math.max(gate?.8:2.25,depth*.4),ridge=Math.max(.2,(width-depth)/2);
  const start=skirt?.58:0,rows=gate?5:skirt?5:10;
  shells.push({x,z,hw,hd,y,rise});
  if(!skirt){
   box('goldtiledark',x,y+rise+.16,z,ridge*2+.50,.34,.36);
   box('goldtilelight',x,y+rise+.36,z,ridge*2+.52,.09,.34);
   for(const sx of signs){
    beam('goldtiledark',[x+sx*(ridge-.20),y+rise+.13,z],[x+sx*(ridge+.40),y+rise+.70,z],.26,.31);
    box('goldtile',x+sx*(ridge+.28),y+rise+.65,z,.4,.23,.30);
    beam('goldtilelight',[x+sx*(ridge+.18),y+rise+.77,z],[x+sx*(ridge+.31),y+rise+.99,z],.12);
   }
  }
  const us=[-1,-.96,-.89,-.76,-.52,0,.52,.76,.89,.96,1];
  for(const side of signs)for(const hip of [false,true]){
   const point=(u,t,lift=0)=>{
    const high=y+rise*(1-t)**1.45+.20*t**9+.54*t**7*u**10+lift;
    const span=ridge+(hw-ridge)*t;
    return hip?[x+side*span,high,z+u*t*hd]:[x+u*span,high,z+side*t*hd];
   };
   const positions=[],indices=[];
   for(let j=0;j<=rows;j++){
    const t=start+(1-start)*j/rows;
    for(let k=0;k<us.length;k++){
     const v=positions.length;
     positions.push(point(us[k],t));
     if(!j||!k)continue;
     const a=v-us.length-1,b=a+1,c=v-1;
     if((side>0)!==hip){
      indices.push(a,c,v);if(j>1||start||!hip)indices.push(a,v,b);
     }else{
      indices.push(a,v,c);if(j>1||start||!hip)indices.push(a,b,v);
     }
    }
   }
   emit('goldroof',positions,indices);
   // A layered eave, folded along the same curve as the lowest tile row.
   // Sweep each continuous band once rather than stacking short boxes.
   for(const [key,lift,w,h] of [['latticewood',-.248,.27,.33],['goldtiledark',-.055,.30,.18],['goldtilelight',-.372,.293,.054]]){
    const strip=[],triangles=[];
    for(const u of us){
     const [px,py,pz]=point(u,1,lift),index=strip.length;
     for(const [a,b] of [[-1,-1],[-1,1],[1,1],[1,-1]])
      strip.push([px+(hip?a*side*w*.5:0),py+b*h*.5,pz+(hip?0:a*side*w*.5)]);
     if(!index)continue;
     for(let j=0;j<4;j++){
      const a=index+j,b=index+(j+1)%4;
      if((side>0)!==hip)triangles.push(a-4,a,b,b,b-4,a-4);
      else triangles.push(a-4,b,a,b,a-4,b-4);
     }
    }
    emit(key,strip,triangles);
   }
   if(hip)continue;
   for(const sx of signs){
    let prev=point(sx,start,.14);
    for(let j=1;j<=rows;j++){
     const curr=point(sx,start+(1-start)*j/rows,.14);
     beam('goldtiledark',prev,curr,.24,.23);prev=curr;
    }
    beam('goldtilelight',prev,[prev[0]+sx*.28,prev[1]+.36,prev[2]+side*.23],.16);
   }
  }
 }
 // The name of the principal building is attested in chapter 18. The plaque
 // and its right-to-left inscription are staged. Original simplified stroke
 // paths below are drawn on a 20-unit grid, without a font or image asset.
 const title=[
  // 大
  [[1,7,19,7],[10,1,9.7,7,8,12,5,16,1,18.8],[10,7,12,11.5,15,15.5,19,18.6]],
  // 观
  [[.7,3.3,7.9,2.9,8.5,3.4,7.6,7.1,5.9,11.2,3.8,14.6,.5,17.7],[1.4,6.4,4.2,9.2,6.8,12.4,8.4,15.2],
   [10.9,13.3,10.9,1.6,18.4,1.6,18.4,13.2],[14.7,4.4,14.5,9.4,13.5,13.8,11.2,17,7.8,19.4],
   [15.3,10.8,15.3,17.3,15.9,18.4,18.7,18.4,19.2,17.9,19.6,15.6]],
  // 楼
  [[.5,5.7,6.4,5.7],[3.5,.6,3.5,19.5],[3.5,6,2.1,10.1,.2,14.1],[3.8,7.2,6.1,10.2],
   [8.2,1,10.4,3.4],[18.3,.9,15.8,3.6],[7.1,4.9,19.2,4.9],[13.1,.4,13.1,9.1],
   [12.8,5,10,7.5,7.1,9.3],[13.4,5,16.4,7.4,19.3,8.8],
   [11.6,9.7,10.5,12,8.9,14.6,12,15.6,15.2,16.9,18.7,19.3],
   [16.5,12,15.4,14.6,13.7,16.5,10.8,18.3,6.6,19.5],[6.7,12,19.7,12]],
 ];
 function plaque(x,y,z,letters){
  box('gold',x,y,z,4.44,1.35,.19);
  box('latticewood',x,y,z+.065,4.32,1.21,.14);
  box('darkwood',x,y,z+.112,4.10,1.10,.083);
  function stroke(a,b,width,key='gold'){
   const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
   const u=dx*width/(2*l),v=dy*width/(2*l);
   const points=[a,b].flatMap(([px,py],k)=>signs.map(s=>[
    x+px+(2*k-1)*u-v*s,y+py+(2*k-1)*v+u*s,z+.175,
   ]));
   emit(key,points,[0,2,3,0,3,1]);
  }
  if(letters){
   for(const [i,lines] of title.entries()){
    const at=(a,b)=>[1.32*(1-i)+(a-10)*.055,(10-b)*.047];
    for(const line of lines){
     const path=[],indices=[];
     const p=Array.from({length:line.length/2},(_,k)=>at(line[k*2],line[k*2+1]));
     const normal=p.slice(1).map(([a,b],k)=>new Vector3(p[k][1]-b,a-p[k][0],0).normalize());
     for(const [k,[px,py]] of p.entries()){
      const n=normal[k]??normal[k-1],joint=n.clone().add(normal[k-1]??n).normalize();
      const half=[.053,.043,.032][i]/Math.max(.62,n.dot(joint));
      for(const s of signs)path.push([x+px+s*joint.x*half,y+py+s*joint.y*half,z+.175]);
      const j=2*k;
      if(k)indices.push(j-2,j,j+1,j-2,j+1,j-1);
     }
     emit('gold',path,indices);
    }
   }
   return;
  }
  // The ceremonial gate carries a geometric lozenge only.
  for(const sx of signs)for(const sy of signs){
   stroke([0,.41*sy],[1.24*sx,0],.069);
   stroke([.92*sx,.35*sy],[1.73*sx,0],.053);
   stroke([0,.19*sy],[.52*sx,0],.09);
  }
 }
 for(const [x,z,w,d,h,f,bays,skirt] of halls){
  const top=f+h;
  box('stone',x,f+.20,z,w+1.8,.4,d+1.8);
  box('cutstone',x,f+.455,z,w+2,.15,d+2);
  hipRoof(x,z,w,d,top+.94,skirt);
  for(const sz of signs){
   const face=z+sz*(d/2+.36),wall=z+sz*(d/2-1.25);
   box('darkwood',x,top-.29,face,w+.40,.20,.36);
   box('wood',x,top-.075,face,w+.48,.28,.37);
   box('latticewood',x,top+.54,face,w+.58,.27,.69);
   box('gold',x,top-.38,face,w+.41,.05,.39);
   for(let i=0;i<=bays;i++){
    const cx=x-w/2+w*i/bays,large=w>20,r=large?.22:.17;
    spindle('wood',cx,f,face,[[.62,r],[h,r*.86]]);
    box('cutstone',cx,f+.62,face,r*2.75,.28,r*2.75);
    box('darkwood',cx,f+.86,face,r*2.22,.23,r*2.22);
    box('gold',cx,top-.61,face,r*2,.10,r*2);
    // Stepped brackets support the painted fascia, including a projecting arm.
    for(const [dy,width,depth,key] of [[-.35,.74,.43,'latticewood'],[-.18,1.09,.71,'wood'],[.01,1.44,.94,'latticewood']])
     box(key,cx,top+dy,face+sz*.18,width,.17,depth);
    box('gold',cx,top-.23,face+sz*.51,.32,.22,.17);
    if(sz>0){
     // Crown each front column with a pair of outstretched corbels. The
     // caps project beyond the existing blue beam, beneath the lifted roof.
     const lift=.54*Math.abs((cx-x)/(w/2+1.2))**10;
     for(const s of signs){
      beam('latticewood',[cx,top-.34,face+.36],[cx+s*.72,top+.39+lift,face+.89],.21,.23);
      box('gold',cx+s*.68,top+.38+lift,face+.925,.27,.105,.24);
     }
     box('latticewood',cx,top+.51+lift,face+.73,1.84,.16,.75);
     box('wood',cx,top+.19+lift,face+.78,.34,.37,.64);
     box('gold',cx,top+.21+lift,face+1.11,.19,.16,.074);
    }

   }
   for(let i=0;i<bays;i++){
    const cx=x+(w-1)*((i+.5)/bays-.5),mid=i===Math.floor(bays/2),front=wall+sz*.45;
    const opening=mid?3.3:Math.min((w-1)/bays*.59,2.65);
    const low=f+(mid?.59:1.30),high=f+Math.min(mid?3.45:3.55,h+.40);
    for(const side of signs)box('wood',cx+side*opening/2,(low+high)/2,front,.14,high-low+.18,.14);
    for(const v of [low,high])box('darkwood',cx,v,front,opening+.24,.14,.16);
    if(!mid){
     for(const off of [-1,0,1])box('latticewood',cx+off*opening*.27,(low+high)/2,front,.07,high-low,.10);
     for(const v of [.22,.5,.78])box('latticewood',cx,low+(high-low)*v,front,opening,.066,.10);
     box('cutstone',cx,low-.09,front+sz*.046,opening+.48,.15,.35);
     box('wood',cx,high+.072,front+sz*.065,opening+.45,.13,.31);
     for(const side of signs){
      box('darkwood',cx+side*(opening*.5+.11),(low+high)/2,front-.045*sz,.088,high-low+.20,.22);
      if(sz>0&&w>18)for(const head of [low+.25,high-.25])
       box('gold',cx+side*opening*.5,head,front+sz*.079,.16,.085,.04);
     }
    }else{
     // Folded end leaves preserve a clear opening to the central passage.
     for(const k of signs){
      box('wood',cx+k*opening*.40,(low+high)/2,front,opening*.18,high-low,.115);
      box('gold',cx+k*opening*.35,low+(high-low)*.47,front+sz*.08,.11,.16,.09);
     }
     if(w===32&&sz>0)plaque(cx,4.54,face+.18,true);
    }
    if(w>20&&sz>0){
     const lx=x+w*((i+.5)/bays-.5),ly=top-.96;
     spindle('lantern',lx,ly,face,[[0,.19],[.15,.31],[.45,.31],[.61,.19]]);
     for(const v of [0,.61])box('gold',lx,ly+v,face,.42,.085,.42);
     box('wood',lx,ly-.13,face,.08,.24,.08);
    }
   }
   box('wood',x+sz*(w/2+.10),top-.1,z,.27,.31,d+1.08);
   const sideBays=Math.max(1,Math.round((d-2.5)/3.2));
   for(let i=0;i<sideBays;i++){
    const p=x+sz*(w/2-.23),q=z+(d-2.5)*((i+.5)/sideBays-.5);
    const r=Math.min((d-2.5)/sideBays*.59,2.65)/2;
    const bottom=f+1.30,head=f+Math.min(3.55,h+.40);
    for(const k of [-1,0,1])box('wood',p,(bottom+head)/2,q+r*k,.10,head-bottom,.095);
    for(const k of [bottom,(bottom+head)/2,head])box('darkwood',p,k,q,.10,.095,r*2+.1);
   }
   if(f===0||f===.6)for(let i=1;i<=2;i++){
    const side=x+sz*(w/2+.10);
    spindle('wood',side,f,z+d*(i/3-.5),[[.50,.16],[h,.13]]);
   }
  }
 }
 // The white stone forecourt leaves a nine-metre approach open in the middle.
 box('stone',0,.27,12,36,.54,9);
 for(const s of signs){
  rail(s*5,16.5,s*17.8,16.5,.62,true);rail(s*17.8,16.5,s*17.8,7.5,.62,true);
  rail(-13.5,-2+s*6.2,13.5,-2+s*6.2,9.7);
  rail(s*13.5,-8.2,s*13.5,4.2,9.7);
  for(const side of signs)rail(s*29-5.8,-4+side*3.68,s*29+5.8,-4+side*3.68,6.46);
  // Keep the narrow galleries continuous all the way to the rear hall.
  for(const [ax,az,bx,bz] of [[s*14,-3,s*22,-3],[s*30,-12,s*30,-65],[s*30,-65,s*12,-65]]){
   beam('wood',[ax,.32,az],[bx,.32,bz],2.4,.19);
   const n=Math.floor(Math.hypot(ax-bx,az-bz)/3);
   for(const sign of signs)for(let i=0;i<=n;i++){
    const x=ax+(bx-ax)*i/n+(ax===bx?sign*1.05:0),z=az+(bz-az)*i/n+(az===bz?sign*1.05:0);
    box('wood',x,2,z,.19,3.6,.19);
   }
  }
 }
 for(let i=0;i<4;i++)box('cutstone',0,.51-i*.12,17+i*.42,9,1/5,1);
 for(let i=0;i<5;i++)box('cutstone',0,.65-i*.12,-27+i*.48,10,.22,1.1);
 // Gate piers stand independently. No triangles connect the square bases.
 for(const x of [-11,-5,5,11]){
  const h=Math.abs(x)===5?7.55:5.55;
  box('cutstone',x,h/2,31,.64,h,.8);
  box('stone',x,.30,31,1.70,.60,1.80);
  box('cutstone',x,.73,31,1.32,.26,1.43);
  box('cutstone',x,1.09,31,.94,.52,1.13);
  for(const v of [4.81,h-.21])box('stone',x,v,31,1.06,.23,1.09);
  for(const v of [5.05,h-.02])box('cutstone',x,v,31,1.47,.22,1.20);
 }
 for(const [w,y] of [[22,5.4],[10,7.6]]){
  box('cutstone',0,y,31,w+.8,.62,.8);
  box('latticewood',0,y,31,w-.25,.36,.86);
  for(const v of [-.19,.19])box('gold',0,y+v,31,w-.25,.044,.89);
  hipRoof(0,31,w+1.2,1.3,y+.5,false,true);
 }
 // Shallow covered path across the join between the landing and the gate.
 box('stone',0,.125,31.7,7.2,.23,5.8);
 plaque(0,5.16,31.57,false);
 // Stone plinth, weathering course, tile cap and piers follow all eight
 // spans of the vermilion precinct wall. Preserve every authored passage.
 const walls=[[-37,-76,37,-76]];
 for(const s of signs){
  walls.push([s*14,26,s*37,26],[s*37,26,s*37,s<0?-25:-46],[s*37,-62,s*37,-68]);
  if(s<0)walls.push([-37,-37,-37,-46]);
 }
 for(const [x,z,endX,endZ] of walls){
  for(const [key,y,w,h] of [['stone',.215,.70,.43],['cutstone',.47,.74,.10],['goldtiledark',2.57,.64,.18],['goldtile',2.91,.54,.15]])
   beam(key,[x,y,z],[endX,y,endZ],w,h);
  const n=Math.ceil(Math.hypot(endX-x,endZ-z)/7.9);
  for(let i=0;i<=n;i++){
   const a=x+(endX-x)*i/n,b=z+(endZ-z)*i/n;
   box('wood',a,1.52,b,.63,2.25,.63);
   box('stone',a,.32,b,.84,.63,.84);
   box('cutstone',a,.68,b,.78,.12,.78);
   box('goldtiledark',a,2.64,b,.81,.18,.81);
   box('goldtile',a,2.84,b,.77,.22,.77);
  }
 }
 const replaced={};
 // Preserve all unrelated wall and gallery roof triangles. The mobile
 // source stores all golden shells in a single primitive.
 function retainPaths(p){
  const xyz=p.getAttribute('POSITION').getArray(),ii=p.getIndices().getArray();
  const inside=i=>shells.some(s=>Math.abs(xyz[i]-s.x)<s.hw+.025&&Math.abs(xyz[i+2]-s.z)<s.hd+.025&&xyz[i+1]>s.y-.015&&xyz[i+1]<s.y+s.rise+.05);
  const kept=[];
  for(let i=0;i<ii.length;i+=3){
   const a=ii[i]*3,b=ii[i+1]*3,c=ii[i+2]*3;
   if(inside(a)&&inside(b)&&inside(c))continue;
   for(const v of [a,b,c])kept.push([xyz[v],xyz[v+1],xyz[v+2]]);
  }
  emit('goldroof',kept,kept.map((_,i)=>i));
  if(!kept.length)throw Error('No enclosure or gallery roofs survived');
 }
 const accessor=(type,array)=>doc.createAccessor().setType(type).setArray(array).setBuffer(root.listBuffers()[0]);
 for(const node of tower.listChildren())for(const p of node.getMesh()?.listPrimitives()??[]){
  const key=p.getMaterial().getName(),part=parts.get(key);
  if(!part)continue;
  if(key==='goldroof')retainPaths(p);
  if(replaced[key])throw Error('Multiple tower materials '+key);
  replaced[key]={before:p.getIndices().getCount()/3,after:part.indices.length/3};
  const m=p.getMaterial().clone();
  m.setBaseColorFactor([...new Color(palette[key]).toArray(),1]);
  p.setMaterial(m);
  for(const s of p.listSemantics())p.setAttribute(s,null);
  p.setAttribute('POSITION',accessor('VEC3',new Float32Array(part.position)));
  p.setIndices(accessor('SCALAR',new Uint32Array(part.indices)));
 }
 if(Object.keys(replaced).length!==parts.size)throw Error('Tower source roles changed '+JSON.stringify([...parts.keys()]));
 // Qinfang bridge is a global feature, independent of the replaceable
 // courtyard. Keep its rail and pillars visible after entering Daguanlou.
 parts.clear();
 const path=id=>manifest.pathNodes.find(n=>n.id===id).position;
 const a=path('qinfang-0'),b=path('qinfang-1');
 if(a[0]!==b[0])throw Error('Qinfang alignment changed');
 const middle=(a[2]+b[2])/2,rise=1.7,top=(a[1]+b[1])/2+rise;
 const count=Math.round(Math.abs(b[2]-a[2])/1.42);
 const deck=t=>[a[0],a[1]+(b[1]-a[1])*t+Math.sin(Math.PI*t)*rise,b[2]*t+a[2]*(1-t)];
 for(let i=0;i<count;i++){
  const p=deck(i/count),q=deck((i+1)/count);
  beam('paving',p,q,6.47,.13);
 }
 for(const s of signs){
  const point=(t,h)=>[a[0]+s*3.20,a[1]+(b[1]-a[1])*t+Math.sin(t*Math.PI)*rise+h,a[2]+(b[2]-a[2])*t];
  for(let i=0;i<=count;i++){
   const t=i/count,[x,y,z]=point(t,0);
   box('cutstone',x,y+.51,z,.205,1.13,.205);
   box('cutstone',x,y+1.08,z,.265,.22,.265);
   if(i===count)continue;
   for(const v of [.19,.93])beam('cutstone',point(t,v),point((i+1)/count,v),.19,.14);
   beam('stone',point(t,-.20),point((i+1)/count,-.20),.19,.54);
  }
  for(const k of signs){
   const x=a[0]+s*2.8,z=middle+k*2.3;
   spindle('wood',x,top,z,[[-.14,.19],[4.45,.16]]);
   box('cutstone',x,top+.12,z,.55,.48,.55);
   box('gold',x,top+3.80,z,.50,.13,.50);
   box('latticewood',x,top+4.01,z,1.17,.31,.82);
  }
  box('darkwood',a[0],top+4.22,middle+s*2.3,8,.40,.47);
  box('darkwood',a[0]+s*2.8,top+4.22,middle,.47,.40,7);
  box('latticewood',a[0],top+4.59,middle+s*4.03,9.1,.52,.25);
  box('latticewood',a[0]+s*4.38,top+4.59,middle,.25,.52,8.2);
 }
 const bridge=root.listNodes().find(n=>n.getName()==='Mobile_landscape').getMesh();
 // The tile fragments in the old merged mobile mesh intersect the intact
 // pavilion shell. Keep the shell and its shader, dropping only those flakes.
 const merged=bridge.listPrimitives()[0],xyz=merged.getAttribute('POSITION').getArray();
 const index=merged.getIndices().getArray(),clean=[];
 const onPavilion=i=>Math.abs(xyz[3*i]-a[0])<5.2&&Math.abs(xyz[3*i+2]-middle)<4.9&&xyz[3*i+1]>top+4.18;
 for(let i=0;i<index.length;i+=3){
  if(onPavilion(index[i])&&onPavilion(index[i+1])&&onPavilion(index[i+2]))continue;
  clean.push(index[i],index[i+1],index[i+2]);
 }
 merged.setIndices(accessor('SCALAR',Uint32Array.from(clean)));
 const bridgePalette={...palette,wood:'#a5402b',paving:'#c3c0a9'};
 for(const [name,part] of parts){
  const material=doc.createMaterial(name).setBaseColorFactor([...new Color(bridgePalette[name]).toArray(),1])
   .setMetallicFactor(0).setRoughnessFactor(.85).setDoubleSided(true).setExtras({deliveryPigment:true});
  bridge.addPrimitive(doc.createPrimitive().setMaterial(material)
   .setAttribute('POSITION',accessor('VEC3',new Float32Array(part.position)))
   .setIndices(accessor('SCALAR',new Uint32Array(part.indices))));
 }
 replaced.qinfangRailsAndPosts={added:[...parts.values()].reduce((sum,p)=>sum+p.indices.length/3,0),overlappingTileFacesRemoved:(index.length-clean.length)/3};
 return replaced;
}
