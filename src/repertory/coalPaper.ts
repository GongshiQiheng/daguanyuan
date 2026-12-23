import * as T from 'three';

// The edge darkens from the outside in. Keep the very same rectangular
// boundary, pivot and fall as the sheet used for the hand contacts.
export function singedPaper(){
  const progress={value:0};
  const surface=new T.MeshStandardMaterial({roughness:.94});
  surface.onBeforeCompile=shader=>{
    shader.uniforms.coalTime=progress;
    shader.vertexShader='varying vec2 vSheet;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvSheet=position.xz/vec2(.112,.0835);');
    shader.fragmentShader='uniform float coalTime;\nvarying vec2 vSheet;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 q=vSheet;
        float rail=max(abs(q.x),abs(q.y));
        float grain=.061*sin(12.5*q.x-8.7*q.y)+.044*cos(19.1*q.y+7.8*q.x)+.035*sin(57.*q.x+51.*q.y);
        float charLine=rail*.91+grain+1.27*coalTime-1.104;
        float soot=smoothstep(-.145,.015,charLine);
        float live=smoothstep(-.026,.014,charLine)*(1.-smoothstep(.017,.104,charLine));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.177,.048,.012),soot);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016,.009,.006),smoothstep(.01,.18,charLine));
      `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=live*vec3(1.44,.204,.023);
      `);
  };
  surface.customProgramCacheKey=()=> 'coal-paper-v1';
  const page=new T.Color('#f2dcae'),silk=new T.Color('#f3ede2');
  return {surface,update(pages:boolean,amount:number){
    surface.color.copy(pages?page:silk);progress.value=amount;
  }};
}

// Scattered surviving points of heat along the broken edge of the
// fragment. The middle stays dark enough to see the original ink strokes.
export function remnantHeat(){
  const w=96,h=48,bytes=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=2*i/w-1,y=2*j/h-1,k=4*(j*w+i);
    const edge=Math.max(Math.abs(x),Math.abs(y));
    const grain=.11*Math.sin(i*.426+j*.11)+.063*Math.sin(j*1.31-i*.71)+.089*Math.cos(j*.548);
    const heat=Math.max(0,1-7*Math.abs(edge-.82+grain))*(.68+.29*Math.sin(j*1.58+i*.21));
    bytes[k]=Math.min(255,83+238*heat);bytes[k+1]=32+134*heat;bytes[k+2]=11+72*heat*heat;
    bytes[k+3]=Math.min(255,28+47*edge+250*heat);
  }
  const map=new T.DataTexture(bytes,w,h);
  map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
