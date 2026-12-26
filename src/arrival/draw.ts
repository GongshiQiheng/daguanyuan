import type {GardenShape} from './geometry';
import type {GuideData} from './transfer';
import type {viewOf} from './camera';
import {fragment,shadowFragment,shadowVertex,vertex} from './shaders';

const pigments:Record<string,number[]>={
  goldroof:[.696,.466,.194],goldtile:[.745,.494,.2],roof:[.28,.435,.412],
  goldtiledark:[.65,.331,.109],goldtilelight:[.995,.755,.335],
  darkwood:[.362,.154,.102],latticewood:[.163,.423,.381],
  screen:[.934,.852,.65],Mobile_VertexColor:[.328,.466,.29],courtbase:[.565,.60,.543],
};
function surface(name:string){
  if(name==='earth')return 1;
  if(/roof|tile|thatch/.test(name))return 2;
  if(/wood/.test(name))return 3;
  return name==='screen'?4:0;
}

// Batch into one vertex/index pair. Only the short guide owns this upload.
// The full scene receives the original, unmodified local coordinates.
function batch(shape:GardenShape,data:GuideData){
  const count=data.trees.length/7;
  const vertices=shape.parts.reduce((n,p)=>n+p.position.length/3,3+data.shore.length/2+4*count);
  const triangles=shape.parts.reduce((n,p)=>n+p.index.length,3+data.faces.length+6*count);
  const points=new Float32Array(vertices*8),indices=new Uint32Array(triangles);
  let start=0,end=0;
  const point=(x:number,y:number,z:number,r:number,g:number,b:number,k:number,id:number)=>{
    points[start++]=x;points[start++]=y;points[start++]=z;
    points[start++]=r;points[start++]=g;points[start++]=b;
    points[start++]=k;points[start++]=id;
  };
  // One full-screen triangle for the mountains.
  for(const [x,y] of [[-1,-1],[3,-1],[-1,3]])point(x,y,0,0,0,0,0,0);
  indices.set([0,1,2]);end=3;
  for(const {position:p,index,matrix:m,color,material,placeId} of shape.parts){
    const [r,g,b]=pigments[material]??color.map(c=>Math.pow(c,.45));
    const base=start/8,type=surface(material),id=data.places.findIndex(([key])=>key===placeId)+1;
    for(let i=0;i<p.length;i+=3)point(p[i]+m[12],p[i+1]+m[13],p[i+2]+m[14],r,g,b,type,id);
    for(const n of index)indices[end++]=base+n;
  }
  const water=end,base=start/8;
  for(let i=0;i<data.shore.length;i+=2)point(data.shore[i],-.12,data.shore[i+1],0,0,0,5,0);
  for(const n of data.faces)indices[end++]=base+n;
  const trees=end;
  for(let i=0;i<data.trees.length;i+=7){
    const a=data.trees,j=start/8;
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]])
      point(a[i]/10,a[i+1]/10,a[i+2]/10,x*a[i+3]/10,y*a[i+4]/10,a[i+5],6,7-a[i+6]);
    for(const n of [0,1,2,2,1,3])indices[end++]=j+n;
  }
  return {points,indices,water,trees,end};
}

type View=ReturnType<typeof viewOf>;
export function painter(gl:WebGL2RenderingContext,shape:GardenShape,data:GuideData){
  function program(v:string,f:string){
    const handle=gl.createProgram()!;
    for(const [type,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]] as const){
      const shader=gl.createShader(type)!;
      gl.shaderSource(shader,source);gl.compileShader(shader);
      gl.attachShader(handle,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(handle);
    return handle;
  }
  const scene=program(vertex,fragment),depth=program(shadowVertex,shadowFragment);
  const {points,indices,water,trees,end}=batch(shape,data);
  for(const [target,bytes] of [[gl.ARRAY_BUFFER,points],[gl.ELEMENT_ARRAY_BUFFER,indices]] as const){
    gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,bytes,gl.STATIC_DRAW);
  }
  for(const [attribute,n,offset] of [[0,3,0],[1,3,12],[2,2,24]]){
    gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,n,gl.FLOAT,false,32,offset);
  }
  const draw=(from:number,to:number)=>gl.drawElements(gl.TRIANGLES,to-from,gl.UNSIGNED_INT,from*4);
  for(const shader of [scene,depth])if(!gl.getProgramParameter(shader,gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(shader)??'Guide shader failed');

  // Fixed summer sunlight. The atlas is rendered only once, never on orbit.
  const shadow=gl.createTexture(),frame=gl.createFramebuffer(),resolution=1536;
  gl.bindTexture(gl.TEXTURE_2D,shadow);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,resolution,resolution);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No garden depth buffer');
  gl.enable(gl.DEPTH_TEST);gl.viewport(0,0,resolution,resolution);
  gl.useProgram(depth);gl.clear(gl.DEPTH_BUFFER_BIT);draw(3,water);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(frame);gl.deleteProgram(depth);

  const slot=(name:string)=>gl.getUniformLocation(scene,name);
  const eye=slot('eye'),basis=slot('basis'),lens=slot('lens'),turn=slot('turn'),pass=slot('pass');
  gl.useProgram(scene);
  gl.uniform1i(slot('shadow'),0);gl.uniform1i(slot('canopy'),1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  let planted=false;
  function plant(image:HTMLImageElement){
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    planted=true;
  }
  function paint(v:View,pixel?:[number,number]){
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    gl.viewport(0,0,w,h);
    gl.uniform3fv(eye,v.eye);
    gl.uniformMatrix3fv(basis,false,[...v.right,...v.up,...v.forward]);
    gl.uniform2f(lens,v.tx,v.ty);
    gl.uniform1f(turn,Math.atan2(-v.forward[0],-v.forward[2])/(Math.PI/2));
    if(pixel){
      // Read only on a deliberate click. Hit testing never stalls a drag.
      const [x,y]=pixel,rgba=new Uint8Array(4);
      gl.enable(gl.SCISSOR_TEST);gl.scissor(x,y,1,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(pass,4);draw(3,trees);
      gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      gl.disable(gl.SCISSOR_TEST);
      return data.places[rgba[0]-1]?.[0];
    }
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
    gl.depthFunc(gl.LEQUAL);
    gl.uniform1i(pass,0);draw(0,3);
    gl.uniform1i(pass,1);draw(3,water);
    if(planted)draw(trees,end);
    // Restrict the reflected silhouettes to the real visible shoreline.
    gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.ALWAYS,1,255);
    gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
    draw(water,trees);
    gl.stencilFunc(gl.EQUAL,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(pass,3);draw(3,water);
    if(planted)draw(trees,end);
    gl.disable(gl.STENCIL_TEST);
  }
  return {paint,plant};
}
