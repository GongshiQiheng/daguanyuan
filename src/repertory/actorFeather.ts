import {
  BufferGeometry,DoubleSide,DynamicDrawUsage,Float32BufferAttribute,Mesh,MeshStandardMaterial,
  TorusGeometry,Vector3,
} from 'three';
import {ease} from './staging';
import type {mendingAt} from './actorNeedle';

type Stitch=ReturnType<typeof mendingAt>;

// Fold the continuous upper layer over a rounded edge. Keep the warp and
// weft in the flat cutting pattern. Only the hanging part has deep folds,
// leaving the cloth held on the bamboo hoop taut under the needle.
function mantle(){
  const columns=72,rows=58,points=[],indices=[],uv=[];
  for(let j=0;j<=rows;j++){
    const v=j/rows,s=-.122+.625*v;
    const excess=Math.max(0,s-.123),turn=Math.min(Math.PI*.517,excess/.045);
    const fall=Math.max(0,excess-.045*turn);
    for(let i=0;i<=columns;i++){
      const u=i/columns-.5;
      const x=u*(.461+.095*fall+.018*ease(s,.065,.157));
      const sway=2.1*x+.23*Math.sin(14*x+4*s);
      const ridge=Math.sin(73*x+sway)+.33*Math.sin(119*x-3*s);
      const tension=ease(Math.hypot(x,s),.127,.179);
      const fold=tension*(.004+.018*ease(s,.141,.322))*ridge;
      const y=.018-.045*(1-Math.cos(turn))-fall+.018*fall*Math.sin(36*x);
      const z=Math.min(.123,s)+.045*Math.sin(turn)+fall*Math.cos(turn);
      points.push(x,y+fold*Math.cos(turn),z+fold*Math.sin(turn));
      uv.push(x,s);
      if(i&&j){
        const a=j*(columns+1)+i;
        indices.push(a-columns-2,a-1,a,a-columns-2,a,a-columns-1);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// A staged peacock-eye weave. Use metres on the unrolled surface so the
// eye, feather barbs, couched gold border and repair stay locked to folds.
// The flat cloth and the completed patch share a single draw and material.
const weave=`
  {
    vec2 p=brocade;
    float px=max(.00031,max(fwidth(p.x),fwidth(p.y)));
    float row=floor((p.y+.126)/.157);
    vec2 grid=vec2(p.x/.096+.5*row,(p.y+.126)/.157);
    vec2 f=fract(grid)-.5;
    f.x+=.048*sin(4.13*f.y);
    float fade=1.-smoothstep(.394,.5,max(abs(f.x),abs(f.y)));
    float shaft=abs(f.x);
    float dist=length(f*vec2(1.65,1.19));
    vec2 e=f*vec2(2.35,1.84);
    e.y-=.138;
    float eye=length(e)-.123*e.y;
    float edge=.006+px*13.;
    float closeWeave=1.-smoothstep(.0011,.003,px);
    float radiance=.77+.23*abs(dot(normal,normalize(vViewPosition)));
    float quill=(1.-smoothstep(.004,.009+edge,shaft))*(1.-smoothstep(-.217,.052,f.y));
    float spray=1.-smoothstep(.53,.77,dist);
    float fibre=.5+.5*sin(139.*f.y+62.*shaft+28.*f.x*f.x);
    float glint=pow2(pow2(fibre))*closeWeave;
    vec3 jade=vec3(.023,.104,.099);
    vec3 gold=vec3(.583,.341,.093);
    vec3 silk=mix(jade,vec3(.032,.148,.111),spray);
    silk=mix(silk,vec3(.095,.164,.094),1.-smoothstep(.463,.639+edge,eye));
    silk=mix(silk,vec3(.024,.131,.148),1.-smoothstep(.378,.469+edge,eye));
    silk=mix(silk,vec3(.011,.066,.097),1.-smoothstep(.173,.301+edge,eye));
    silk+=vec3(.024,.067,.053)*(1.-smoothstep(.056,.195+edge,length(e+vec2(.094,.087))));
    float plume=1.-smoothstep(.006,.032+edge,abs(eye-.434));
    float twist=.5+.5*cos(42.*e.x+13.*e.y);
    float gilt=quill*.56+plume*(.26+.29*twist)+.47*glint*spray*smoothstep(.257,.615,eye);
    silk=mix(jade,mix(silk,gold,gilt),fade);
    float weave=.044*sin(1536.*p.x+86.*p.y)+.032*cos(1672.*p.y);
    silk*=1.+weave*closeWeave;
    float border=min(.503-p.y,.231+.009*smoothstep(.064,.158,p.y)-abs(p.x));
    float trim=1.-smoothstep(.019,.021+px,border);
    float bead=abs(abs(fract(36.*p.x+.5)-.5)+abs(36.*border-.364)-.283);
    float cord=1.-smoothstep(.04,.089+23.*px,bead);
    float rim=1.-smoothstep(.001,.002+px,abs(abs(border-.011)-.007));
    silk=mix(silk,mix(vec3(.086,.036,.027),gold,max(cord,rim)),trim);
    float sheen=trim*max(cord,rim)+fade*gilt;
    float circle=length(p);
    if(circle<.127){
      // The narrow burn is repaired from right to left, one interval per
      // pass of the needle. Brushing lays the raised gold threads flat.
      float burn=length(p/vec2(.061,.042))+.065*sin(263.*p.x+157.*p.y)+.041*sin(307.*p.y);
      float fray=1.-smoothstep(.951,1.086+px*13.,burn);
      float rowAt=(.061-p.x)/.017;
      float repaired=smoothstep(rowAt-.13,rowAt+.45,7.*repair);
      repaired=mix(repaired,1.,smoothstep(.976,1.,repair));
      float smoothPatch=smoothstep(.32+.74*rowAt,.78+.74*rowAt,6.4*brushed);
      float wire=.5+.5*cos(1197.*p.x+97.*p.y+1.75*sin(381.*p.y));
      float couch=pow2(pow2(wire))*closeWeave*(1.-.88*smoothPatch);
      vec3 seat=mix(silk,gold,(.21+.09*cos(62.*p.x))*(1.-.96*smoothPatch));
      vec3 torn=mix(vec3(.014,.008,.007),vec3(.139,.036,.013),smoothstep(.54,1.,burn));
      silk=mix(silk,mix(torn,mix(seat,gold,.89*couch),repaired),fray);
      sheen+=fray*couch*repaired;
    }
    diffuseColor.rgb=silk*radiance;
    roughnessFactor=clamp(.61-.26*sheen,.28,.78);
    metalnessFactor=clamp(.087+.274*sheen,.055,.479);
  }
`;

// A quadratic length of working thread. Reuse one dynamic strip from
// the last puncture to the point below the grip, including a little slack.
function filament(){
  const n=14,points=new Float32BufferAttribute(new Float32Array((n+1)*4*3),3);
  points.setUsage(DynamicDrawUsage);
  const g=new BufferGeometry(),indices=[];
  for(let j=0;j<n;j++)for(let k=0;k<4;k++){
    const a=4*j+k,b=4*j+(k+1)%4;
    indices.push(a,b,a+4,b,b+4,a+4);
  }
  g.setAttribute('position',points);
  g.setIndex(indices);
  const from=new Vector3(),to=new Vector3(),axis=new Vector3(),across=new Vector3(),out=new Vector3();
  function update({pin,pierce}:Stitch){
    from.fromArray(pierce);to.fromArray(pin);to.y+=.005;
    axis.copy(to).sub(from);
    across.set(1,0,0).cross(axis).normalize();
    out.copy(axis).cross(across).normalize();
    const slack=.023*ease(axis.length(),.005,.061)*(1-.81*ease(axis.length(),.068,.146));
    for(let j=0;j<=n;j++){
      const u=j/n,sag=4*u*(1-u)*slack;
      const x=from.x+u*axis.x-.38*sag;
      const y=from.y+u*axis.y-Math.min(.57*sag,.86*u*axis.y);
      const z=from.z+u*axis.z+sag;
      for(let k=0;k<4;k++){
        const side=k%2?across:out,r=k<2?.00153:-.00153;
        points.setXYZ(4*j+k,x+r*side.x,y+r*side.y,z+r*side.z);
      }
    }
    points.needsUpdate=true;
    g.computeVertexNormals();
  }
  return {geometry:g,update};
}

export function featherWork(){
  const progress={value:0},brush={value:0};
  const cloth=new MeshStandardMaterial({color:0x34746a,side:DoubleSide,roughness:.66});
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.repair=progress;
    shader.uniforms.brushed=brush;
    shader.vertexShader='varying vec2 brocade;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nbrocade=uv;');
    shader.fragmentShader='varying vec2 brocade;\nuniform float repair,brushed;\n'+shader.fragmentShader
      .replace('#include <lights_physical_fragment>',weave+'\n#include <lights_physical_fragment>');
  };
  cloth.customProgramCacheKey=()=>'peacock-thread-v1';
  const robe=new Mesh(mantle(),cloth);
  const hoop=new Mesh(new TorusGeometry(.105,.0044,8,56),new MeshStandardMaterial({color:0xd8a968,roughness:.45}));
  hoop.rotation.x=-Math.PI/2;hoop.position.y=.018;
  robe.add(hoop);robe.name='peacock-coat';
  const line=filament();
  const thread=new Mesh(line.geometry,new MeshStandardMaterial({color:0xe6c469,roughness:.33,metalness:.21,side:DoubleSide}));
  thread.frustumCulled=false;thread.name='gold-thread';
  function update(work:Stitch){
    robe.position.fromArray(work.center);
    progress.value=work.progress;
    brush.value=work.brush;
    hoop.visible=work.stitch||work.end;
    thread.visible=work.stitch;
    if(thread.visible)line.update(work);
  }
  function dispose(){
    for(const item of [robe,hoop,thread]){item.geometry.dispose();item.material.dispose()}
  }
  return {robe,hoop,thread,update,dispose};
}
