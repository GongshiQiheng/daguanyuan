import {BufferGeometry,DoubleSide,Group,Mesh,MeshStandardMaterial,type Texture} from 'three';
import {line,paint,pebble,tau,vec,type Surface} from '../hill/surface.ts';

type Seconds={value:number};

/** A private index for the staged copy. The source arrays belong to the
 * GLTF loader and are never modified. The two non-moving background meshes
 * run through the same batches as the pavilion columns and roof tiles. */
export function retainPavilion(input:BufferGeometry,cedar:boolean){
  const ix=input.index,pos=input.getAttribute('position');
  const indices:number[]=[];
  const inFrame=(i:number)=>Math.abs(pos.getX(i))<4.25&&Math.abs(pos.getZ(i))<4.25;
  for(let i=0;i<(ix?.count??pos.count);i+=3){
    const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2;
    if(!inFrame(a)||!inFrame(b)||!inFrame(c))continue;
    // The original staggered floor extends several metres beyond the rail.
    if(cedar&&Math.max(pos.getY(a),pos.getY(b),pos.getY(c))<.004)continue;
    indices.push(a,b,c);
  }
  const g=new BufferGeometry();
  for(const [id,attribute] of Object.entries(input.attributes))g.setAttribute(id,attribute);
  g.setIndex(indices);
  g.name=input.name+'-pavilion';
  return g;
}

