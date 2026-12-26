import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RGFormat,type MeshStandardMaterial} from 'three';
import {silkBrush,silkCharacters,silkGrid} from './actorInscription';

// One small two-channel page. Red is the original antialiased type,
// green the closest passage of the wet nib over each part of a glyph.
// Compute this once, never paint a growing canvas on an animation frame.
export const cell=64;
const width=2*cell,height=7*cell;
export function inkField(alpha:Uint8ClampedArray){
  const data=new Uint8Array(2*width*height);
  for(const {line,row,path} of silkCharacters){
    for(let j=0;j<cell;j++)for(let i=0;i<cell;i++){
      const pixel=(row*cell+j)*width+line*cell+i;
      const opacity=alpha[4*pixel+3];
      if(!opacity)continue;
      const x=(i+.5)/cell,z=(j+.5)/cell;
      let best=Infinity,at=0;
      for(const p of path){
        if(p.up)continue;
        const vx=p.endX-p.x,vz=p.endZ-p.z;
        const dx=x-p.x,dz=z-p.z;
        const u=Math.max(0,Math.min(1,(dx*vx+dz*vz)/Math.max(1e-7,vx*vx+vz*vz)));
        const r=(dx-u*vx)**2+(dz-u*vz)**2;
        if(r>=best)continue;
        best=r;at=p.from+u*(p.to-p.from);
      }
      data[2*pixel]=opacity;
      // Premultiply time by coverage so the empty texels surrounding
      // a narrow stroke do not reveal it early in the wider tour camera.
      data[2*pixel+1]=Math.round((5+245*at)*opacity/255);
    }
  }
  return data;
}

function lettering(){
  if(typeof document==='undefined')return;
  const sheet=document.createElement('canvas');
  sheet.width=width;sheet.height=height;
  const ctx=sheet.getContext('2d',{willReadFrequently:true});
  if(!ctx)return;
  ctx.font='59px "Kaiti SC","STKaiti","KaiTi","Songti SC","Noto Serif CJK TC",serif';
  ctx.fillStyle='black';
  for(const {char,line,row} of silkCharacters){
    const box=ctx.measureText(char);
    const dx=(box.actualBoundingBoxLeft-box.actualBoundingBoxRight)/2;
    const dz=(box.actualBoundingBoxAscent-box.actualBoundingBoxDescent)/2;
    ctx.fillText(char,(line+.5)*cell+dx,(row+.5)*cell+dz);
  }
  const pixels=inkField(ctx.getImageData(0,0,width,height).data);
  const texture=new DataTexture(pixels,width,height,RGFormat);
  texture.name='silk-calligraphy';
  texture.generateMipmaps=true;
  texture.minFilter=LinearMipmapLinearFilter;texture.magFilter=LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

const ink=`
  {
    // Both pieces of silk share one draw. Only the flat upper leaf
    // receives ink, not its turned hem or the second piece underneath.
    vec2 p=silkPoint.xz-vec2(${silkGrid.x},${silkGrid.z});
    float col=step(${silkGrid.column/2},-p.x);
    p.x+=col*${silkGrid.column};
    p=p/${silkGrid.step}+.5;
    float row=floor(p.y);
    vec2 uv=(vec2(col,row)+clamp(vec2(p.x,fract(p.y)),.008,.992))/vec2(2.,7.);
    vec2 mark=texture2D(silkInk,uv).rg;
    if(silkPoint.y>.777&&p.x>=0.&&p.x<=1.&&row>=0.&&row<7.){
      float age=silkWritten-7.*col-row-mark.g/max(.001,mark.r);
      float ink=mark.r*smoothstep(-.015,.017,age);
      float fresh=1.-smoothstep(.017,1.64,age);
      vec3 soot=mix(vec3(.037,.026,.022),vec3(.009,.011,.014),fresh);
      diffuseColor.rgb=mix(diffuseColor.rgb,soot,ink);
      roughnessFactor=mix(roughnessFactor,.76-.37*fresh,ink);
    }
  }
`;

export function inscribeSilk(material:MeshStandardMaterial){
  const texture=lettering(),written={value:0};
  if(texture){
    material.onBeforeCompile=shader=>{
      shader.uniforms.silkWritten=written;
      shader.uniforms.silkInk={value:texture};
      const varying='varying vec3 silkPoint;\n';
      shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nsilkPoint=position;');
      shader.fragmentShader=varying+'uniform sampler2D silkInk;\nuniform float silkWritten;\n'+
        shader.fragmentShader.replace('#include <lights_physical_fragment>',ink+'\n#include <lights_physical_fragment>');
    };
    material.customProgramCacheKey=()=>'silk-inscription-v1';
  }
  return {
    update(t:number){
      const {index,progress}=silkBrush(t);
      written.value=index+progress;
    },
    dispose(){texture?.dispose()},
  };
}
