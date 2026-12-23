import {BufferGeometry,Color,Float32BufferAttribute,Mesh,MeshStandardMaterial} from 'three';
import {rockSeats} from '../repertory/rainActions';
import {ease} from '../repertory/staging';

const tau=2*Math.PI;
const dark=new Color('#343d40'),stone=new Color('#7e8780'),quartz=new Color('#c8c4a6'),moss=new Color('#626d43');

// Local coordinates on each stone: across the ledge, up from the ground,
// back from the actor. Front profiles follow the folded costumes, keeping
// the load-bearing edge behind the knees and clear of the departing hem.
export function listeningStones(){
  const points:number[]=[],colors:number[]=[],faces:number[]=[];
  const paint=new Color();
  for(const [n,[x,seat,z]] of rockSeats.entries()){
    const backX=n?1:-.54,backZ=n?0:Math.sqrt(1-backX*backX);
    const phase=n*3.786;
    const vertex=(u:number,h:number,d:number,color:Color)=>{
      points.push(x+backZ*u+backX*d,h,z-backX*u+backZ*d);
      colors.push(color.r,color.g,color.b);
      return points.length/3-1;
    };
    function crag(across:number,depth:number,width:number,length:number,height:number,seed:number,main=false){
      const count=main?64:18,rows=main?23:7,start=points.length/3;
      for(let row=0;row<=rows;row++){
        const t=row/rows,cap=ease(t,.779,1),foot=1-ease(t,0,.164);
        for(let i=0;i<count;i++){
          const a=tau*i/count,c=Math.cos(a),s=Math.sin(a);
          // Soft shoulders, split by angled beds and narrow vertical clefts.
          const ridge=Math.sin(3*a+seed+.66*t)+.48*Math.sin(7*a+seed*.37+1.04*t);
          const crack=Math.pow(Math.max(0,Math.sin(5*a+4.2*t+seed)),10);
          const layer=Math.sin(24*t+1.68*s+seed+.314*Math.sin(6*a));
          const grit=Math.sin(18*a+seed+8*t)*Math.cos(9*a+seed-24*t);
          const ledge=main?ease(c,.4,.837):0;
          const expose=1-ledge;
          const r=(1-.20*t-.094*foot-.42*cap)*
            (1+.107*ridge-.126*crack+.058*layer+.024*grit);
          const u=across+width*s*r+.043*width*t*ridge;
          const h=height*(t+(1-t)*cap+expose*(.041*ridge+.024*grit-.051*crack)*ease(t,0,.26));
          let d=depth-length*c*r;
          if(main){
            const lip=n?.094-.009*Math.exp(-((u/.032)**2))+.021*ease(u,.08,.158):
              .112+.391*(u-.027)**2;
            const front=lip+.068*(1-ease(h,.139,.447))+.002*ease(t,.925,1);
            d+=ledge*(front-d);
          }
          const stain=.5+.5*Math.sin(7*a+seed+3*t+2*grit);
          const vein=Math.pow(Math.max(0,Math.sin(27*t+1.72*s+.39*ridge+.094*grit)),18);
          const patina=expose*ease(stain,.821,.998)*(.47+.53*foot);
          paint.copy(dark).lerp(stone,.52+.2*t+.09*layer+.126*grit-.18*crack)
            .lerp(quartz,.17*vein+.14*cap).lerp(moss,patina)
            .multiplyScalar(.49+.51*ease(t,0,.3));
          vertex(u,h,d,paint);
          if(!row)continue;
          const a0=start+(row-1)*count+i,b0=a0+(i===count-1?1-count:1);
          faces.push(a0,a0+count,b0,b0,a0+count,b0+count);
        }
      }
      const centre=vertex(across,height,depth,stone);
      for(let i=0;i<count;i++){
        const top=start+rows*count;
        faces.push(top+i,centre,top+(i+1)%count);
      }
    }
    crag(0,.346,.414,.244,seat,phase+.465,true);
    crag(.228,.417,.214,.199,.263,phase+3.05);
    crag(-.229,.366,.162,.196,.217,phase+1.392);
    for(let j=0;j<9;j++){
      const q=j*57.397+phase,r=.044+.024*Math.sin(q);
      const u=.372*Math.cos(j*2.39+phase),d=.414+.193*Math.sin(j*2.39+phase);
      crag(u,d,r*1.66,r,1.02*r,q);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(faces);g.computeVertexNormals();
  const stonework=new Mesh(g,new MeshStandardMaterial({vertexColors:true,roughness:.913}));
  stonework.name='two-rock-seats';stonework.receiveShadow=true;
  return stonework;
}