function paper(original:MeshStandardMaterial,moving:boolean,time:Seconds,grain:Texture,shade:Texture){
  const mat=original.clone();
  mat.transparent=false;mat.opacity=1;mat.depthWrite=true;
  mat.roughness=.936;
  mat.customProgramCacheKey=()=> 'dicui-fibre-paper-v1';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{grainField:{value:grain},leafShade:{value:shade},paperClock:time,paperLift:{value:moving?2.244:0}});
    shader.vertexShader='varying vec2 fibrePosition;uniform float paperLift;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fibrePosition=position.xy+vec2(0.,paperLift);
    `);
    shader.fragmentShader=`
      varying vec2 fibrePosition;
      uniform sampler2D grainField,leafShade;
      uniform float paperClock;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 panel=fibrePosition;
      vec2 gust=.005*vec2(sin(1.37*paperClock+panel.y*2.3),cos(1.02*paperClock+panel.x*2.7));
      vec2 castUV=mat2(.749,.643,-.643,.749)*panel;
      float cover=texture2D(leafShade,castUV*.407+gust+vec2(.67,.63)).r;
      float farLeaves=texture2D(leafShade,panel*.264-.53*gust+vec2(.14,.06)).r;
      float fibre=texture2D(grainField,panel*vec2(4.63,1.78)).r;
      float speck=texture2D(grainField,panel*12.13).r;
      float pulp=texture2D(grainField,panel*.894).r;
      float depth=.72+.18*fibre+.092*speck+.11*pulp;
      float foliage=.553+.297*cover+.15*farLeaves;
      float glow=exp(-.973*abs(panel.y-1.611))*(.557+.424*cos(panel.x*1.923-.318));
      vec2 gap=abs(fract((panel-vec2(.015,.936))/vec2(.311,.325)+.5)-.5);
      float seam=smoothstep(.027,.11,min(gap.x,gap.y));
      diffuseColor.rgb*=depth*foliage*(.896+.102*seam);
      totalEmissiveRadiance+=vec3(.185,.117,.048)*glow*foliage*depth;
    `);
  };
  return mat;
}

/** Keep shadows on the paper itself. Neither the people nor a capture of
 * the scene behind the divider are ever inputs to this shader. */
export function fitPavilion(model:Group,ornament:Mesh,time:Seconds,grain:Texture,shade:Texture){
  const restore:Array<()=>void>=[];
  for(const name of ['set-plaster','set-leaf']){
    const part=model.getObjectByName(name);
    if(!part)continue;
    const original=part.visible;
    part.visible=false;
    restore.push(()=>{part.visible=original;});
  }
  for(const name of ['set-cedar','set-masonry']){
    const part=model.getObjectByName(name);
    if(!(part instanceof Mesh))continue;
    const original=part.geometry;
    const cut=retainPavilion(original,name==='set-cedar');
    part.geometry=cut;
    restore.push(()=>{part.geometry=original;cut.dispose();});
  }
  for(const name of ['set-paper','shutter-paper']){
    const part=model.getObjectByName(name);
    if(!(part instanceof Mesh&&part.material instanceof MeshStandardMaterial))continue;
    const original=part.material;
    const replacement=paper(original,name==='shutter-paper',time,grain,shade);
    part.material=replacement;
    restore.push(()=>{part.material=original;replacement.dispose();});
  }
  const hinge=model.getObjectByName('shutter');
  hinge?.add(ornament);
  return ()=>{hinge?.remove(ornament);for(const fn of restore)fn();};
}

export function screenFittings(dst:Surface,full:boolean){
  const brass=0xd0a665,bronze=0x965c39;
  for(const side of [-1,1])for(const sign of [-1,1]){
    const point=(x:number,h:number,z:number)=>vec(x*sign,h-2.244,z*side);
    for(const x of [.024,1.243]){
      line(dst,point(x,.964,.0346),point(x,2.214,.0346),.0027,brass,5);
      for(const y of [.98,2.19]){
        const d=x<.1?1:-1,t=y<2?1:-1;
        const pattern=[[0,.042],[.041,.042],[.041,.016],[.021,.016],[.021,.061],[0,.061]];
        for(let i=1;i<pattern.length;i++){
          const at=(k:number)=>point(x+d*pattern[k][0],y+t*pattern[k][1],.0348);
          line(dst,at(i-1),at(i),.0021,brass,4);
        }
      }
    }
    const z=side>0?.0571:.0189;
    for(const y of [1.574,1.598]){
      line(dst,point(.037,y,z),point(1.234,y,z),.0016,brass,4);
    }
    for(let k=0;k<4;k++){
      const x=.17+.311*k;
      pebble(dst,point(x,1.586,z+.001),.008,.008,.004,paint(brass),.017,6,3);
      if(!full)continue;
      for(const dx of [-1,1]){
        const a=point(x+.019*dx,1.586,z);
        line(dst,a,point(x+.096*dx,1.591,z),.0014,bronze,4);
        line(dst,a,point(x+.096*dx,1.581,z),.0014,bronze,4);
      }
    }
    // A tiny plum-shaped back plate grounds each of the existing rings.
    line(dst,point(.137,1.089,.006),point(.137,1.089,.045),.011,bronze,7);
    for(let k=0;k<5;k++){
      const a=tau*k/5;
      pebble(dst,point(.137+.018*Math.sin(a),1.089+.018*Math.cos(a),.016),.0138,.014,.008,paint(bronze),.02,6,3);
    }
    pebble(dst,point(.137,1.089,.044),.016,.016,.009,paint(brass),.02,8,4);
  }
}

export function cedar(grain:Texture,shade:Texture,time:Seconds){
  const mat=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.738});
  mat.customProgramCacheKey=()=> 'dicui-timber-v1';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{cedarGrain:{value:grain},cedarShade:{value:shade},cedarTime:time});
    shader.vertexShader='varying vec2 boardUV,deckXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      boardUV=uv;deckXZ=position.xz;
    `);
    shader.fragmentShader=`
      varying vec2 boardUV,deckXZ;
      uniform sampler2D cedarGrain,cedarShade;
      uniform float cedarTime;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 st=boardUV;
      vec2 d=fract(st)-vec2(.18,.48);
      float knot=exp(-dot(d*d,vec2(98.,512.)));
      float warp=.027*texture2D(cedarGrain,st*.626).r+.009*sin(st.x*10.07+st.y*22.);
      vec2 warped=vec2(st.x,st.y+warp+.042*knot);
      float dark=texture2D(cedarGrain,warped*vec2(.362,4.942)).r;
      float figure=texture2D(cedarGrain,warped*vec2(.172,1.568)).r;
      float fine=texture2D(cedarGrain,warped*vec2(.968,12.3)).r;
      float shadow=texture2D(cedarShade,deckXZ*.571+.004*sin(cedarTime*1.241+deckXZ)).r;
      float occlusion=smoothstep(0.,.21,abs(deckXZ.y));
      float rubbed=smoothstep(.7,1.61,abs(deckXZ.y))*(1.-smoothstep(1.438,2.56,abs(deckXZ.x)));
      float stain=.897+.137*texture2D(cedarGrain,deckXZ*.628).r;
      float grain=.316+.339*dark+.319*figure+.164*fine-.28*knot;
      diffuseColor.rgb*=grain*stain*(.86+.14*shadow)*(.67+.33*occlusion);
      diffuseColor.rgb+=rubbed*vec3(.039,.024,.012);
    `);
  };
  return mat;
}
