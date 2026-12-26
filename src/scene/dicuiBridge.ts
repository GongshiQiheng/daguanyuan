import {BufferGeometry,Color,Float32BufferAttribute} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// An interpretation of the approach to the pavilion. The 22 spans, deck
// heights, two landings and opening on the east are from the delivered walk.
// Keep the original deck as the walking surface. Only its two edges are dressed.
function level(z:number){
  const t=Math.max(0,Math.min(1,z/16));
  return Math.max(.408,z<1.5?.787:0,.6-.38*t+.8*Math.sin(Math.PI*t));
}

export function dicuiBridge(border:BufferGeometry,compact:boolean){
  const xyz:number[]=[],rgb:number[]=[],indices:number[]=[];
  const limestone=new Color('#b6c1bc'),slate=new Color('#879994');
  const point=(x:number,y:number,z:number,scale:number,tint=limestone)=>{
    xyz.push(x,y,z);rgb.push(tint.r*scale,tint.g*scale,tint.b*scale);
    return xyz.length/3-1;
  };
  const quad=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,a,c,d);
  // Square shaft with clipped corners, stepped foot, recessed collar and
  // carved bud. Its upper rings turn towards the light like overlapping petals.
  const shaft=[
    [-.091,.146,.47],[.073,.146,.79],[.118,.104,1.12],[.127,.092,.56],
    [.17,.092,.73],[.79,.087,.83],[.841,.086,.57],[.877,.123,.86],
    [.923,.123,1.02],[.954,.083,.64],[.983,.069,.48],
  ];
  const bud=compact?[[1.069,.108,.87],[1.151,.06,1.07]]:
    [[1.023,.093,.75],[1.073,.108,.91],[1.127,.083,1.02],[1.17,.033,1.12]];
  const post=(x:number,z:number)=>{
    const y=level(z);
    let previous=0;
    for(const [i,[h,r,k]] of [...shaft,...bud].entries()){
      const start=xyz.length/3;
      for(let j=0;j<8;j++){
        const angle=(j+.5)*Math.PI/4;
        const turn=i<shaft.length?Math.sign(Math.sin(4*angle))*.207:0;
        const facet=i>=shaft.length&&j%2;
        const w=r*(facet?.878:i<shaft.length?1.196:1);
        point(x+w*Math.cos(angle+turn),y+h,z+w*Math.sin(angle+turn),k*(facet?.82:1));
        if(i){
          const n=(j+1)%8;
          quad(previous+j,start+j,start+n,previous+n);
        }
      }
      previous=start;
    }
    const tip=point(x,y+1.197,z,1.18);
    for(let j=0;j<8;j++)indices.push(previous+j,tip,previous+(j+1)%8);
  };
  // Indexed beams use a dark soffit and a thin sunlit arris. Their end
  // faces sit within the shafts, leaving the openwork readable from the water.
  function rail(x:number,a:number,b:number,h1:number,h2:number,w:number,h:number,k:number,bevel=false){
    const rings=bevel?[[-1,-1,.54],[1,-1,.54],[1,.68,.92],[.72,1,1.18],[-.72,1,1.18],[-1,.68,.92]]:
      [[-1,-1,.62],[1,-1,.62],[1,1,1.09],[-1,1,1.09]];
    const start=xyz.length/3;
    for(const [u,v,t] of rings){
      point(x+w*u,h1+v*h,a,t*k);
      point(x+w*u,h2+v*h,b,t*k);
    }
    for(let i=0;i<rings.length;i++){
      const p=start+2*i,q=start+2*((i+1)%rings.length);
      quad(p,q,q+1,p+1);
    }
  }
  for(const sign of [-1,1]){
    const x=-5+sign*1.36;
    const from=sign>0?2.975:-1.25,n=sign>0?8:10;
    const bay=(15.65-from)/n;
    for(let i=0;i<=n;i++){
      const a=from+i*bay,b=a+bay;
      post(x,a);
      if(i===n)continue;
      const y=level(a),rise=level(b)-y;
      const line=(s:number,t:number,h:number,H:number,w:number,d:number,k:number,bevel=false)=>
        rail(x,a+s*bay,a+t*bay,y+s*rise+h,y+t*rise+H,w,d,k,bevel);
      line(0,1,.117,.117,.094,.059,.8,true);
      line(0,1,.768,.768,.082,.06,1,true);
      if(!compact)line(0,1,.696,.696,.052,.016,.59);
      // A paired lozenge, held in a continuous row by its central rail.
      for(const [u,v] of [[.03,.25],[.25,.5],[.5,.75],[.75,.97]]){
        const mid=u===.25||u===.75;
        for(const s of [-1,1]){
          const h=.454,H=h+s*.278;
          line(u,v,mid?H:h,mid?h:H,.035,.032,.8);
        }
      }
      line(.03,.97,.454,.454,.044,.024,.86);
    }
    // Follow the curved bridge, including the dressed face below the
    // rail. Shallow joints separate the stones without cutting the deck.
    for(let i=0;i<22;i++){
      if(sign>0&&i<4)continue; // the east landing opens onto the pavilion
      const a=i*16/22,b=(i+1)*16/22;
      const y=level(a),top=level(b),u=-5+sign*1.437;
      const scale=.84+.107*Math.cos(i*4.36);
      rail(u,a,b,y-.044,top-.044,.084,.067,scale,true);
      const offset=xyz.length/3;
      for(const [z,h] of [[a+.007,y],[b-.007,top]]){
        for(const [dx,dy,t] of [[0,-.09,.51],[.034,-.151,.93],[.034,-.491,.69],[.015,-.536,.41]]){
          point(u+dx*sign,h+dy,z,scale*t,slate);
        }
      }
      for(let j=offset;j<offset+3;j++){
        if(sign>0)quad(j,j+4,j+5,j+1);
        else quad(j,j+1,j+5,j+4);
      }
    }
  }
  const railings=new BufferGeometry();
  railings.setAttribute('position',new Float32BufferAttribute(xyz,3));
  railings.setAttribute('color',new Float32BufferAttribute(rgb,3));
  railings.setIndex(indices);
  railings.computeVertexNormals();
  const combined=mergeGeometries([border,railings]);
  border.dispose();railings.dispose();
  combined.computeBoundingSphere();
  return combined;
}
