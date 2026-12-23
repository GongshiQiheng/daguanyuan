import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,RepeatWrapping,type MeshStandardMaterial} from 'three';

// A soft, tileable shadow of the bamboo canopy. Rasterise the curved
// silhouettes into a single local channel. This projection supplements
// the real depth shadows and also works when those are disabled.
export function canopy(){
  const n=384;
  const raster=new Uint8Array(n*n).fill(255);
  let seed=1723;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function stroke(x:number,y:number,angle:number,len:number,width:number,alpha:number,leaf:boolean){
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const pad=Math.ceil(width+4);
    const xmin=Math.floor(x+Math.min(0,dx*len))-pad;
    const xmax=Math.ceil(x+Math.max(0,dx*len))+pad;
    const ymin=Math.floor(y+Math.min(0,dy*len))-pad;
    const ymax=Math.ceil(y+Math.max(0,dy*len))+pad;
    for(let j=ymin;j<ymax;j++)for(let i=xmin;i<xmax;i++){
      const along=((i-x)*dx+(j-y)*dy)/len;
      if(along<0||along>1)continue;
      const turn=4*along*(1-along);
      const d=Math.abs((j-y)*dx-(i-x)*dy-(leaf?turn*2.54:0));
      const edge=width*(leaf?turn:1-.37*along);
      const ink=Math.min(1,Math.max(0,.5+.22*(edge-d)));
      if(!ink)continue;
      const k=(j+n)%n*n+(i+n)%n;
      raster[k]=Math.round(raster[k]*(1-alpha*ink*(leaf?turn:1)));
    }
  }
  for(let s=0;s<7;s++){
    const x=rand()*n,y=rand()*n,angle=.82+rand()*.41;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    stroke(x,y,angle,271,1.63,.59,false);
    for(let b=0;b<6;b++){
      const u=b*47,side=b%2===0?1:-1;
      const a=angle+.56*side,len=61+41*rand();
      const bx=x+dx*u,by=y+dy*u;
      stroke(bx,by,a,len,.894,.68,false);
      for(let j=0;j<10;j++){
        const pos=(.38+.62*rand())*len;
        const theta=a+(rand()-.5)*2.32;
        stroke(bx+pos*Math.cos(a),by+pos*Math.sin(a),theta,15+rand()*35,1.31+rand()*3.19,.55+rand()*.32,true);
      }
    }
  }
  const tex=new DataTexture(raster,n,n,RedFormat);
  tex.name='Morning bamboo shadow';
  tex.wrapS=tex.wrapT=RepeatWrapping;
  tex.minFilter=LinearMipmapLinearFilter;tex.magFilter=LinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

const court=`
  vec2 lightPosition=dayWorld.xz-vec2(1.19,.711)*dayWorld.y;
  vec2 leafUV=.159*lightPosition+.57;
  leafUV.x+=.007*sin(dayTime*1.4+lightPosition.y)+.004*sin(dayTime*.52+lightPosition.x*2.);
  float gap=texture2D(bambooLight,leafUV).r;
  float slant=.5+.5*sin(.59*lightPosition.x+1.58*lightPosition.y+.61);
  float sun=mix(.37,1.,slant)*gap;
  vec3 tint=mix(vec3(.61,.69,.79),vec3(1.40,1.235,1.014),sun);
  totalDiffuse*=tint;
`;

const study=`
  // Project the actual circular opening and the four pairs of bars
  // from the study onto the desk and floor along the light's direction.
  float d=dayWorld.z+2.41;
  vec2 pane=dayWorld.xy+vec2(.179,.317)*d-vec2(.31,1.698);
  vec2 leafUV=pane*.241+.46;
  leafUV.x+=.01*sin(dayTime*1.41+pane.y*1.37);
  float gap=texture2D(bambooLight,leafUV).r;
  vec2 frame=abs(pane)/1.04;
  vec2 slat=min(abs(frame-vec2(.70,.64)),abs(frame-vec2(.78,.74)));
  float penumbra=.017+max(d,0.)*.009;
  float grate=smoothstep(.0,penumbra,min(slat.x,slat.y));
  float circle=1.-smoothstep(1.025-penumbra,1.084+penumbra,length(pane));
  float sun=circle*mix(.12,1.,grate)*mix(.17,1.,gap)*smoothstep(.03,.25,d);
  vec3 tint=mix(vec3(.726,.799,.895),vec3(1.936,1.523,1.076),sun);
  tint=mix(vec3(1.946,1.711,1.386),tint,smoothstep(-.112,0.,d));
  totalDiffuse*=tint;
`;

export function morningLight(room:boolean){
  const map=canopy(),time={value:0};
  function apply(m:MeshStandardMaterial){
    const before=m.onBeforeCompile;
    const key=m.customProgramCacheKey();
    m.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      shader.uniforms.bambooLight={value:map};
      shader.uniforms.dayTime=time;
      shader.vertexShader='varying vec3 dayWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\ndayWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 dayWorld;\nuniform sampler2D bambooLight;\nuniform float dayTime;\n'+
        shader.fragmentShader.replace('#include <transmission_fragment>',
          '{\n'+(room?study:court)+'\n}\n#include <transmission_fragment>');
    };
    m.customProgramCacheKey=()=>key+(room?'|bamboo-study':'|bamboo-court');
  }
  return {apply,time,dispose:()=>map.dispose()};
}
