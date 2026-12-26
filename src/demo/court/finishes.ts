import {
  BufferGeometry,DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,RepeatWrapping,
  DoubleSide,MeshStandardMaterial,type Texture,
} from 'three';
import {seeds} from '../hill/surface.ts';

// A soft occlusion print made from overhanging sprays. Project this onto
// the translucent paper and plaster, with a little motion from the breeze.
export function shadowPrint(){
  const n=256,shade=new Uint8Array(n*n).fill(255),r=seeds(77150);
  function mark(x:number,y:number,a:number,long:number,wide:number,depth:number){
    const c=Math.cos(a),s=Math.sin(a);
    for(let j=Math.floor(y-long);j<=y+long;j++)for(let i=Math.floor(x-long);i<=x+long;i++){
      const dx=i-x,dy=j-y,u=(dx*c+dy*s)/long,v=(dy*c-dx*s)/wide;
      const local=Math.max(0,1-u*u-v*v);
      const index=(j&255)*n+(i&255);
      shade[index]=Math.max(0,shade[index]*(1-local*depth));
    }
  }
  for(let k=0;k<8;k++){
    const x=r()*n,y=r()*n,a=r()*6.28;
    const m=.47+.38*r();
    mark(x,y,a,45,2,m);
    for(let j=-5;j<5;j++){
      const b=a+(j%2?.78:-.78)+.35*r(),l=7+r()*14;
      mark(x+j*Math.cos(a)*7+l*.75*Math.cos(b),y+j*Math.sin(a)*7+l*.75*Math.sin(b),b,l,3+3*r(),m);
    }
  }
  const print=new DataTexture(shade,n,n,RedFormat);
  print.minFilter=LinearMipmapLinearFilter;print.magFilter=LinearFilter;
  print.wrapS=print.wrapT=RepeatWrapping;print.generateMipmaps=true;print.needsUpdate=true;
  return print;
}

// Keep the joinery, floor tiles, lamp ribs and wall caps in the original
// detail mesh. The woody growth in the mixed cedar batch is distinguished
// by the red/green ratio of the builder's bark swatches. The colour ratio
// survives the baked contact shading. This is only a new index for a local
// geometry view. Never splice or write the underlying Draco attributes.
export function trimSet(input:BufferGeometry,part:'cedar'|'stone'|'metal'){
  const ix=input.getIndex()!,v=input.attributes.position,c=input.attributes.color;
  const used:number[]=[];
  for(let i=0;i<ix.count;i+=3){
    const a=ix.getX(i),b=ix.getX(i+1),d=ix.getX(i+2);
    if(part==='cedar'){
      const red=c.getX(a),green=c.getY(a),blue=c.getZ(a);
      const twig=green>.374*red&&green<.748*red&&blue<green*.872;
      if(twig)continue;
    }else if(part==='metal'){
      // Only the original central knocker is replaced. Keep the rivets.
      const y=v.getY(a);
      if(y>1.04&&y<1.344&&v.getZ(a)>.06)continue;
    }else{
      const x=Math.abs((v.getX(a)+v.getX(b)+v.getX(d))/3);
      const y=(v.getY(a)+v.getY(b)+v.getY(d))/3;
      const z=Math.abs((v.getZ(a)+v.getZ(b)+v.getZ(d))/3);
      if(x>1.641&&x<6.02&&z>.183&&z<2.021&&y>.056&&y<1.299)continue;
    }
    used.push(a,b,d);
  }
  const g=new BufferGeometry();
  g.name=input.name+'-court';
  for(const [id,attribute] of Object.entries(input.attributes))g.setAttribute(id,attribute);
  g.setIndex(used);
  g.boundingSphere=input.boundingSphere?.clone()??null;g.boundingBox=input.boundingBox?.clone()??null;
  return g;
}

