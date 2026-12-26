import {Float32BufferAttribute,Mesh,type Object3D} from 'three';
import {ease} from './staging';

/** Individual skirts turn about the floor in Blender. Translate the
 * swinging panel back at belt height, preserving footwork's vertical lift. */
export function swingHem(skirt:Object3D,shoulder:number){
  if(skirt.children.length)skirt.position.z=-Math.sin(skirt.rotation.x)*shoulder*.746*skirt.scale.y;
}

// Keep the waist under the fixed silk belt. On the original cutting
// pattern a stride rotated the top of the skirt out through the sash.
// Ease in the back and the sides, leaving room for the forward shoe.
function pleats(mesh:Mesh){
  const g=mesh.geometry;
  if(!g.boundingBox)g.computeBoundingBox();
  const {position:p,color:c,uv}=g.attributes;
  if(!p||!c||!uv||!g.boundingBox)return;
  const top=g.boundingBox.max.y;
  const points=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  const dye=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const lining=1-ease(z,.048,.12);
    const hem=(1-ease(y,.117,.393))*lining;
    const tuck=ease(y,top-.083,top-.016);
    const width=1-.073*tuck;
    points.setXYZ(i,x*width,y-.016*hem,z*width);
    // The trim, cords and couched threads have no pattern UV. Leave
    // their highlights intact and only grade the folded panels.
    const panel=uv.getY(i)<.82;
    const theta=uv.getX(i)*2*Math.PI;
    const roll=Math.cos(8*theta-.56*y)+.58*Math.sin(17*theta+.57*y);
    const ridge=.47*roll+.36*Math.sin(3*theta+.43);
    const shadow=1-.19*tuck-.116*hem;
    const tone=panel?shadow*(1+.094*ridge-.092*ease(-z,.035,.16)):1;
    dye.setXYZ(i,c.getX(i)*tone,c.getY(i)*tone,c.getZ(i)*tone);
  }
  g.setAttribute('position',points);g.setAttribute('color',dye);
  g.computeBoundingBox();g.computeBoundingSphere();
}

/** The narrow lining of the empty sleeve ends above the wrist pivot in
 * the bind pose. Bring its return down to the wrist and drape the outside
 * lip beyond it. UV.y follows the cutting pattern even on the curved hem.
 * On the four free-story actors only close the narrow wrist seam, since
 * the same model can pick up a book or a cup on the very next turn. */
export function fitPairCostume(model:Object3D,id:string,liningOnly=false){
  const get=(part:string)=>model.getObjectByName(id+'_'+part);
  const skirt=get('skirt_Woven_silk');
  if(skirt instanceof Mesh&&!liningOnly)pleats(skirt);
  for(const side of ['left','right']){
    const arm=get(side+'Arm'),fore=get(side+'Forearm');
    const mesh=get(side+'_continuousSleeve');
    if(!(mesh instanceof Mesh)||!arm||!fore||!Number.isFinite(fore.userData.handAnchorY))continue;
    const {position,uv,color,normal}=mesh.geometry.attributes;
    if(!position||!uv||!color)continue;
    const points=new Float32BufferAttribute(new Float32Array(position.count*3),3);
    const dye=new Float32BufferAttribute(new Float32Array(position.count*3),3);
    const scale=arm.parent?.parent?.scale.y??1;
    const rear=id==='jiazheng'&&side==='right';
    const wrist=arm.position.y+fore.position.y+fore.userData.handAnchorY+.065;
    const x0=arm.position.x*scale,z0=(arm.position.z+.002)*scale;
    for(let i=0;i<position.count;i++){
      const y=position.getY(i),x=position.getX(i)-x0,z=position.getZ(i)-z0;
      const height=(1-uv.getY(i))/1.6-wrist;
      const inner=1-ease(height,.024,.062);
      const outer=liningOnly?0:ease(height,.032,.071)*(1-ease(height,.097,.22));
      const theta=Math.atan2(z,x*Math.sign(x0));
      const ripple=.52*Math.cos(4*theta)+.34*Math.cos(7*theta+.35)+.14*Math.sin(11*theta);
      const ridge=.43*Math.sin(2*theta+.5)+.57*ripple;
      const radius=1+inner*(-.082+.03*ripple)+outer*(-.085+.075*ridge);
      const fall=inner*(.019+.0012*ripple)+outer*(.025+.008*ridge+.013*Math.sin(theta));
      // The lining faces the wrist. Grade it more deeply than the
      // outside surface, especially in the broad cuff of the elder.
      const inward=normal?ease(-(normal.getX(i)*x+normal.getZ(i)*z),-.014,.021):0;
      const occlusion=outer*(.49*inward+.17*(1-ease(Math.hypot(x,z),.041,.089)));
      const shade=(1+inner*(-.13+.092*ripple)+outer*(-.082+.143*ridge))*(1-occlusion);
      // The rear sleeve hangs in the opposite direction in forearm space.
      const sag=rear?.047*outer*ease(Math.hypot(x,z),.064,.121):0;
      points.setXYZ(i,x0+x*radius,y-scale*fall,z0+z*radius+sag);
      dye.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade);
    }
    const g=mesh.geometry;
    g.setAttribute('position',points);
    g.setAttribute('color',dye);
    g.computeBoundingBox();g.computeBoundingSphere();
  }
}
