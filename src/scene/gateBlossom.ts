import {BufferAttribute,BufferGeometry,Color,Vector3,type MeshStandardMaterial} from 'three';
import {stoneTools} from './gateSurfaces';

// Close flowers bend both across and along the petal. Coloured vertices
// carry the pink throat, pale lip and the slight shadow of each overlap.
// Far sprigs use two rows, saving the extra tessellation for the low bough.
export function gateBlossoms(compact:boolean){
  const xyz:number[]=[],rgb:number[]=[],ix:number[]=[];
  const tint=new Color(),powder=new Color('#ffe4cf');
  const point=(c:Vector3,d:Vector3,u:Vector3,v:Vector3,l:number,w:number,z:number,k:number,wash=0)=>{
    xyz.push(c.x+l*d.x+w*u.x+z*v.x,c.y+l*d.y+w*u.y+z*v.y,c.z+l*d.z+w*u.z+z*v.z);
    rgb.push(tint.r*k+(powder.r-tint.r)*wash,tint.g*k+(powder.g-tint.g)*wash,tint.b*k+(powder.b-tint.b)*wash);
    return xyz.length/3-1;
  };
  const row=(x:number,y:number)=>{ix.push(x,y,x+1,x+1,y,y+1);};
  const fine=[[.25,.268],[.556,.464],[.841,.452],[.972,.229]];
  const soft=[[.32,.34],[.712,.49],[.942,.291]];
  const far=[[.45,.426],[.872,.385]];
  function flower(at:Vector3,axis:Vector3,a:Vector3,b:Vector3,tone:string,r:number,spin:number,near:boolean){
    const stations=near?(compact?soft:fine):far;
    const radial=new Vector3(),across=new Vector3();
    for(let i=0;i<5;i++){
      const t=spin+i*1.256637;
      radial.copy(a).multiplyScalar(Math.sin(t)).addScaledVector(b,Math.cos(t));
      across.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b,-Math.sin(t));
      const size=r*(1+.066*Math.cos(3.1*t));
      const tilt=.332+.087*Math.sin(4*t);
      tint.set(tone);
      const start=point(at,radial,across,axis,.012*size,0,0,.44);
      let prev=start;
      for(const [u,w] of stations){
        const z=tilt*u*u+.048*Math.sin(3.6*u),lip=.137*u*u;
        const base=point(at,radial,across,axis,u*size,-w*size,size*(z+.126*w),.56+.49*u,lip);
        point(at,radial,across,axis,(u+.036)*size,0,size*(z-.09*w),.641+.41*u,.92*lip);
        point(at,radial,across,axis,u*size,w*size,size*(z+.279*w),.61+.44*u,lip);
        if(prev===start)ix.push(start,base,base+1,start,base+1,base+2);
        else {row(prev,base);row(prev+1,base+1);}
        prev=base;
      }
      const tip=point(at,radial,across,axis,1.022*size,.054*size,tilt*size,1.1,.22);
      ix.push(prev,tip,prev+1,prev+1,tip,prev+2);
    }
    tint.set('#f7bb53');
    const centre=point(at,a,b,axis,0,0,r*.205,1.14);
    for(let i=0;i<7;i++){
      const d=i*.897598;
      const j=point(at,a,b,axis,.217*r*Math.sin(d),.217*r*Math.cos(d),r*.075,.87);
      ix.push(centre,j,i===6?centre+1:j+1);
    }
    // Small pollen heads on slender filaments, visible beside Daiyu's hair.
    if(near)for(let i=0;i<(compact?4:7);i++){
      const d=i*2.399+spin,h=r*(.26+.08*Math.cos(i*2));
      radial.copy(a).multiplyScalar(Math.sin(d)).addScaledVector(b,Math.cos(d));
      across.copy(a).multiplyScalar(Math.cos(d)).addScaledVector(b,-Math.sin(d));
      tint.set('#fff2ae');
      const j=point(at,radial,across,axis,.092*r,0,r*.108,.75);
      point(at,radial,across,axis,.237*r,-r*.035,h,1.16);
      point(at,radial,across,axis,.237*r,r*.035,h,1.06);
      point(at,radial,across,axis,.257*r,0,h+r*.066,1.34);
      ix.push(j,j+1,j+2,j+1,j+3,j+2);
    }
  }
  function join(g:BufferGeometry){
    const n=g.attributes.position.count;
    const append=(name:string,extra:number[])=>{
      const original=g.attributes[name].array,all=new Float32Array(original.length+extra.length);
      all.set(original);all.set(extra,original.length);
      g.setAttribute(name,new BufferAttribute(all,3));
    };
    append('position',xyz);append('color',rgb);
    const old=g.index!.array,indices=new Uint16Array(old.length+ix.length);
    indices.set(old);
    for(let i=0;i<ix.length;i++)indices[old.length+i]=ix[i]+n;
    g.setIndex(new BufferAttribute(indices,1));
    g.deleteAttribute('normal');g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
  return {flower,join};
}

export const orchardFinish:MeshStandardMaterial['onBeforeCompile']=shader=>{
  const local='varying vec3 vOrchard;\n';
  shader.vertexShader=local+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvOrchard=position;');
  shader.fragmentShader=local+stoneTools+shader.fragmentShader.replace('#include <color_fragment>',`
#include <color_fragment>
vec3 dye=diffuseColor.rgb;
vec2 trunk=vec2(vOrchard.x+.417*vOrchard.z,vOrchard.y);
float fineBark=1.-smoothstep(.004,.023,length(fwidth(trunk)));
if(dye.r>1.21*dye.g&&dye.b<.74*dye.g){
  float turn=gateGrain(trunk*vec2(11.82,4.71));
  float curl=gateGrain(trunk*vec2(47.8,9.32)+turn*1.79);
  float seam=gateGrain(trunk*vec2(169.,27.)+turn+curl);
  float scar=smoothstep(.64,.86,curl+.12*turn);
  diffuseColor.rgb*=.914+.243*turn+.47*(curl-.5)+.55*(seam-.5)*fineBark-.36*scar;
}else if(dye.g>dye.r){
  diffuseColor.rgb*=.84+.24*gateGrain(vOrchard.xy*29.4);
}
`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
totalEmissiveRadiance+=diffuseColor.rgb*mix(.041,.099,step(.188,diffuseColor.r));
`);
};
