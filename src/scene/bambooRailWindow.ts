import {BufferGeometry,Float32BufferAttribute,PlaneGeometry} from 'three';
import type {Inlay} from '../repertory/inlay';
import {bambooCarving} from './BambooWindows';
import {bambooCourtShots} from './bambooCourtShots';

// The fast Sunwen batch has only 72 bamboo vertices on this paper bay.
// It can remain in a paused shot indefinitely. Fit one complete carved
// panel to the measured outside face, in the same batch as the drying rail.
export function bambooRailWindow(g:Inlay,shift:number){
  const [x0,y0,z0]=bambooCourtShots['original80.034.railing/moment'].base;
  const cx=-4.4-x0,cy=2.425-y0,front=-3.326-z0-shift;
  const pine='#36574f',bark='#51372e',brass='#c09458';
  // The panel sits outside all three deliveries (global, mobile, full),
  // including the relief that appears when the local block finally arrives.
  g.add(new PlaneGeometry(2.666,2.297,33,28),'#f3dbb3',[cx,cy,front]);
  const {position,color}=g.parts.at(-1)!.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)-cx,y=position.getY(i)-cy;
    const v=1.27-.42*Math.pow(Math.abs(x*.745),7)-.36*Math.pow(Math.abs(y*.864),8)
      +.078*Math.sin(4.13*x+.41*Math.sin(3.64*y))+.048*Math.sin(16.6*x+2.13*y);
    color.setXYZ(i,v,v*.823,v*.611);
  }
  for(const s of [-1,1]){
    for(const [u,v,r,tone] of [[1.333,1.151,.074,bark],[1.292,1.112,.025,pine],[1.266,1.089,.008,brass]] as const){
      g.box([cx+s*u,cy,front+.018],[r,v*2,.048],tone);
      g.box([cx,cy+s*v,front+.017],[2*u+r,r,.052],tone);
    }
    g.box([cx,cy+s*1.205,front+.006],[2.782,.069,.126],bark);
    g.box([cx,cy+s*1.201,front+.071],[2.749,.012,.012],brass);
  }
  for(const i of [-1,0,1]){
    const x=i*.712+cx;
    g.line([[x-.097,cy-1.09,front+.052],[x+.097,cy+1.09,front+.052]],.021,pine);
    for(const j of [-1,0,1]){
      const y=j*.635+cy;
      const h=i===1?.29:.39;
      g.line([[x+.06*j,y,front+.055],[x+h,y+h*.48,front+.056]],.01,pine);
      g.line([[x+.06*j,y-.047,front+.052],[x+.06*j,y-.008,front+.052]],.03,brass);
    }
  }
  const carving=bambooCarving(),vertices:number[]=[],tints:number[]=[];
  for(let j=0;j<carving.points.length;j+=3){
    const x=carving.points[j];
    if(x>0)continue; // Only the west bay belongs to this shot.
    vertices.push(x-x0,carving.points[j+1]-y0,front+.015+(carving.points[j+2]+3.434)*.73);
    tints.push(carving.colors[j],carving.colors[j+1],carving.colors[j+2]);
  }
  const filigree=new BufferGeometry();
  filigree.setAttribute('position',new Float32BufferAttribute(vertices,3));
  filigree.setAttribute('color',new Float32BufferAttribute(tints,3));
  filigree.computeVertexNormals();
  g.parts.push(filigree);
}
