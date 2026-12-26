import {witnessPoints} from './nightWitnessMarks';
import {gold,tau,type Point,type WitnessBatch,type WitnessShade} from './nightWitnessTools';

const trim=0xd09856,piping=0x984531,lining=0xc9a273;
const sole=0xe2c08f,indigo=0x285373,sapphire=0x376685;
const [middle,,near]=witnessPoints.shoes;

// Small soft shoes in the imagined aftermath. Each row gives the half
// width, front, heel and heights at toe, waist and heel in millimetres.
// The open mouth shifts towards the heel, with a curved vamp over the toe.
const lasts=[
  [38,85,-79,6,0,2,0x9a7452],[39,87,-80,9,2,3,sole],
  [39.5,87,-80,13,6,7,0xb9946b],[40,88,-81,14,7,8,sole],
  [40.3,88,-81,18,11,12,0xffe0b0],[40.4,88,-81,19,12,13,0x87502c],
  [40,87,-81,20,13,14,trim],[39.4,86.4,-80.6,21,14,15,indigo],
  [39.8,85,-80,29,24,26,sapphire],[39,80,-79,37,31,35,sapphire],
  [37,68,-78,45,36,43,0x386e8b],[34,54,-77,50,40,50,indigo],
  [32,37,-76,54,44,55,sapphire],[30,24,-75,55,46,58,indigo],
  [29,17,-74,56,46,59,piping],[29,15.5,-73,59,49,62,trim],
  [28.4,14,-72,60,50,63,gold],[27,12,-71,60,50.4,63,piping],
  [25.6,10,-69,59,49,62,lining],[25,9,-68,56,46,59,0xbb8755],
  [24,8,-67,20,16,17,0x5b3d29],[22,7,-66,17,15,16,0x8e6544],
  [9,-14,-46,15,15,15,0xac7e52],[0,-30,-30,14,14,14,0x936b48],
];

export function littleShoes(g:WitnessBatch,shade:WitnessShade){
  for(const side of [-1,1]){
    const x=middle+side*.055,z=near-.018+side*.006;
    const angle=.086*side-.021,c=Math.cos(angle),s=Math.sin(angle);
    const at=(a:number,h:number,b:number):Point=>[x+c*a+s*b,h,z+c*b-s*a];
    const last=(a:number,j:number):Point=>{
      const [width,front,heel,tip,waist,back]=lasts[j];
      const sn=Math.sin(a),cs=Math.cos(a);
      const length=(front-heel)*.5,depth=heel+(1+cs)*length;
      const hollow=.118*Math.exp(-((depth+13)**2)/390);
      const w=width*(1+.169*cs-hollow);
      const shift=1.54*side*(1-cs*cs);
      const height=waist+(cs>0?tip-waist:back-waist)*cs*cs;
      return at((sn*w+shift)*.001,height*.001,depth*.001);
    };
    const shell=(first:number,end:number,kind:'floor'|'linen')=>{
      g.grid(g.low?30:48,end-first,(u,_v,_i,j)=>{
        const row=j+first,a=(u-.5)*tau;
        const [px,py,pz]=last(a,row);
        g.point(kind,lasts[row][6],px,py,pz,.86+.095*Math.sin(a*3+side)+.114*Math.cos(a),a,row);
      });
    };
    shell(0,6,'floor');
    shell(6,lasts.length-1,'linen');
    // A loop of folded ribbon stitched into the counter, large enough
    // for a fingertip, and a small raised knot at the front of the binding.
    g.grid(4,12,(u,v)=>{
      const a=v*Math.PI*1.55-.83;
      const [px,py,pz]=at((u-.5)*.015,.061+.017*Math.sin(a),-.078-.006*Math.cos(a)-.002*v);
      g.point('linen',u===0||u===1?gold:piping,px,py,pz,1,2.88,13);
    });
    const [kx,ky,kz]=at(0,.056,.021);
    g.jewel(piping,kx,ky,kz,.0052,.004,.0048,'plain',8);
    for(const sign of [-1,1]){
      const a=at(.006*sign,.055,.023),b=at(.013*sign,.054,.029);
      g.rod(trim,[kx,ky,kz],b,.0016,.0014);
      g.rod(piping,b,a,.0016,.0022);
    }
    for(const dz of [-.039,.029,.05]){
      const [px,,pz]=at(0,0,dz);
      shade.add(px,.0014,pz,.066,.077,.79);
    }
    shade.add(x+.012,.0012,z+.008,.093,.137,.47);
  }
}