// Warm vertical silk lanterns and cooler sky both contribute to the
// reflection. Project their positions to view space so glints follow a
// turning panel in close-up. Recessed areas retain a darker patina.
export function castBronze(map:Texture){
  const m=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,metalness:.54,roughness:.425});
  m.customProgramCacheKey=()=> 'gate-bronze';
  m.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:map};
    shader.vertexShader='varying vec3 fitting;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfitting=position;');
    shader.fragmentShader=`
      varying vec3 fitting;
      uniform sampler2D grain;
      float glint(vec3 lamp,vec3 ray,vec3 eye){
        vec3 dir=normalize((viewMatrix*vec4(lamp,1.)).xyz+eye);
        float a=clamp(dot(dir,ray),0.,1.);
        return .149*pow(a,9.)+.693*pow(a,51.)+1.64*pow(a,258.);
      }
      `+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 patina=vec2(fitting.x+fitting.z*.41,fitting.y+fitting.z*.53);
        float castGrain=texture2D(grain,patina*7.81).r;
        float rubbed=texture2D(grain,patina*31.).r;
        diffuseColor.rgb*=.657+.254*castGrain+.274*rubbed;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.073,.082,.046),
          (1.-smoothstep(.28,.67,castGrain))*.381);
      `)
      .replace('#include <opaque_fragment>',`
        vec3 ray=reflect(-normalize(vViewPosition),normal);
        float face=fitting.z<0.?-.64:.64;
        float lamps=glint(vec3(-1.32,2.14,face),ray,vViewPosition)
                   +glint(vec3(1.32,2.14,face),ray,vViewPosition);
        float bright=smoothstep(.038,.437,diffuseColor.r);
        float moon=pow(max(0.,dot(ray,normalize(vec3(-.26,1.,.048)))),8.);
        outgoingLight+=bright*(vec3(.94,.598,.26)*lamps+vec3(.31,.278,.205)*moon);
        #include <opaque_fragment>
      `);
  };
  return m;
}

type Layer='left'|'right'|'bolt'|'cedar'|'paper'|'lamp'|'stone'|'wall'|'metal';
const washes={
  bolt:`
    vec2 st=vec2(p.x,p.y+max(.0,-p.z-.155));
    float grain=wood(st.yx);
    float fillet=smoothstep(.038,.045,abs(p.y-1.13));
    float wear=smoothstep(.028,.046,abs(p.y-1.13))*.31;
    diffuseColor.rgb*=vec3(.88,.86,.89)*(.33+grain+wear);
    diffuseColor.rgb+=vec3(.049,.029,.013)*fillet;
  `,
  cedar:`
    diffuseColor.rgb*=.58+.55*texture2D(courtGrain,p.xy*vec2(3.03,.35)+p.z*vec2(1.27,.43)).r;
    diffuseColor.rgb*=mix(vec3(.6,.71,.85),vec3(1.),smoothstep(0.,.42,p.y));
    if(p.z< -4.)totalEmissiveRadiance+=vec3(.032,.011,.003)*max(0.,(2.-abs(p.x))*.5);
  `,
  paper:`
    vec2 st=p.xy*.285+p.z*vec2(.255,.08);
    float paper=texture2D(courtGrain,st*10.).r;
    float leaves=leafLight(st*1.63);
    float rim=exp(-abs(p.y-1.68)*1.18);
    float candle=.26+.76*rim*(.45+.51*pow(abs(cos(1.61*p.x+.52)),3.));
    float pattern=texture2D(courtGrain,st*2.).r;
    if(nightMode>.5){
      totalEmissiveRadiance=vec3(.99,.41,.12)*(.25+.75*leaves)*(.68+.32*paper)*candle*pattern;
      diffuseColor.rgb*=vec3(.47,.45,.51)*(.35+.66*leaves);
    }else diffuseColor.rgb*=mix(.63,1.,leaves);
  `,
  lamp:`
    float lampY=p.z< -3.?2.472:2.14;
    float dy=(p.y-lampY)*(p.z< -3.?1.206:1.);
    float rib=.87+.113*smoothstep(-.98,-.68,cos(275.*dy));
    float edge=smoothstep(.06,.268,abs(dy));
    float fibre=texture2D(courtGrain,vec2(p.x+p.z,p.y)*4.55).r;
    float pulse=1.+.028*sin(courtClock*2.24+4.*p.x)+.013*sin(courtClock*5.44+p.z);
    vec3 flax=mix(vec3(1.,.358,.081),vec3(.604,.126,.024),edge);
    totalEmissiveRadiance=flax*mix(.42,2.06,nightMode)*pulse*(.58+.47*fibre)*rib;
    diffuseColor.rgb*=.143;
  `,
  stone:`
    vec2 st=p.xz*.55+p.y*vec2(.163,.88);
    float broad=texture2D(courtGrain,st*.73).r;
    float fine=texture2D(courtGrain,st*2.62).r;
    float stain=smoothstep(.42,.93,fine*broad);
    diffuseColor.rgb*=mix(vec3(.45,.57,.61),vec3(1.05,1.,.97),stain);
    if(p.y<.1){
      vec2 distanceToLamp=vec2(abs(p.x)-1.291,abs(p.z)-1.);
      float reflection=exp(-6.4*distanceToLamp.x*distanceToLamp.x-.87*distanceToLamp.y*distanceToLamp.y);
      totalEmissiveRadiance+=nightMode*vec3(.145,.062,.019)*reflection*pow(broad,.67)*(.18+fine);
    }
  `,
  wall:`
    vec2 st=vec2(p.x+p.z,p.y);
    float plaster=texture2D(courtGrain,st*vec2(.45,.67)).r;
    float damp=(1.-smoothstep(.33,1.,p.y+.267*plaster));
    float edge=smoothstep(1.58,3.845,abs(p.x));
    float leaf=leafLight(st*vec2(.446,.367));
    float shade=1.-(.54+.39*edge)*(1.-leaf);
    diffuseColor.rgb*=mix(vec3(.91,.916,1.),vec3(.42,.526,.57),damp)*(.55+.49*plaster)*shade;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.59,.719,.745),edge);
  `,
  metal:`
    float stain=texture2D(courtGrain,vec2(p.x+p.z,p.y)*6.28).r;
    diffuseColor.rgb*=vec3(.826,.809,.792)*(.43+.72*stain);
  `,
  door:`
    vec2 st=vec2(abs(p.x),p.y);
    float slat=min(min(abs(p.y-.59),abs(p.y-1.85)),min(abs(p.y-2.34),abs(p.y-.116)));
    float crosspiece=1.-smoothstep(.044,.049,slat);
    float grain=wood(mix(st,st.yx,crosspiece));
    float seam=abs(fract(st.x*6.744)-.5);
    float edge=mix(1.-.25*smoothstep(.433,.50,seam),.984,crosspiece);
    float dust=texture2D(courtGrain,st*vec2(.713,.953)).r;
    float border=1.-smoothstep(.04,.068,min(abs(st.x-.044),abs(st.x-1.001)));
    float chip=smoothstep(.64,.831,grain)*(.11+.56*border+.28*crosspiece);
    float shadow=1.-.22*crosspiece-.21*exp(-99.*max(slat-.03,0.));
    float leaf=mix(1.,leafLight(st*.5),.45*smoothstep(1.64,2.47,p.y));
    float bar=1.-.34*(1.-smoothstep(.029,.161,abs(p.y-1.128)))*(1.-smoothstep(.054,.148,abs(st.x-.21)));
    float ring=1.-.32*(1.-smoothstep(.044,.174,length(st-vec2(.836,1.22))));
    float aged=mix(.492,1.,smoothstep(.12,.868,p.y));
    vec3 lacquer=mix(vec3(.76,.86,1.29),vec3(.98,1.02,1.09),dust);
    diffuseColor.rgb*=lacquer*(.326+grain*.89)*edge*shadow*leaf*aged*(p.z<0.?bar:ring);
    diffuseColor.rgb+=chip*vec3(.066,.033,.013);
  `,
};

// Pigment belongs to each part's local timber coordinates, including the
// moving panels and bar. Rewinding the hinge never slides the grain.
export function finishPart(source:MeshStandardMaterial,id:Layer,clock:{value:number},night:boolean,grain:Texture,shade:Texture){
  const m=source.clone();
  m.name=source.name;
  m.customProgramCacheKey=()=> 'threshold-'+id;
  m.roughness=id==='metal'?.478:id==='stone'?.793:id==='wall'?.929:.685;
  const program=id==='left'||id==='right'?washes.door:washes[id];
  m.onBeforeCompile=shader=>{
    shader.uniforms.courtGrain={value:grain};
    shader.uniforms.courtShade={value:shade};
    shader.uniforms.courtClock=clock;
    shader.uniforms.nightMode={value:night?1:0};
    shader.vertexShader='varying vec3 courtPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncourtPos=position;');
    shader.fragmentShader=`
