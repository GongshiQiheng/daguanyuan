import {CatmullRomCurve3,Vector3} from 'three';
import {gardenInk} from './gardenInk';
import {hill} from './flowerSlopeHill';

type XYZ=[number,number,number];
const v=(...p:XYZ)=>new Vector3(...p);
const {cos,sin}=Math;

// An old flowering bough curves over the left shoulder. A much lighter
// tree trails its leaves on the right. Nothing crosses the acting lane.
export function slopeTrees(compact:boolean){
  const ink=gardenInk(73175);
  const {between:b,rand,limb,stalk,bud,petal}=ink;
  const up=v(0,1,0),green=['#567242','#76954c','#85a55a','#a9ae66','#617c48'];
  const pink=['#e4b7ac','#f6c8ba','#dc9385','#f2b5a2','#ffe5cf'];
  const tint=(list:string[])=>list[Math.floor(rand()*list.length)];
  function sprig(root:Vector3,direction:Vector3,scale:number,blossom:boolean){
    const tip=root.clone().addScaledVector(direction,scale);
    stalk('#694937',root,tip,.011*scale,.0023*scale,3);
    const leaves=compact?6:9;
    for(let j=0;j<leaves;j++){
      const k=j/leaves;
      const at=root.clone().lerp(tip,.24+.756*k);
      const angle=2.411*j+at.y*12.76;
      const r=b(.123,.253)*scale;
      const end=at.clone().add(v(cos(angle)*r,b(-.047,.172)*scale,sin(angle)*r));
      const dye=tint(green),width=r*b(.131,.289),rise=r*b(.052,.181);
      if(j%3===0&&at.y<2.52&&at.z> -2.07)ink.blade(dye,at,end,width,rise,.54*sin(angle),.414,3);
      else petal(dye,at,end,up,width,rise,0,.414);
    }
    if(!blossom)return;
    for(let k=0;k<3;k++){
      const a=k*2.39+root.x;
      const axis=v(cos(a),b(-.911,1),b(.29,1)).normalize();
      const xaxis=axis.clone().cross(up).normalize(),yaxis=axis.clone().cross(xaxis);
      const stem=tip.clone().add(v(.091*cos(a),.089*sin(a),.038*k));
      stalk('#864434',tip,stem,.0037,.002,3);
      const r=b(.039,.065)*scale;
      if(k===2||rand()<.15){
        const end=stem.clone().addScaledVector(axis,r);
        petal('#cb675f',stem,end,xaxis,r*.416,r*.12,.79,.49);
        petal('#de8375',stem,end,yaxis,r*.371,r*.141,.77,.56);
        continue;
      }
      const dye=tint(pink);
      for(let j=0;j<5;j++){
        const f=j*1.256637+stem.x;
        const end=stem.clone().addScaledVector(xaxis,r*cos(f)).addScaledVector(yaxis,r*sin(f)).addScaledVector(axis,r*b(.15,.45));
        petal(dye,stem,end,axis,r*.487,-.124*r,.804,.58);
      }
      bud('#eeac56',stem,axis,.242*r,.32*r);
    }
  }
  function bough(path:XYZ[],radius:number,n:number,flower=true){
    const curve=new CatmullRomCurve3(path.map(p=>v(...p)));
    const knots=curve.getPoints(Math.max(6,path.length*(compact?2:3)));
    const girth=knots.map((_,i)=>radius*(.056+.944*((1-i/(knots.length-1))**.843)));
    limb(knots,girth,flower?'#684335':'#644d3c',compact?6:9);
    for(let j=0;j<n;j++){
      const u=.21+.78*(j+.5)/n;
      const root=curve.getPoint(u);
      const d=v(b(-.27,.37),b(.211,.47),b(-.49,.43));
      if(j%3===0)d.y*=-.86;
      const tip=root.clone().add(d);
      stalk('#634437',root,tip,.017,.006,4);
      const count=compact?2:3;
      for(let l=0;l<count;l++){
        const start=root.clone().lerp(tip,.257+.743*l/(count-1));
        const step=v(d.x*.32+b(-.305,.286),d.y*.45+b(-.118,.194),b(-.32,.265));
        sprig(start,step,b(.61,1.17),flower&&(l===count-1||j%3===0&&l===0));
      }
    }
  }
  function trunk(x:number,z:number,nodes:XYZ[],width:number,hero=false){
    const y=hill(x,z);
    const curve=new CatmullRomCurve3([v(x,y-.26,z),v(x,y+.17,z),...nodes.map(p=>v(...p))]);
    const points=curve.getPoints(hero?20:10);
    limb(points,points.map((_,i)=>width*(.114+.886*(1-i/(points.length-1))+.32*Math.exp(-i*.77))),
      hero?'#694838':'#625040',hero?compact?11:16:8);
    if(hero)for(let i=0;i<5;i++){
      const a=i*2.4,r=.33+b(.05,.32),u=x+r*cos(a),w=z+r*sin(a);
      limb([points[2],v(x+.186*cos(a),y+.087,z+.186*sin(a)),v(u,hill(u,w)-.049,w)],
        [.117,.096,.025],'#604735',6);
    }
  }
  trunk(-2.49,-1.81,[[-2.293,.92,-1.73],[-2.416,1.52,-1.716],[-2.224,1.951,-1.663],
    [-2.44,2.64,-1.53],[-2.121,3.411,-1.512],[-2.336,4.01,-1.664]],.266,true);
  bough([[-2.299,1.766,-1.683],[-1.937,2.088,-1.437],[-1.779,2.395,-1.264],
    [-1.042,2.573,-1.287],[-.642,2.784,-1.18],[-.321,2.659,-1.042]],.112,9);
  bough([[-2.437,2.539,-1.548],[-2.074,2.773,-1.236],[-1.513,3.169,-1.145],[-.661,3.476,-1.361]],.094,6);
  bough([[-2.364,1.45,-1.749],[-2.881,1.791,-1.198],[-3.227,2.526,-.938],[-3.934,2.778,-.805]],.113,5);
  bough([[-2.278,1.934,-1.629],[-2.153,1.94,-1.186],[-1.978,1.809,-.93],[-1.915,2.003,-.47]],.061,4);
  bough([[-2.144,3.319,-1.548],[-1.896,3.672,-2.549],[-1.21,4.174,-3.825]],.078,4,false);

  trunk(2.837,-2.638,[[2.648,1.549,-2.77],[2.726,1.942,-2.67],[2.407,2.678,-2.544],
    [2.502,3.27,-2.51],[2.343,3.809,-2.705]],.224,true);
  bough([[2.709,1.998,-2.643],[2.264,2.163,-2.151],[2.031,2.52,-1.662],[1.484,2.595,-1.618],[.768,2.321,-1.501]],.082,7);
  bough([[2.418,2.611,-2.578],[2.071,3.079,-2.234],[1.345,3.317,-2.605],[.498,3.359,-3.011]],.089,6,false);
  bough([[2.435,2.712,-2.51],[2.904,2.985,-1.836],[3.374,3.348,-1.511],[4.154,3.281,-1.189]],.102,5,false);
  bough([[2.699,1.88,-2.666],[2.441,1.875,-2.166],[1.959,1.801,-1.342],[1.695,1.624,-1.036]],.04,4);
  // Distant stems rise out of the ridge. Descending twigs overlap the
  // first trees but stay behind them, leaving a view up the winding path.
  for(const [x,z,dx] of [[-3.78,-4.312,.84],[-1.863,-5.15,-.649],[.487,-6.584,-.441],[3.45,-5.083,-.294]]){
    const y=hill(x,z);
    trunk(x,z,[[x+.367*dx,y+.861,z+.187],[x+.43*dx,y+1.489,z],[x+dx,y+3.288,z-.55]],.139);
    const start=v(x+.367*dx,y+.86,z+.187),a=start.clone().add(v(-.891,.919,.33)),end=a.clone().add(v(-.758,-.163,.658));
    limb([start,a,end],[.084,.041,.009],'#5c4839',6);
    for(let j=0;j<(compact?5:9);j++){
      const root=start.clone().lerp(a,b(.51,.99));
      if(j%2)root.lerpVectors(a,end,b(.14,1));
      const tip=root.clone().add(v(b(-.38,.88),b(.19,.53),b(-.29,.534)));
      stalk('#5d563b',root,tip,.011,.003,3);
      const rest=tip.clone().add(v(-.13,b(-1.62,-.651),.062));
      const arc=new CatmullRomCurve3([tip,tip.clone().lerp(rest,.447).add(v(.071,0,.138)),rest]);
      const nodes=arc.getPoints(4);
      limb(nodes,[.005,.004,.003,.002,.001],'#737739',4);
      for(let i=0;i<(compact?7:11);i++){
        const base=arc.getPoint(b(.041,.986));
        petal(tint(green),base,base.clone().add(v(b(-.189,.13),b(-.279,-.098),b(-.137,.133))),up,.032,.022,0,.44);
      }
    }
  }
  return ink.bake();
}
