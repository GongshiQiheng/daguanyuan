import {BufferGeometry,Color,Float32BufferAttribute} from 'three';

// The far mesh preserves only a simplified paper light. Fit an octagonal
// frame around it at the path node, without editing the artist's scene.
// First component is height above the authored path, second is radius.
export function lanternWork(){
 const vertices:number[]=[],colors:number[]=[];
 const color=new Color();
 const course=(h0:number,r0:number,h1:number,r1:number,paint:string,n=8,x=0,z=0)=>{
  color.set(paint);
  const point=(a:number,h:number,r:number)=>{
   vertices.push(x+r*Math.cos(a),h,z+r*Math.sin(a));
   colors.push(color.r,color.g,color.b);
  };
  for(let i=0;i<n;i++){
   const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;
   if(r1){point(a,h0,r0);point(a,h1,r1);point(b,h1,r1)}
   if(r0){point(a,h0,r0);point(b,h1,r1);point(b,h0,r0)}
  }
 };
 const build=()=>{
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  vertices.length=colors.length=0;
  return g;
 };
 const stone='#a29e8d',iron='#3b3833',wood='#782e24',bronze='#b98942';
 // The terrain under the poles varies from -14.1 cm to +18.9 cm.
 course(-.19,.225,.245,.225,stone);
 course(.245,.225,.317,.119,'#bcb8a1');
 course(.317,.119,.38,.119,iron);
 course(.38,.119,.418,.074,bronze);
 course(.418,.074,1.976,.065,wood);
 course(1.976,.065,2.009,.091,bronze);
 course(2.009,.091,2.08,.213,iron);
 course(2.08,.213,2.123,.24,wood);
 course(2.123,.24,2.15,.24,bronze);
 course(2.15,.24,2.15,.197,iron);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  course(2.145,.014,2.665,.014,wood,5,.216*Math.cos(a),.216*Math.sin(a));
 }
 course(2.65,.197,2.65,.24,iron);
 course(2.65,.24,2.676,.24,bronze);
 course(2.676,.24,2.721,.266,wood);
 course(2.721,.266,2.729,.306,bronze);
 course(2.729,.306,2.793,.152,'#34504c');
 course(2.793,.152,2.864,.046,'#44615d');
 course(2.864,.046,2.916,.06,bronze);
 course(2.916,.06,2.975,0,bronze);
 const frame=build();
 course(2.146,.216,2.654,.216,'#fff0bc');
 return {frame,paper:build()};
}