varying vec3 courtPos;
uniform float courtClock,nightMode;
uniform sampler2D courtGrain,courtShade;
float leafLight(vec2 st){
  return texture2D(courtShade,st+.004*vec2(sin(courtClock*1.56+5.*st.y),cos(courtClock*1.08+4.*st.x))).r;
}
float wood(vec2 st){
  float swale=texture2D(courtGrain,vec2(1.03,.48)*st).r;
  vec2 warp=st+vec2(.055*swale+.003*sin(11.4*st.y+1.6*swale),.01*swale);
  float lines=texture2D(courtGrain,warp*vec2(3.68,.136)).r;
  float threads=texture2D(courtGrain,warp*vec2(12.31,.33)).r;
  return .46*lines+.27*threads+.22*swale;
}
`+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{ vec3 p=courtPos;\n'+program+'\n}');
  };
  return m;
}
export function layerFor(name:string):Layer|undefined{
  if(name.endsWith('-metal'))return 'metal';
  switch(name){
    case 'set-cedar':return 'cedar';
    case 'set-masonry':return 'stone';
    case 'set-plaster':return 'wall';
    case 'gate_left-cedar':return 'left';
    case 'gate_right-cedar':return 'right';
    case 'bolt-cedar':return 'bolt';
    case 'set-paper':return 'paper';
    case 'set-lamp':return 'lamp';
  }
}
