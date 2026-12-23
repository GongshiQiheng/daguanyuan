import {Color,DoubleSide,Float32BufferAttribute,BufferGeometry} from 'three';
import {Inlay} from '../repertory/inlay';
import type {XYZ} from '../repertory/staging';

// Match the folded profile, palette and pinned hem of drying_square in
// blender/build_playhouses.py without loading the rest of that stage.
const tau=2*Math.PI;
const cloths=[
  {x:-.665,width:.331,length:.248,silk:'#fff1d7',hem:'#986273'},
  {x:-.28,width:.32,length:.221,silk:'#d1e2d7',hem:'#547f80'},
  {x:.111,width:.339,length:.263,silk:'#efd3ca',hem:'#bd794a'},
];
const cols=[0,.014,.026,.04,.046,...Array.from({length:29},(_,j)=>(j+2)/32),.954,.96,.974,.986,1];
const rows=[-2,-1.58,-1.14,-1,-.8,-.6,-.4,-.2,0,.14,.32,.49,.69,.861,.933,.942,.964,.981,1];

export function dryingSilk(){
  const g=new Inlay(),vertices:number[]=[],colors:number[]=[];
  for(const [i,{x,width,length,silk,hem}] of cloths.entries()){
    const plain=new Color(silk),border=new Color(hem);
    function front(u:number,v:number,rise=0):XYZ{
      const wave=tau*(2.3*u+.09*v+i*.143);
      const fold=.013*Math.sin(wave)+.006*Math.sin(1.67*wave+.4);
      return [x+width*(u-.5)+.017*v*Math.sin(i+v),
        1.27-length*v+(.018*(u-.5)+.004*Math.sin(wave))*v,
        .29+fold*v+.016*v*v+rise];
    }
    function at(u:number,v:number):XYZ{
      if(v< -1){
        const [a,b,c]=front(u,(-1-v)*.44);
        return [a,b,.538-c];
      }
      if(v<0)return [x+width*(u-.5),1.27-.021*Math.sin(Math.PI*v),.269+.021*Math.cos(Math.PI*v)];
      return front(u,v);
    }
    for(let j=1;j<cols.length;j++){
      const a=cols[j-1],b=cols[j],edge=Math.min(a+b,2-a-b)/2;
      for(let k=1;k<rows.length;k++){
        const low=rows[k-1],high=rows[k];
        const stitch=edge>=.014&&edge<=.026||edge>=.04&&edge<=.046||low===.933||low===.964;
        const shade=(.95+.11*Math.sin(tau*(2.3*a+i*.143)+.31))*(high<=-1?.84:1);
        const color=stitch?border:plain;
        const q=at(a,low),p=at(b,high);
        vertices.push(...q,...at(a,high),...p,...q,...p,...at(b,low));
        for(let n=0;n<6;n++)colors.push(color.r*shade,color.g*shade,color.b*shade);
      }
    }
    // Stitch the blossom into the same moving mesh as its backing.
    g.line([[.93,.9],[.825,.854],[.757,.772],[.643,.741]].map(([u,v])=>front(u,v,.002)),.00145,'#796148');
    for(const [u,v,r] of [[.808,.837,.041],[.677,.738,.028],[.772,.728,.024]]){
      for(let petal=0;petal<5;petal++){
        const theta=petal*tau/5+.18;
        const p=(j:number)=>front(u+r*(Math.cos(theta)+.68*Math.cos(theta+j*tau/6)),
          v+r*(Math.sin(theta)+.68*Math.sin(theta+j*tau/6)),.0034);
        for(let j=0;j<6;j++){
          vertices.push(...front(u,v,.003),...p(j),...p(j+1));
          for(let n=0;n<3;n++)colors.push(border.r*1.2,border.g*.93,border.b*.91);
        }
      }
    }
  }
  const squares=new BufferGeometry();
  squares.setAttribute('position',new Float32BufferAttribute(vertices,3));
  squares.setAttribute('color',new Float32BufferAttribute(colors,3));
  squares.computeVertexNormals();
  g.parts.push(squares);
  const mesh=g.mesh('dried-cloth-silk',.773);
  mesh.material.side=DoubleSide;
  return mesh;
}
